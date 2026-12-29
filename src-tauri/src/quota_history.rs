//! Daily observed decreases, independent of the snapshot cache and local token logs.
use crate::pty_quota::{QuotaSnapshot, QuotaWindow};
use crate::storage::{
    app_data_dir, PROVIDER_ANTIGRAVITY, PROVIDER_CODEX, PROVIDER_GROK, PROVIDER_KIMI,
    PROVIDER_MINIMAX, PROVIDER_QODER, QUOTA_TRAY_PROVIDERS,
};
use chrono::{DateTime, Days, Local, NaiveDate};
use rusqlite::{params, Connection, OpenFlags, TransactionBehavior};
use serde::Serialize;
use sha2::{Digest, Sha256};
use std::path::Path;
use std::time::Duration;

type HistoryResult<T> = Result<T, Box<dyn std::error::Error>>;

const FILE: &str = "quota-history.sqlite";
const SCHEMA_VERSION: u32 = 2;

#[derive(Debug, Serialize)]
pub(crate) struct DailyQuota {
    day: String,
    pool: String,
    pool_id: String,
    window: String,
    window_minutes: Option<u32>,
    plan_tier: Option<String>,
    schema_version: u32,
    samples: u32,
    first_time: String,
    last_time: String,
    first_remaining: f64,
    last_remaining: f64,
    drop_points: f64,
    reset_count: Option<u32>,
    max_sample_gap: Option<i64>,
}

// Headless agy often omits account metadata. Never promote a previous badge to a
// verified identity. Only consecutive anonymous snapshots share a local marker.
// It survives a restart in the snapshot cache, which is cleared on sign-out.
pub(crate) fn prepare_identity(snap: &mut QuotaSnapshot, prev: Option<&QuotaSnapshot>) {
    if snap.provider != PROVIDER_ANTIGRAVITY {
        return;
    }
    if snap.account.as_deref().is_none_or(|v| v.trim().is_empty()) {
        snap.account = None;
        snap.anonymous_since = prev
            .filter(|p| p.provider == snap.provider && p.account.is_none())
            .and_then(|p| p.anonymous_since.clone())
            .or_else(|| Some(snap.fetched_at.clone()));
    } else {
        snap.anonymous_since = None;
        if snap.plan.is_none() {
            snap.plan = prev
                .filter(|p| !p.cached && p.account == snap.account)
                .and_then(|p| p.plan.clone());
        }
    }
}

// Only known tier names may enter the history DB. Kimi infers its badge from
// the selected model and MiniMax optionally appends a temporary multiplier.
fn plan_tier(snap: &QuotaSnapshot) -> Option<String> {
    let raw = snap.plan.as_deref()?.trim().to_ascii_lowercase();
    if snap.provider == PROVIDER_KIMI {
        return None;
    }
    if snap.provider == PROVIDER_MINIMAX && raw.split(" · ").next() == Some("token plan") {
        return Some("token_plan".into());
    }
    let tier = raw
        .strip_prefix("google ai ")
        .or_else(|| raw.strip_prefix("claude "))
        .unwrap_or(&raw);
    match tier {
        "free" | "lite" | "plus" | "pro" | "pro lite" | "pro max" | "pro trial" | "pro+"
        | "max" | "max 5x" | "max 20x" | "ultra" | "ultra light" | "ultra 5x" | "ultra 20x"
        | "team" | "business" | "enterprise" | "edu" | "go" | "grok pro" | "supergrok"
        | "supergrok heavy" | "ultra lite" | "gemini enterprise" => Some(tier.replace(' ', "_")),
        "opencode go" => Some("go".into()),
        "teams" => Some("team".into()),
        _ => None,
    }
}

