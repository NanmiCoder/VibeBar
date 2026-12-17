use super::*;
#[cfg(windows)]
use std::os::windows::fs::OpenOptionsExt;
struct Sandbox(PathBuf);
impl Drop for Sandbox {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.0);
    }
}
impl std::ops::Deref for Sandbox {
    type Target = Path;
    fn deref(&self) -> &Self::Target {
        &self.0
    }
}
fn root(s: &str) -> Sandbox {
    let p = std::env::temp_dir().join(format!(
        "vibebar-check-{}-{}-{}",
        s,
        std::process::id(),
        Utc::now().timestamp_nanos_opt().unwrap()
    ));
    fs::create_dir(&p).unwrap();
    Sandbox(p)
}
#[test]
fn gemini_rewind_and_tools_match_across_views() {
    let dir = root("g");
    let f = dir.join("sample.jsonl");
    let t = chrono::NaiveDate::from_ymd_opt(2026, 1, 1).unwrap();
    for (name, fixture) in [
        (
            "rewind",
            r#"{"$set":{"sessionId":"gs_9","messages":[{"id":"m1","type":"gemini","model":"models/gemini-2.5-pro","timestamp":"2026-12-07T10:00:00Z","tokens":{"input":500,"cached":200,"output":100,"thoughts":50}},{"id":"m2","type":"gemini","model":"models/gemini-2.5-pro","timestamp":"2026-12-07T10:01:00Z","tokens":{"input":400,"cached":0,"output":200,"thoughts":0}}]}}
{"$rewindTo":"m2"}
{"id":"m1","type":"gemini","model":"models/gemini-2.5-pro","timestamp":"2026-12-07T10:00:05Z","tokens":{"input":500,"cached":200,"output":300,"thoughts":50}}
"#,
        ),
        (
            "tool",
            r#"{"sessionId":"case2","messages":[{"id":"m3","type":"gemini","model":"models/gemini-2.5-pro","timestamp":"2026-12-07T10:00:00Z","tokens":{"input":1000,"output":100,"thoughts":40,"tool":250,"total":1390}}]}"#,
        ),
    ] {
        fs::write(&f, fixture).unwrap();
        let turns = token_usage::parse_gemini_candidate_file(&f, t).1;
        let rows = parse_gemini_requests(&f, 0);
        let expected = if name == "rewind" { 1450 } else { 1390 };
        assert_eq!(
            (
                turns.iter().map(|t| t.totals.total_tokens).sum::<u64>(),
                rows.iter().map(|t| t.total_tokens).sum::<u64>()
            ),
            (expected, expected)
        );
    }
}
#[test]
#[cfg(windows)]
fn locked_codex_file_keeps_previous_usage_and_retries_after_unlock() {
    let d = root("c");
    let f = d.join(".codex/sessions/rollout-demo.jsonl");
    fs::create_dir_all(f.parent().unwrap()).unwrap();
    let stamp = (Utc::now() - chrono::Duration::seconds(30)).to_rfc3339();
    let s=serde_json::json!({"timestamp":stamp,"type":"token_usage_record","payload":{"response_id":"demo1","model":"gpt-6.2-sol","usage":{"input_tokens":100000,"cached_input_tokens":40000,"cache_write_input_tokens":20000,"output_tokens":10000,"total_tokens":130000}}}).to_string()+"\n";
    fs::write(&f, &s).unwrap();
    let turns = codex_quota::parse_codex_rollout_file(
        &f,
        chrono::NaiveDate::from_ymd_opt(2000, 1, 1).unwrap(),
    );
    let rows = try_parse_codex_requests(&f, 0).unwrap();
    assert_eq!(
        (
            turns.iter().map(|t| t.1.total_tokens).sum::<u64>(),
            rows.iter().map(|t| t.total_tokens).sum::<u64>()
        ),
        (130000, 130000)
    );
    let count = || {
        let m = RequestMetricsManager::with_config(
            d.join("standalone.sqlite"),
            ScanRoots::under_home(&d),
        );
        m.query(&RequestMetricsQuery {
            force: true,
            range: Some("24h".into()),
            ..Default::default()
        })
        .unwrap()
        .summary
        .total_requests
    };
    let old = count();
    let newer = s.clone() + &s.replace("demo1", "demo2");
    fs::write(&f, &newer).unwrap();
    fs::File::options()
        .write(true)
        .open(&f)
        .unwrap()
        .set_modified(std::time::SystemTime::now() - Duration::from_secs(300))
        .unwrap();
    let hold = fs::OpenOptions::new()
        .read(true)
        .share_mode(0)
        .open(&f)
        .unwrap();
    let busy = count();
    drop(hold);
    let unlocked = count();
    fs::write(&f, newer.clone() + "\n").unwrap();
    let touched = count();
    assert_eq!((old, busy, unlocked, touched), (1, 1, 2, 2));
}
#[test]
fn unchanged_claude_fork_survives_owner_removal() {
    let d = root("cl");
    let p = d.join(".claude/projects/demo");
    fs::create_dir_all(&p).unwrap();
    let a = p.join("a.jsonl");
    let b = p.join("b.jsonl");
    for (file, out) in [(&a, 600), (&b, 300)] {
        let s=serde_json::json!({"type":"assistant","uuid":"a1","parentUuid":"u1","timestamp":(Utc::now()-chrono::Duration::seconds(30)).to_rfc3339(),"message":{"id":"c1","model":"claude-opus-5-5","stop_reason":"end_turn","usage":{"input_tokens":500,"cache_read_input_tokens":1500,"output_tokens":out}}}).to_string()+"\n";
        fs::write(file, &s).unwrap();
        fs::File::options()
            .write(true)
            .open(file)
            .unwrap()
            .set_modified(std::time::SystemTime::now() - Duration::from_secs(300))
            .unwrap();
    }
    let count = || {
        let m = RequestMetricsManager::with_config(
            d.join("standalone.sqlite"),
            ScanRoots::under_home(&d),
        );
        m.query(&RequestMetricsQuery {
            force: true,
            range: Some("24h".into()),
            ..Default::default()
        })
        .unwrap()
        .summary
        .total_requests
    };
    let initial = count();
    fs::remove_file(&a).unwrap();
    let del = count();
    fs::File::options()
        .write(true)
        .open(&b)
        .unwrap()
        .set_modified(std::time::SystemTime::now())
        .unwrap();
    assert_eq!((initial, del, count()), (1, 1, 1));
}
#[test]
fn shared_request_keys_and_interleaved_codex_records_match_across_views() {
    let d = root("both");
    let f = d.join("sample.jsonl");
    let t = chrono::NaiveDate::from_ymd_opt(2000, 1, 1).unwrap();
    let s = concat!(
        r#"{"type":"api-request","id":"gw_req_9","timestamp":"2026-12-07T10:03:00.000Z"}"#,
        "\n",
        r#"{"type":"assistant","requestRef":"gw_req_9","apiBlockIndex":0,"timestamp":"2026-12-07T10:03:02.000Z","message":{"model":"qwen4","stop_reason":null,"usage":{"input_tokens":100,"output_tokens":120}}}"#,
        "\n",
        r#"{"type":"assistant","requestRef":"gw_req_9","apiBlockIndex":1,"timestamp":"2026-12-07T10:03:05.000Z","message":{"model":"qwen4","stop_reason":"end_turn","usage":{"input_tokens":100,"output_tokens":500}}}"#,
        "\n",
    );
    fs::write(&f, s).unwrap();
    let a = crate::claude_quota::parse_claude_jsonl_file(&f, t);
    let b = parse_claude_reader(std::io::Cursor::new(s.as_bytes()), "q", 0);
    assert_eq!(
        (
            a.iter().map(|v| v.1.total_tokens).sum::<u64>(),
            b.iter().map(|v| v.total_tokens).sum::<u64>()
        ),
        (600, 600)
    );
    let mut logs = String::new();
    for (i, x, all) in [(0, 100, 100), (1, 200, 300), (2, 100, 100), (3, 200, 300)] {
        let stamp = (Utc::now() - chrono::Duration::seconds(30 - i)).to_rfc3339();
        let usage = serde_json::json!({"input_tokens":x-20,"output_tokens":20,"total_tokens":x});
        let s = if i < 2 {
            serde_json::json!({"timestamp":stamp,"type":"token_usage_record","payload":{"response_id":format!("r{x}"),"model":"gpt-6.2-sol","usage":usage}})
        } else {
            serde_json::json!({"timestamp":stamp,"type":"event_msg","payload":{"type":"token_count","info":{"last_token_usage":usage,"total_token_usage":{"input_tokens":if x==100 {80}else{260},"output_tokens":if x==100 {20}else{40},"total_tokens":all}}}})
        };
        logs.push_str(&s.to_string());
        logs.push('\n');
    }
    fs::write(&f, logs).unwrap();
    let a = codex_quota::parse_codex_rollout_file(&f, t);
    let b = try_parse_codex_requests(&f, 0).unwrap();
    assert_eq!(
        (
            a.iter().map(|v| v.1.total_tokens).sum::<u64>(),
            b.iter().map(|v| v.total_tokens).sum::<u64>()
        ),
        (300, 300)
    );
}
#[test]
fn short_startup_scan_does_not_mark_old_files_fresh() {
    let d = root("horizon");
    let f = d.join(".codex/sessions/rollout-test.jsonl");
    fs::create_dir_all(f.parent().unwrap()).unwrap();
    let create =
        || RequestMetricsManager::with_config(d.join("synced.sqlite"), ScanRoots::under_home(&d));
    let m = create();
    m.ensure_synced(true, 35).unwrap();
    let age = 6 * 86400;
    let stamp = (Utc::now() - chrono::Duration::seconds(age)).to_rfc3339();
    let s=serde_json::json!({"timestamp":stamp,"type":"token_usage_record","payload":{"response_id":"demo1","model":"gpt-6.2-sol","usage":{"input_tokens":500,"output_tokens":200,"total_tokens":700}}}).to_string()+"\n";
    fs::write(&f, &s).unwrap();
    fs::File::options()
        .write(true)
        .open(&f)
        .unwrap()
        .set_modified(std::time::SystemTime::now() - Duration::from_secs(age as u64))
        .unwrap();
    let m = create();
    m.ensure_synced(false, 2).unwrap();
    m.ensure_synced(false, RETENTION_DAYS).unwrap();
    let count = |force: bool| {
        m.query(&RequestMetricsQuery {
            force,
            range: Some("30d".into()),
            ..Default::default()
        })
        .unwrap()
        .summary
        .total_requests
    };
    assert_eq!((count(false), count(true)), (1, 1));
}

#[test]
fn both_reports_disclose_unassigned_models_and_low_quota_rearms_on_switch() {
    use crate::quota_cycle::{CycleModels, QuotaCycle, QuotaCycleSelection, QuotaCycleUsage};
    let conn = open_metrics_db(Path::new(":memory:")).unwrap();
    let start = Utc::now().timestamp_millis() - 2 * 3_600_000;
    let end = start + 4 * 3_600_000;
    let now = Utc::now().timestamp_millis();
    let snapshot: crate::pty_quota::QuotaSnapshot = serde_json::from_value(serde_json::json!({
        "provider":"antigravity", "source":"fixture", "agy_binary":"fixture", "cached":false,
        "fetched_at":Utc::now().to_rfc3339(), "groups":[{
            "name":"Gemini Models", "models":["Gemini 4 Neon"], "five_hour":{
                "remaining_percent":90, "used_percent":10, "status_text":"",
                "cycle":QuotaCycle::anchored(start, end, 0, false)
            }
        }]
    }))
    .unwrap();
    for (id, timestamp, source, model) in [
        ("before", start - 1, "antigravity", "gemini-4-neon"),
        ("first", start, "antigravity", "Gemini 4 Neon (High)"),
        ("last", now - 1, "antigravity", "gemini-4-neon-xhigh"),
        ("after", end, "antigravity", "gemini-4-neon"),
        ("other", start, "antigravity", "claude-opus-5-5"),
        ("unknown", start, "antigravity", "unknown"),
        ("gemini-cli", start, "gemini", "gemini-4-neon"),
    ] {
        conn.execute(
            "INSERT INTO request_events VALUES (?1,'antigravity',?2,?3,?4,
                    100,20,8,2,130,NULL,NULL,NULL,'none',1,'fixture','unknown',0)",
            params![id, source, model, timestamp],
        )
        .unwrap();
    }
    let selection = QuotaCycleSelection {
        provider: "antigravity".into(),
        group: None,
        group_name: None,
        slot: None,
    };
    let mut usage = QuotaCycleUsage::resolve(&selection, Some(&snapshot), now);
    let scope = CycleModels::for_group(&snapshot, 0).unwrap();
    fill_quota_cycle_usage(
        &conn,
        &mut usage,
        &scope,
        start,
        now,
        &crate::api_pricing::current(),
    )
    .unwrap();

    let mut query = RequestMetricsQuery {
        provider: Some("antigravity".into()),
        range: Some("quota_cycle".into()),
        ..Default::default()
    };
    query.set_quota_scope(vec![(selection, Some(snapshot.clone()))]);
    let report = query_report_from_conn(&conn, &query, String::new(), 0, false).unwrap();
    assert_eq!(
        (
            usage.unassigned_requests,
            report.quota_cycles[0].unassigned_requests
        ),
        (1, 1)
    );
    let mut tracker = crate::alerts::AlertTracker::default();
    let mut a = snapshot.clone();
    a.groups[0].five_hour.as_mut().unwrap().remaining_percent = 4.;
    a.account = Some("A".to_string());
    let first = tracker.evaluate(&a, true, &[10, 5]).len();
    a.account = Some("B".to_string());
    let second = tracker.evaluate(&a, true, &[10, 5]).len();
    assert_eq!((first, second), (1, 1));
}