// An installation-specific identifier keeps account/plan changes separate without
// copying account names, emails or arbitrary plan labels into the history database.
fn scope(db: &Connection, snap: &QuotaSnapshot) -> rusqlite::Result<Vec<u8>> {
    let salt: Vec<u8> = db.query_row("SELECT salt FROM installation WHERE id = 1", [], |r| {
        r.get(0)
    })?;
    let plan = match snap.provider.as_str() {
        PROVIDER_KIMI | PROVIDER_MINIMAX => "",
        _ => snap.plan.as_deref().unwrap_or_default(),
    };
    let mut hash = Sha256::new();
    hash.update(salt);
    for part in [
        snap.provider.as_str(),
        snap.account.as_deref().unwrap_or_default(),
        plan,
    ]
    .into_iter()
    .chain(snap.anonymous_since.as_deref())
    {
        let value = part.trim().to_ascii_lowercase();
        hash.update((value.len() as u64).to_le_bytes());
        hash.update(value.as_bytes());
    }
    Ok(hash.finalize().to_vec())
}

fn window_key(provider: &str, slot: &str, win: &QuotaWindow) -> (String, Option<u32>) {
    match (provider, slot) {
        (PROVIDER_KIMI, "weekly") if win.status_text.starts_with("Monthly") => {
            ("monthly".into(), None)
        }
        (PROVIDER_QODER, "weekly") => ("credits".into(), None),
        (PROVIDER_CODEX | PROVIDER_GROK, _) => {
            if let Some(role) = &win.window_role {
                let key = match win.window_minutes {
                    Some(minutes) => format!("{role}_{minutes}"),
                    None => role.clone(),
                };
                return (key, win.window_minutes);
            }
            let kind = match win.window_minutes {
                Some(300) => "five_hour".into(),
                Some(10080) => "weekly".into(),
                Some(minutes) => format!("duration_{minutes}"),
                None => slot.into(),
            };
            (kind, win.window_minutes)
        }
        _ => (
            slot.into(),
            Some(if slot == "weekly" { 10080 } else { 300 }),
        ),
    }
}

fn init_schema(db: &Connection) -> HistoryResult<()> {
    let version: u32 = db.pragma_query_value(None, "user_version", |r| r.get(0))?;
    if version == SCHEMA_VERSION {
        return Ok(());
    }
    if version > SCHEMA_VERSION {
        return Err("Quota history was created by a newer version".into());
    }
    let legacy: bool = db.query_row(
        "SELECT EXISTS (SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'daily_quota')",
        [],
        |r| r.get(0),
    )?;
    if legacy {
        db.execute_batch("ALTER TABLE daily_quota RENAME TO daily_quota_v1;")?;
    }
    db.execute_batch(
        "CREATE TABLE IF NOT EXISTS installation (id INTEGER PRIMARY KEY, salt BLOB NOT NULL);
         INSERT OR IGNORE INTO installation VALUES (1, randomblob(16));
         CREATE TABLE daily_quota (
            provider TEXT NOT NULL, scope BLOB NOT NULL, day TEXT NOT NULL,
            pool_id TEXT NOT NULL, pool TEXT NOT NULL, window TEXT NOT NULL,
            window_minutes INTEGER, plan_tier TEXT, schema_version INTEGER NOT NULL,
            samples INTEGER NOT NULL, last_ms INTEGER NOT NULL,
            first_time TEXT NOT NULL, last_time TEXT NOT NULL,
            first_remaining REAL NOT NULL, last_remaining REAL NOT NULL,
            drop_points REAL NOT NULL, reset_count INTEGER, max_sample_gap INTEGER,
            PRIMARY KEY (provider, scope, day, pool_id, window, schema_version)
         ) WITHOUT ROWID;",
    )?;
    if legacy {
        // The original aggregates lack reliable pool IDs, durations and sample gaps.
        // Keep them available separately without guessing how to join split series.
        db.execute_batch(
            "INSERT INTO daily_quota
                (provider, scope, day, pool_id, pool, window, schema_version, samples, last_ms,
                 first_time, last_time, first_remaining, last_remaining, drop_points)
             SELECT provider, scope, day, pool, pool, window, 1, samples, last_ms,
                    first_time, last_time, first_remaining, last_remaining, drop_points
             FROM daily_quota_v1;
             DROP TABLE daily_quota_v1;",
        )?;
    }
    db.pragma_update(None, "user_version", SCHEMA_VERSION)?;
    Ok(())
}

pub(crate) fn record(snap: &QuotaSnapshot) -> HistoryResult<()> {
    record_at(&app_data_dir().join(FILE), snap)
}

fn record_at(path: &Path, snap: &QuotaSnapshot) -> HistoryResult<()> {
    if snap.cached || !QUOTA_TRAY_PROVIDERS.contains(&snap.provider.as_str()) {
        return Ok(());
    }
    let mut windows = Vec::new();
    for group in &snap.groups {
        let pool_id = group
            .pool_id
            .as_deref()
            .filter(|id| !id.trim().is_empty())
            .map(str::to_owned)
            .unwrap_or_else(|| {
                group
                    .name
                    .split_whitespace()
                    .collect::<Vec<_>>()
                    .join(" ")
                    .to_lowercase()
            });
        for (slot, win) in [("weekly", &group.weekly), ("five_hour", &group.five_hour)] {
            let Some(win) = win else { continue };
            if !(0.0..=100.0).contains(&win.remaining_percent) || win.status_text == "Unlimited" {
                continue;
            }
            let (kind, minutes) = window_key(&snap.provider, slot, win);
            windows.push((
                pool_id.clone(),
                &group.name,
                kind,
                minutes,
                win.remaining_percent,
            ));
        }
    }
    if windows.is_empty() {
        return Ok(());
    }
    let time = DateTime::parse_from_rfc3339(&snap.fetched_at)?.with_timezone(&Local);
    let day = time.date_naive().to_string();
    let clock = time.format("%H:%M").to_string();
    let tier = plan_tier(snap);
    if let Some(dir) = path.parent() {
        std::fs::create_dir_all(dir)?;
    }
    let mut db = Connection::open(path)?;
    db.busy_timeout(Duration::from_secs(2))?;
    let tx = db.transaction_with_behavior(TransactionBehavior::Immediate)?;
    init_schema(&tx)?;
    let id = scope(&tx, snap)?;
    // Each day starts at its first reading. Only observable increases count as
    // refills. Measure gaps in elapsed seconds, including across DST transitions.
    let mut stmt = tx.prepare(
        "INSERT INTO daily_quota
            (provider, scope, day, pool_id, pool, window, window_minutes, plan_tier, schema_version,
             samples, last_ms, first_time, last_time, first_remaining, last_remaining, drop_points, reset_count)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, 1, ?10, ?11, ?11, ?12, ?12, 0, 0)
         ON CONFLICT (provider, scope, day, pool_id, window, schema_version) DO UPDATE SET
            samples = samples + 1, pool = excluded.pool,
            drop_points = drop_points + max(0, last_remaining - excluded.last_remaining),
            reset_count = reset_count + (excluded.last_remaining > last_remaining),
            max_sample_gap = max(coalesce(max_sample_gap, 0), (excluded.last_ms - last_ms) / 1000),
            last_ms = excluded.last_ms, last_time = excluded.last_time,
            last_remaining = excluded.last_remaining
         WHERE excluded.last_ms > last_ms",
    )?;
    for (pool_id, pool, kind, minutes, pct) in windows {
        stmt.execute(params![
            snap.provider,
            id,
            day,
            pool_id,
            pool,
            kind,
            minutes,
            tier,
            SCHEMA_VERSION,
            time.timestamp_millis(),
            clock,
            pct
        ])?;
    }
    drop(stmt);
    tx.commit()?;
    Ok(())
}

pub(crate) fn recent(snap: &QuotaSnapshot) -> HistoryResult<Vec<DailyQuota>> {
    recent_at(&app_data_dir().join(FILE), snap, Local::now().date_naive())
}

fn recent_at(
    path: &Path,
    snap: &QuotaSnapshot,
    today: NaiveDate,
) -> HistoryResult<Vec<DailyQuota>> {
    if !path.try_exists()? {
        return Ok(vec![]);
    }
    let db = Connection::open_with_flags(path, OpenFlags::SQLITE_OPEN_READ_ONLY)?;
    let version: u32 = db.pragma_query_value(None, "user_version", |r| r.get(0))?;
    // Cache-only previews must work before the first write upgrades the file.
    let columns = if version < SCHEMA_VERSION {
        "pool, NULL, NULL, 1, NULL, NULL"
    } else {
        "pool_id, window_minutes, plan_tier, schema_version, reset_count, max_sample_gap"
    };
    let mut stmt = db.prepare(&format!(
        "SELECT day, pool, window, samples, first_time, last_time,
                first_remaining, last_remaining, drop_points, {columns}
         FROM daily_quota WHERE provider = ?1 AND scope = ?2 AND day BETWEEN ?3 AND ?4
         ORDER BY day DESC, pool, window"
    ))?;
    let start = today - Days::new(6);
    let rows = stmt.query_map(
        params![
            snap.provider,
            scope(&db, snap)?,
            start.to_string(),
            today.to_string()
        ],
        |row| {
            Ok(DailyQuota {
                day: row.get(0)?,
                pool: row.get(1)?,
                window: row.get(2)?,
                samples: row.get(3)?,
                first_time: row.get(4)?,
                last_time: row.get(5)?,
                first_remaining: row.get(6)?,
                last_remaining: row.get(7)?,
                drop_points: row.get(8)?,
                pool_id: row.get(9)?,
                window_minutes: row.get(10)?,
                plan_tier: row.get(11)?,
                schema_version: row.get(12)?,
                reset_count: row.get(13)?,
                max_sample_gap: row.get(14)?,
            })
        },
    )?;
    Ok(rows.collect::<rusqlite::Result<_>>()?)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::pty_quota::{QuotaGroup, QuotaWindow};
    use chrono::{TimeZone, Utc};

    fn sample(day: u32, hour: u32, minute: u32, remaining: f64) -> QuotaSnapshot {
        let time = Local
            .with_ymd_and_hms(2026, 1, day, hour, minute, 0)
            .unwrap();
        QuotaSnapshot {
            provider: "codex".into(),
            source: "official-codex-app-server".into(),
            agy_binary: "/private/cli".into(),
            cli_version: None,
            account: Some("original@example.test".into()),
            plan: Some("Pro".into()),
            balance: None,
            fetched_at: time.with_timezone(&Utc).to_rfc3339(),
            anonymous_since: None,
            cached: false,
            groups: vec![QuotaGroup {
                pool_id: None,
                name: "Codex".into(),
                models: vec![],
                weekly: Some(window(remaining)),
                five_hour: None,
            }],
        }
    }

    fn window(remaining: f64) -> QuotaWindow {
        QuotaWindow {
            window_role: None,
            window_minutes: None,
            remaining_percent: remaining,
            used_percent: 100.0 - remaining,
            status_text: "OK".into(),
            resets_in: None,
        }
    }

    fn read(path: &Path, snap: &QuotaSnapshot) -> Vec<DailyQuota> {
        recent_at(path, snap, NaiveDate::from_ymd_opt(2026, 1, 10).unwrap()).unwrap()
    }

    #[test]
    fn persists_positive_deltas_across_resets_and_reopens_without_capping() {
        let tmp = tempfile::tempdir().unwrap();
        let path = tmp.path().join(FILE);
        for (hour, pct) in [(1, 90.5), (3, 10.0), (4, 100.0), (5, 0.0), (6, 0.0)] {
            record_at(&path, &sample(10, hour, 0, pct)).unwrap();
        }
        let snap = sample(10, 6, 0, 0.0);
        record_at(&path, &snap).unwrap();
        record_at(&path, &sample(10, 4, 30, 99.0)).unwrap();
        let rows = read(&path, &snap);
        assert_eq!(rows.len(), 1);
        let row = &rows[0];
        assert_eq!(row.samples, 5);
        assert_eq!(row.drop_points, 180.5);
        assert_eq!(row.reset_count, Some(1));
        assert_eq!(row.max_sample_gap, Some(7200));
        assert_eq!((row.first_remaining, row.last_remaining), (90.5, 0.0));
        assert_eq!(row.first_time, "01:00");
        assert_eq!(row.last_time, "06:00");
    }

    #[test]
    fn midnight_starts_a_new_local_baseline_and_query_spans_seven_calendar_days() {
        let tmp = tempfile::tempdir().unwrap();
        let path = tmp.path().join(FILE);
        let midnight = sample(10, 0, 0, 40.0);
        for snap in [
            sample(3, 12, 0, 50.0),
            sample(4, 0, 0, 60.0),
            sample(9, 22, 0, 100.0),
            sample(9, 23, 59, 70.0),
            midnight.clone(),
            sample(11, 1, 0, 20.0),
        ] {
            record_at(&path, &snap).unwrap();
        }
        let rows = read(&path, &midnight);
        assert_eq!(rows.len(), 3);
        assert_eq!(rows[0].day, "2026-01-10");
        assert_eq!(rows[0].first_time, "00:00");
        assert_eq!((rows[0].samples, rows[0].drop_points), (1, 0.0));
        assert_eq!(rows[1].last_time, "23:59");
        assert_eq!(rows[1].drop_points, 30.0);
        assert_eq!(rows[2].day, "2026-01-04");
        record_at(&path, &sample(10, 0, 30, 40.0)).unwrap();
        let rows = read(&path, &midnight);
        assert_eq!((rows[0].samples, rows[0].drop_points), (2, 0.0));
    }

    #[test]
    fn separates_provider_account_plan_pool_and_window_without_storing_email() {
        let tmp = tempfile::tempdir().unwrap();
        let path = tmp.path().join(FILE);
        let mut snap = sample(10, 1, 0, 90.0);
        snap.groups[0].five_hour = Some(window(80.0));
        let mut other = snap.groups[0].clone();
        other.name = "Extra".into();
        other.five_hour = None;
        snap.groups.push(other);
        record_at(&path, &snap).unwrap();
        let next = sample(10, 2, 0, 5.0);
        for different in [
            QuotaSnapshot {
                account: Some("other@example.test".into()),
                ..next.clone()
            },
            QuotaSnapshot {
                plan: Some("Plus".into()),
                ..next.clone()
            },
            QuotaSnapshot {
                provider: "claude".into(),
                ..next.clone()
            },
        ] {
            record_at(&path, &different).unwrap();
            assert_eq!(read(&path, &different)[0].samples, 1);
        }
        snap.fetched_at = sample(10, 3, 0, 0.0).fetched_at;
        snap.groups.reverse();
        snap.groups[0].weekly = Some(window(60.0));
        snap.groups[1].weekly = Some(window(80.0));
        snap.groups[1].five_hour = Some(window(60.0));
        record_at(&path, &snap).unwrap();
        let rows = read(&path, &snap);
        assert_eq!(rows.len(), 3);
        assert_eq!(rows[0].window, "five_hour");
        assert_eq!(rows[0].drop_points, 20.0);
        assert_eq!(rows[1].drop_points, 10.0);
        assert_eq!(rows[2].pool, "Extra");
        assert_eq!(rows[2].drop_points, 30.0);
        let bytes = std::fs::read(path).unwrap();
        let raw = String::from_utf8_lossy(&bytes);
        assert!(!raw.contains("example.test") && !raw.contains("/private/cli"));
    }

    #[test]
    fn ignores_model_and_boost_labels_but_keeps_monthly_and_weekly_separate() {
        let tmp = tempfile::tempdir().unwrap();
        let path = tmp.path().join(FILE);
        for (provider, old, new) in [
            ("kimi", "Kimi Code", "Kimi Pro"),
            ("minimax", "Token Plan · 1.5x", "Token Plan"),
        ] {
            let mut snap = sample(10, 1, 0, 60.0);
            snap.provider = provider.into();
            snap.plan = Some(old.into());
            record_at(&path, &snap).unwrap();
            snap.plan = Some(new.into());
            snap.fetched_at = sample(10, 2, 0, 0.0).fetched_at;
            snap.groups[0].weekly = Some(window(50.0));
            record_at(&path, &snap).unwrap();
            assert_eq!(read(&path, &snap)[0].drop_points, 10.0);
            if provider == "kimi" {
                snap.fetched_at = sample(10, 3, 0, 0.0).fetched_at;
                snap.groups[0].weekly = Some(QuotaWindow {
                    status_text: "Monthly · Resets in 14d".into(),
                    ..window(15.0)
                });
                record_at(&path, &snap).unwrap();
                let rows = read(&path, &snap);
                assert_eq!(rows.len(), 2);
                assert_eq!(rows[0].window, "monthly");
                assert!(rows[0].window_minutes.is_none() && rows[0].plan_tier.is_none());
                assert_eq!(rows[0].samples, 1);
                assert_eq!(rows[1].drop_points, 10.0);
            }
        }
    }

    #[test]
    fn skips_cache_non_quota_and_invalid_windows_and_reports_storage_errors() {
        let tmp = tempfile::tempdir().unwrap();
        let path = tmp.path().join(FILE);
        let snap = sample(10, 1, 0, 75.0);
        let mut unlimited = snap.clone();
        unlimited.groups[0].weekly.as_mut().unwrap().status_text = "Unlimited".into();
        for skipped in [
            QuotaSnapshot {
                cached: true,
                ..snap.clone()
            },
            QuotaSnapshot {
                provider: "dsh".into(),
                ..snap.clone()
            },
            QuotaSnapshot {
                groups: vec![],
                ..snap.clone()
            },
            sample(10, 2, 0, f64::NAN),
            sample(10, 3, 0, 101.0),
            unlimited,
        ] {
            record_at(&path, &skipped).unwrap();
        }
        assert!(read(&path, &snap).is_empty());
        assert!(!path.exists());
        std::fs::write(&path, b"invalid database").unwrap();
        assert!(record_at(&path, &snap).is_err());
        assert!(recent_at(&path, &snap, Local::now().date_naive()).is_err());
    }

    #[test]
    fn agy_never_reuses_cached_account_for_anonymous_usage_or_crosses_sign_out() {
        let tmp = tempfile::tempdir().unwrap();
        let path = tmp.path().join(FILE);
        let mut a = sample(10, 1, 0, 90.0);
        a.provider = PROVIDER_ANTIGRAVITY.into();
        record_at(&path, &a).unwrap();
        a.cached = true;
        let unverified = |hour, remaining| QuotaSnapshot {
            provider: PROVIDER_ANTIGRAVITY.into(),
            account: None,
            plan: None,
            ..sample(10, hour, 0, remaining)
        };
        let mut b = unverified(2, 20.0);
        prepare_identity(&mut b, Some(&a));
        assert!(b.account.is_none() && b.plan.is_none());
        assert!(read(&path, &b).is_empty());
        record_at(&path, &b).unwrap();
        assert_eq!(read(&path, &b)[0].drop_points, 0.0);

        let mut restarted: QuotaSnapshot =
            serde_json::from_str(&serde_json::to_string(&b).unwrap()).unwrap();
        restarted.cached = true;
        let mut same = unverified(3, 10.0);
        prepare_identity(&mut same, Some(&restarted));
        record_at(&path, &same).unwrap();
        assert_eq!(read(&path, &same)[0].drop_points, 10.0);

        // An explicit sign-out invalidates both the runtime snapshot and disk cache.
        let mut next = unverified(4, 1.0);
        prepare_identity(&mut next, None);
        record_at(&path, &next).unwrap();
        assert_eq!(read(&path, &next)[0].samples, 1);
        assert_eq!(read(&path, &a)[0].samples, 1);
        next.account = Some("second@example.test".into());
        prepare_identity(&mut next, Some(&a));
        assert!(next.plan.is_none() && next.anonymous_since.is_none());
        assert!(read(&path, &next).is_empty());
    }

    #[test]
    fn agy_normalizes_pty_and_json_names_without_merging_other_pools() {
        let tmp = tempfile::tempdir().unwrap();
        let path = tmp.path().join(FILE);
        let mut snap = sample(10, 0, 0, 93.82);
        snap.provider = PROVIDER_ANTIGRAVITY.into();
        snap.plan = Some("Google AI Ultra 5x".into());
        snap.groups[0].name = "GEMINI MODELS".into();
        record_at(&path, &snap).unwrap();
        snap.fetched_at = sample(10, 0, 13, 0.0).fetched_at;
        snap.groups[0].name = "Gemini  Models".into();
        snap.groups[0].weekly = Some(window(28.49));
        snap.groups.push(QuotaGroup {
            name: "Claude and GPT models".into(),
            ..snap.groups[0].clone()
        });
        record_at(&path, &snap).unwrap();
        let rows = read(&path, &snap);
        assert_eq!(rows.len(), 2);
        let row = rows.iter().find(|r| r.pool_id == "gemini models").unwrap();
        assert_eq!(row.samples, 2);
        assert!((row.drop_points - 65.33).abs() < 1e-8);
        assert_eq!(row.window_minutes, Some(10080));
        assert_eq!(row.plan_tier.as_deref(), Some("ultra_5x"));
        assert_eq!(row.max_sample_gap, Some(780));
        assert_eq!(row.reset_count, Some(0));
        assert_eq!(row.schema_version, SCHEMA_VERSION);
    }

    #[test]
    fn codex_limit_id_and_duration_survive_slot_changes_and_renames() {
        let tmp = tempfile::tempdir().unwrap();
        let path = tmp.path().join(FILE);
        let mut entry = serde_json::json!({
            "limitName": "Spark", "primary": { "windowDurationMins": 300, "usedPercent": 10 },
            "secondary": { "windowDurationMins": 360, "usedPercent": 20 }
        });
        let mut snap = sample(10, 1, 0, 0.0);
        for hour in 1..=3 {
            let mut input = entry.clone();
            if hour == 2 {
                input["primary"] = serde_json::Value::Null;
            }
            snap.fetched_at = sample(10, hour, 0, 0.0).fetched_at;
            snap.groups =
                vec![
                    crate::codex_quota::parse_limit_entry("alpha_spark", &input, Utc::now())
                        .unwrap(),
                ];
            record_at(&path, &snap).unwrap();
            entry["limitName"] = "Renamed".into();
        }
        let rows = read(&path, &snap);
        assert_eq!(rows.len(), 2);
        assert!(rows
            .iter()
            .all(|r| r.pool_id == "alpha_spark" && r.pool == "Renamed" && r.drop_points == 0.0));
        let five = rows.iter().find(|r| r.window_minutes == Some(300)).unwrap();
        let six = rows.iter().find(|r| r.window_minutes == Some(360)).unwrap();
        assert_eq!((five.samples, six.samples), (2, 3));
        assert_eq!(
            (five.max_sample_gap, six.max_sample_gap),
            (Some(7200), Some(3600))
        );
        assert_eq!(six.window, "duration_360");
        snap.groups[0].pool_id = Some("beta_spark".into());
        record_at(&path, &snap).unwrap();
        assert_eq!(read(&path, &snap).len(), 4);
    }

    #[test]
    fn upgrades_unversioned_history_atomically_and_does_not_invent_legacy_metrics() {
        let tmp = tempfile::tempdir().unwrap();
        let path = tmp.path().join(FILE);
        let snap = sample(10, 3, 0, 20.0);
        let db = Connection::open(&path).unwrap();
        db.execute_batch("CREATE TABLE installation (id INTEGER PRIMARY KEY, salt BLOB NOT NULL);
            INSERT INTO installation VALUES (1, randomblob(16));
            CREATE TABLE daily_quota (provider TEXT, scope BLOB, day TEXT, pool TEXT, window TEXT,
              samples INTEGER, last_ms INTEGER, first_time TEXT, last_time TEXT, first_remaining REAL,
              last_remaining REAL, drop_points REAL, PRIMARY KEY(provider,scope,day,pool,window)) WITHOUT ROWID;").unwrap();
        db.execute(
            "INSERT INTO daily_quota VALUES ('codex',?1,'2026-01-10','Codex','weekly',
            2,1,'01:00','02:00',80,60,20)",
            params![scope(&db, &snap).unwrap()],
        )
        .unwrap();
        assert_eq!(read(&path, &snap)[0].drop_points, 20.0);
        record_at(&path, &snap).unwrap();
        let rows = read(&path, &snap);
        assert_eq!(rows.len(), 2);
        let old = rows.iter().find(|r| r.schema_version == 1).unwrap();
        assert_eq!(old.drop_points, 20.0);
        assert!(
            old.reset_count.is_none() && old.max_sample_gap.is_none() && old.plan_tier.is_none()
        );
        let new = rows
            .iter()
            .find(|r| r.schema_version == SCHEMA_VERSION)
            .unwrap();
        assert_eq!(new.samples, 1);
        assert_eq!(new.max_sample_gap, None);
        assert_eq!(new.plan_tier.as_deref(), Some("pro"));
        assert_eq!(
            db.pragma_query_value(None, "user_version", |r| r.get::<_, u32>(0))
                .unwrap(),
            SCHEMA_VERSION
        );
    }

    #[test]
    fn failed_write_does_not_hide_readable_history_or_corrupt_the_next_gap() {
        let tmp = tempfile::tempdir().unwrap();
        let path = tmp.path().join(FILE);
        let snap = sample(10, 1, 0, 80.0);
        record_at(&path, &snap).unwrap();
        let db = Connection::open(&path).unwrap();
        db.execute_batch("BEGIN IMMEDIATE").unwrap();
        assert!(record_at(&path, &sample(10, 2, 0, 50.0)).is_err());
        assert_eq!(read(&path, &snap)[0].last_remaining, 80.0);
        db.execute_batch("ROLLBACK").unwrap();
        record_at(&path, &sample(10, 3, 0, 60.0)).unwrap();
        let row = &read(&path, &snap)[0];
        assert_eq!(
            (row.samples, row.drop_points, row.max_sample_gap),
            (2, 20.0, Some(7200))
        );
    }

    #[test]
    fn never_copies_unknown_tiers_or_infers_a_duration_for_monthly_and_credits() {
        let tmp = tempfile::tempdir().unwrap();
        let path = tmp.path().join(FILE);
        let mut snap = sample(10, 1, 0, 80.0);
        snap.plan = Some("custom-org@example.test".into());
        snap.provider = PROVIDER_QODER.into();
        record_at(&path, &snap).unwrap();
        let row = &read(&path, &snap)[0];
        assert!(row.plan_tier.is_none() && row.window_minutes.is_none());
        assert_eq!(row.window, "credits");
        assert!(!String::from_utf8_lossy(&std::fs::read(path).unwrap()).contains("custom-org"));
    }

    #[test]
    fn codex_missing_duration_stays_separate_from_known_duration_when_secondary_moves() {
        let tmp = tempfile::tempdir().unwrap();
        let path = tmp.path().join(FILE);
        let mut snap = sample(10, 1, 0, 0.0);
        let mut entry = serde_json::json!({
            "primary": { "windowDurationMins": 300, "usedPercent": 10 },
            "secondary": { "usedPercent": 80 }
        });
        for hour in 1..=2 {
            snap.fetched_at = sample(10, hour, 0, 0.0).fetched_at;
            snap.groups =
                vec![crate::codex_quota::parse_limit_entry("codex", &entry, Utc::now()).unwrap()];
            record_at(&path, &snap).unwrap();
            entry["primary"] = serde_json::Value::Null;
        }
        let rows = read(&path, &snap);
        assert_eq!(rows.len(), 2);
        assert!(rows.iter().all(|r| r.drop_points == 0.0));
        let second = rows.iter().find(|r| r.window == "secondary").unwrap();
        assert_eq!(second.samples, 2);
        assert_eq!(second.window_minutes, None);

        let same = serde_json::json!({
            "primary": { "windowDurationMins": 300, "usedPercent": 10 },
            "secondary": { "windowDurationMins": 300, "usedPercent": 80 }
        });
        snap.groups =
            vec![crate::codex_quota::parse_limit_entry("codex", &same, Utc::now()).unwrap()];
        record_at(&path, &snap).unwrap();
        let rows = read(&path, &snap);
        assert_eq!(rows.len(), 4);
        assert!(rows
            .iter()
            .any(|r| r.window == "primary_300" && r.last_remaining == 90.0));
        assert!(rows
            .iter()
            .any(|r| r.window == "secondary_300" && r.last_remaining == 20.0));
    }

    #[test]
    fn stores_normalized_plan_tiers_without_model_or_boost_suffixes() {
        let mut snap = sample(10, 1, 0, 90.0);
        for (provider, label, expected) in [
            ("grok", "Grok Pro", Some("grok_pro")),
            ("minimax", "Token Plan · 1.5x", Some("token_plan")),
            ("claude", "Claude Max 20x", Some("max_20x")),
            ("opencode", "OpenCode Go", Some("go")),
            ("kimi", "Kimi Pro", None),
        ] {
            snap.provider = provider.into();
            snap.plan = Some(label.into());
            assert_eq!(plan_tier(&snap).as_deref(), expected);
        }
    }
}
