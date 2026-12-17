//! Public price tables. Only text-token tariffs with a recognized schema and
//! unit are accepted. A malformed row invalidates its model's whole tier list.
use super::{clean, tier, RateTier};
use regex::Regex;
use serde_json::Value;
use std::collections::BTreeMap;
use std::sync::LazyLock;

type Prices = BTreeMap<String, Vec<RateTier>>;
type Groups = BTreeMap<String, Option<Vec<RateTier>>>;
type Table = Vec<Vec<String>>;

pub(super) fn parse(source: &str, doc: &str) -> Prices {
    if doc.len() > 10 * 1024 * 1024 {
        return Prices::new();
    }
    match source {
        "volcengine" => return ark(doc),
        "commandcode" => return command_code(doc),
        "kimi" | "aliyun" | "deepseek" | "tencent" => {}
        _ => return Prices::new(),
    }
    static TABLE: LazyLock<Regex> =
        LazyLock::new(|| Regex::new(r"(?is)<table\b[^>]*>(.*?)</table\s*>").unwrap());
    let mut grouped = Groups::new();
    for captures in TABLE.captures_iter(doc).take(512) {
        let Some(rows) = expand_rows(&captures[1]) else {
            continue;
        };
        // Some documents repeat an entire table for desktop and mobile.
        // Never interpret the first row of the second copy as a higher tier.
        let mut table = Groups::new();
        match source {
            "kimi" => kimi(&rows, &mut table),
            "aliyun" => aliyun(&rows, &mut table),
            "deepseek" => deepseek(&rows, &mut table),
            "tencent" => tencent(&rows, &mut table),
            _ => unreachable!(),
        }
        for (key, rates) in table {
            single(&mut grouped, key, rates);
        }
    }
    finish(grouped)
}

fn valid_id(name: &str, prefix: &str) -> bool {
    name.starts_with(prefix)
        && name.len() > prefix.len()
        && name.len() <= 160
        && name
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b"_-.".contains(&b))
}

fn finish(grouped: Groups) -> Prices {
    grouped
        .into_iter()
        .filter_map(|(key, rows)| Some((key, rows?)))
        .collect()
}

fn single(grouped: &mut Groups, key: String, rates: Option<Vec<RateTier>>) {
    grouped
        .entry(key)
        .and_modify(|previous| {
            if *previous != rates {
                *previous = None;
            }
        })
        .or_insert(rates);
}

// A merged header cell occupies all its columns. Bound both physical input
// and expanded cells so a page with unreasonable spans cannot exhaust memory.
fn expand_rows(table: &str) -> Option<Table> {
    static ROW: LazyLock<Regex> =
        LazyLock::new(|| Regex::new(r"(?is)<tr\b[^>]*>(.*?)</tr\s*>").unwrap());
    static CELL: LazyLock<Regex> =
        LazyLock::new(|| Regex::new(r"(?is)<t[hd]\b([^>]*)>(.*?)</t[hd]\s*>").unwrap());
    static SPAN: LazyLock<Regex> =
        LazyLock::new(|| Regex::new(r#"(?i)\s(col|row)span\s*=\s*['"]?(\d+)"#).unwrap());
    let mut cells: Vec<(usize, String)> = Vec::new();
    let mut rows = Table::new();
    let mut budget = 2_000_000usize;
    for row in ROW.captures_iter(table) {
        if rows.len() == 2048 {
            return None;
        }
        let mut cursor = 0usize;
        for cell in CELL.captures_iter(&row[1]) {
            while cells.get(cursor).is_some_and(|(left, _)| *left != 0) {
                cursor += 1;
            }
            let (mut width, mut height) = (1usize, 1usize);
            for attr in SPAN.captures_iter(&cell[1]) {
                let count = attr[2].parse().ok()?;
                if attr[1].eq_ignore_ascii_case("row") {
                    height = count;
                } else {
                    width = count;
                }
            }
            // Tencent's Slate exporter inserts explicit hidden cells for
            // positions already occupied by a vertical span.
            if height == 0 && cell[1].contains("data-slate-node") {
                continue;
            }
            if !(1..=32).contains(&width)
                || !(1..=256).contains(&height)
                || cursor + width > 32
                || cell[2].len() > 32_768
            {
                return None;
            }
            let text = clean(&cell[2]);
            budget = budget.checked_sub(width * height * (text.len() + 24))?;
            for _ in 0..width {
                if cursor == cells.len() {
                    cells.push((0, String::new()));
                }
                if cells[cursor].0 != 0 {
                    return None;
                }
                cells[cursor] = (height, text.clone());
                cursor += 1;
            }
        }
        if let Some(end) = cells.iter().rposition(|(left, _)| *left > 0) {
            let values = cells[..=end]
                .iter_mut()
                .map(|(left, text)| {
                    if *left == 0 {
                        return String::new();
                    }
                    *left -= 1;
                    text.clone()
                })
                .collect();
            rows.push(values);
        }
    }
    (!rows.is_empty()).then_some(rows)
}

fn kimi(rows: &Table, out: &mut Groups) {
    let h = &rows[0];
    if h.len() < 6
        || h[0] != "模型"
        || h[1] != "输入"
        || h[2] != "输出"
        || h[3] != "缓存命中"
        || !h[4].contains("5min")
    {
        return;
    }
    for row in &rows[1..] {
        if !valid_id(&row[0], "kimi-k") {
            continue;
        }
        let rate = |n: usize| {
            row.get(n)?
                .strip_prefix(['¥', '￥'])?
                .strip_suffix("MTok")?
                .trim_end()
                .strip_suffix('/')
                .map(str::trim)
        };
        let parsed = || tier(rate(1)?, rate(2)?, rate(3)?, rate(4)?, None);
        single(out, row[0].clone(), parsed().map(|t| vec![t]));
    }
}

fn deepseek(rows: &Table, out: &mut Groups) {
    let header = &rows[0];
    if header[0] != "MODEL" {
        return;
    }
    let Some(start) = header.iter().position(|s| s.starts_with("deepseek-")) else {
        return;
    };
    let mut rates = [None; 3];
    for row in &rows[1..] {
        let Some(label) = row.get(..start) else {
            continue;
        };
        let label = label.join(" ").to_ascii_uppercase();
        if label.contains("OFF-PEAK") || !label.split_whitespace().any(|word| word == "1M") {
            continue;
        }
        if let Some(index) = ["CACHE MISS", "OUTPUT TOKENS", "CACHE HIT"]
            .iter()
            .position(|s| label.contains(s))
        {
            if rates[index].replace(row).is_some() {
                return;
            }
        }
    }
    let [Some(input), Some(output), Some(hit)] = rates else {
        return;
    };
    for (i, col) in header.iter().enumerate().skip(start) {
        let model = col.split_once(" (").map_or(col.as_str(), |(id, _)| id);
        if !valid_id(model, "deepseek-") {
            continue;
        }
        let parse = || {
            tier(
                input.get(i)?.strip_prefix('$')?,
                output.get(i)?.strip_prefix('$')?,
                hit.get(i)?.strip_prefix('$')?,
                "",
                None,
            )
        };
        single(out, model.into(), parse().map(|t| vec![t]));
    }
}

// Tier bounds are decimal multiples of tokens. An explicit K or M always
// overrides the column unit (Ark's bare integers are thousands of tokens).
fn token_bound(text: &str, default_scale: u64) -> Option<u64> {
    let raw = text.trim().to_ascii_lowercase();
    let (value, scale) = match raw.as_bytes().last()? {
        b'k' => (&raw[..raw.len() - 1], 1_000),
        b'm' => (&raw[..raw.len() - 1], 1_000_000),
        _ => (raw.as_str(), default_scale),
    };
    let (integer, fraction) = value.trim().split_once('.').unwrap_or((value.trim(), ""));
    if fraction.len() > 6 || !fraction.bytes().all(|b| b.is_ascii_digit()) {
        return None;
    }
    let mut digits = integer.split(',');
    let first = digits.next()?;
    if first.is_empty() || !first.bytes().all(|b| b.is_ascii_digit()) {
        return None;
    }
    let mut whole = first.parse::<u64>().ok()?;
    for group in digits {
        if first.len() > 3 || group.len() != 3 || !group.bytes().all(|b| b.is_ascii_digit()) {
            return None;
        }
        whole = whole.checked_mul(1000)?.checked_add(group.parse().ok()?)?;
    }
    let whole = whole.checked_mul(scale)?;
    if fraction.is_empty() {
        return Some(whole);
    }
    let part = fraction.parse::<u64>().ok()?.checked_mul(scale)?;
    let denominator = 10u64.pow(fraction.len() as u32);
    if part % denominator != 0 {
        return None;
    }
    whole.checked_add(part / denominator)
}

fn context(text: &str, scale: u64, previous: u64) -> Option<Option<u64>> {
    let raw = text.trim_start_matches("输入长度").trim();
    if matches!(raw, "-" | "—" | "–" | "No tiered pricing") {
        return (previous == 0).then_some(None);
    }
    let (lower, upper) = if let Some(range) = raw.strip_suffix(']') {
        range.strip_prefix(['[', '(', '（'])?.split_once(',')?
    } else {
        let (start, end) = raw.split_once('≤').or_else(|| raw.split_once("<="))?;
        (
            if start.is_empty() {
                "0"
            } else {
                start.trim_end_matches("<Token")
            },
            end,
        )
    };
    let low = token_bound(lower, scale)?;
    let cap = token_bound(upper, scale)?;
    if low < previous || low > previous.saturating_add(1) || cap <= previous || cap < low {
        return None;
    }
    Some(Some(cap))
}

fn currency_matches(price: &str, usd: bool) -> bool {
    if usd {
        !price.contains(['¥', '￥', '元']) && !price.to_ascii_uppercase().contains("CNY")
    } else {
        !price.contains('$') && !price.to_ascii_uppercase().contains("USD")
    }
}

fn band(out: &mut Groups, key: String, bounds: &str, scale: u64, rates: [&str; 4]) {
    let usd = key.starts_with("aliyun:");
    let group = out.entry(key).or_insert_with(|| Some(Vec::new()));
    let Some(rows) = group else {
        return;
    };
    let next = || {
        if rows.len() >= 10 || !rates.iter().all(|v| currency_matches(v, usd)) {
            return None;
        }
        let previous = match rows.last() {
            Some(prev) => prev.max_prompt_tokens?,
            None => 0,
        };
        let cap = context(bounds, scale, previous)?;
        let [input, output, read, write] = rates;
        tier(input, output, read, write, cap)
    };
    match next() {
        Some(price) => rows.push(price),
        None => *group = None,
    }
}

fn aliyun(rows: &Table, out: &mut Groups) {
    let h = &rows[0];
    // Avoid separate audio, video, batch and modality-specific output rates.
    if h.len() != 7
        || h[0] != "Model ID"
        || h[1] != "Service Deployment Scope"
        || h[2] != "Mode"
        || !h[3].to_lowercase().contains("input token")
        || !h[4].starts_with("Input unit price (per million tokens)")
        || !h[5].starts_with("Output unit price (per million tokens)")
    {
        return;
    }
    for row in &rows[1..] {
        let Some(model) = row[0].split_whitespace().next() else {
            continue;
        };
        if !valid_id(model, "qwen")
            || !row.get(1).is_some_and(|v| v == "International")
            || row[0].contains("Batch")
            || row[0].to_ascii_lowercase().contains("audio")
        {
            continue;
        }
        let key = format!("aliyun:{model}");
        if row.len() != 7 || !row[4].starts_with('$') || !row[5].starts_with('$') {
            out.insert(key, None);
            continue;
        }
        band(out, key, &row[3], 1, [&row[4], &row[5], "", ""]);
    }
}

fn tencent(rows: &Table, out: &mut Groups) {
    let h = &rows[0];
    if h.len() != 9
        || !h[1].starts_with("model（调用参数")
        || !h[4].contains("输入")
        || !h[5].contains("输出")
        || !h[6].contains("缓存命中")
        || !h[7].contains("5min")
        || !h[4..=7].iter().all(|label| label.contains("元/百万"))
    {
        return;
    }
    for row in &rows[1..] {
        let Some(id) = row.get(1).filter(|name| valid_id(name, "hy")) else {
            continue;
        };
        let key = format!("tencent:{id}");
        if row.len() != 9 || !matches!(row[3].as_str(), "-" | "—" | "") {
            out.insert(key, None);
            continue;
        }
        band(out, key, &row[2], 1, [&row[4], &row[5], &row[6], &row[7]]);
    }
}

fn ark(doc: &str) -> Prices {
    // The standard, low-latency and batch tables can be sibling H2 or H3 sections.
    let mut lines = doc.lines();
    let Some(heading) = lines.find(|s| s.trim_start_matches('#').trim() == "在线推理（常规）")
    else {
        return Prices::new();
    };
    let depth = heading.bytes().take_while(|&b| b == b'#').count();
    if !(2..=3).contains(&depth) {
        return Prices::new();
    }
    let mut groups = Groups::new();
    let mut model = None;
    let mut standard = false;
    for line in lines.take_while(|line| {
        let n = line.bytes().take_while(|&b| b == b'#').count();
        n == 0 || n > depth
    }) {
        let line = line.trim().trim_end_matches('\\').trim_end();
        if !line.starts_with('|') || !line.ends_with('|') {
            continue;
        }
        let cells: Vec<_> = line
            .strip_prefix('|')
            .unwrap_or(line)
            .strip_suffix('|')
            .unwrap_or("")
            .split('|')
            .take(9)
            .map(|s| clean(s).replace(r"\-", "-"))
            .collect();
        let Some(label) = cells.first() else { continue };
        if cells.len() == 8 && cells[1].eq_ignore_ascii_case("K token") {
            standard = [2, 4, 6]
                .into_iter()
                .all(|i| cells[i].eq_ignore_ascii_case("元/M token"));
            continue;
        }
        if !standard {
            continue;
        }
        if !matches!(label.as_str(), "" | "^^") {
            let name = label.to_ascii_lowercase();
            model = valid_id(&name, "doubao-seed-").then(|| format!("volcengine:{name}"));
        }
        let Some(key) = &model else {
            continue;
        };
        // A standalone ^^ is a vertical merge marker between two actual prices.
        if label == "^^" && cells[1..].iter().all(String::is_empty) {
            continue;
        }
        if cells.len() != 8 {
            groups.insert(key.clone(), None);
            continue;
        }
        band(
            &mut groups,
            key.clone(),
            &cells[1],
            1000,
            [&cells[2], &cells[6], &cells[4], ""],
        );
    }
    finish(groups)
}

fn command_tiers(items: &[Value]) -> Option<Vec<RateTier>> {
    let mut rows: Vec<RateTier> = Vec::new();
    if items.is_empty() || items.len() > 10 {
        return None;
    }
    for item in items {
        let rates = item.get("rates")?.as_object()?;
        let read_price = |key: &str| match rates.get(key) {
            None | Some(Value::Null) => Some(String::new()),
            Some(Value::Number(n)) => Some(n.to_string()),
            Some(Value::String(v)) if currency_matches(v, true) => Some(v.clone()),
            _ => None,
        };
        let cap = match item.get("context") {
            None | Some(Value::Null) if items.len() == 1 => None,
            Some(Value::String(label)) if label.starts_with('≤') => {
                let end = token_bound(label.strip_prefix('≤')?, 1)?;
                if end == 0
                    || rows
                        .last()
                        .is_some_and(|r| r.max_prompt_tokens.is_none_or(|p| p >= end))
                {
                    return None;
                }
                Some(end)
            }
            Some(Value::String(label)) if label.starts_with('>') => {
                let start = token_bound(label.strip_prefix('>')?, 1)?;
                if rows.last()?.max_prompt_tokens? != start {
                    return None;
                }
                None
            }
            _ => return None,
        };
        rows.push(tier(
            &read_price("input")?,
            &read_price("output")?,
            &read_price("cacheRead")?,
            &read_price("cacheWrite")?,
            cap,
        )?);
    }
    Some(rows)
}

fn command_code(doc: &str) -> Prices {
    // Next.js embeds JSON as quoted strings. Decode data only; never execute
    // script fragments. Skip the separate plan/allowance and glyph objects.
    let mut out = Groups::new();
    for encoded in doc.split("self.__next_f.push([1,").skip(1).take(512) {
        let Some(Ok(chunk)) = serde_json::Deserializer::from_str(encoded)
            .into_iter::<String>()
            .next()
        else {
            continue;
        };
        if !chunk.contains("\"tiers\"") && !chunk.contains("\"pricing\"") {
            continue;
        }
        let mut remaining = chunk.as_str();
        while let Some(start) = remaining.find("{\"id\":") {
            let mut stream =
                serde_json::Deserializer::from_str(&remaining[start..]).into_iter::<Value>();
            let Some(Ok(model)) = stream.next() else {
                break;
            };
            remaining = &remaining[start + stream.byte_offset()..];
            let Some(id) = model
                .get("id")
                .and_then(Value::as_str)
                .filter(|s| valid_id(s, ""))
            else {
                continue;
            };
            let Some(items) = model
                .get("pricing")
                .and_then(Value::as_array)
                .or_else(|| model.get("tiers").and_then(Value::as_array))
            else {
                continue;
            };
            single(&mut out, format!("commandcode:{id}"), command_tiers(items));
        }
    }
    finish(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn kimi_reads_five_minute_writes_and_rejects_per_request_rates() {
        let page = r#"<table><tr><th>模型</th><th>输入</th><th>输出</th><th>缓存命中</th><th>缓存写入（5min）</th><th>1h</th></tr>
            <tr><td>kimi-k7</td><td>¥3 / MTok</td><td>¥18 / MTok</td><td>¥0.5 / MTok</td><td>¥4 / MTok</td><td>¥8 / MTok</td></tr></table>"#;
        let data = parse("kimi", page);
        let rate = &data["kimi-k7"][0];
        assert_eq!(
            (rate.input, rate.output, rate.cache_read, rate.cache_write),
            (3000, 18000, Some(500), Some(4000))
        );
        assert!(parse("kimi", &page.replace("MTok", "request")).is_empty());
    }

    #[test]
    fn deepseek_expands_spans_and_ignores_off_peak_rows() {
        let page = r#"<table><tr><th colspan="3">MODEL</th><th>deepseek-new</th></tr>
        <tr><td rowspan="4">PRICING</td><td rowspan="2">1M INPUT TOKENS (CACHE HIT)</td><td>OFF-PEAK</td><td>$0.01</td></tr>
        <tr><td>PEAK</td><td>$0.02</td></tr>
        <tr><td>1M INPUT TOKENS (CACHE MISS)</td><td>PEAK</td><td>$1</td></tr>
        <tr><td>1M OUTPUT TOKENS</td><td>PEAK</td><td>$3</td></tr></table>"#;
        assert_eq!(
            parse("deepseek", page)["deepseek-new"][0].cache_read,
            Some(20)
        );
        assert!(parse("deepseek", &page.replace("1M", "1K")).is_empty());
        assert!(parse(
            "deepseek",
            &page.replace("rowspan=\"4\"", "rowspan=\"9999\"")
        )
        .is_empty());
    }

    #[test]
    fn aliyun_preserves_scope_and_rejects_gaps_or_invalid_tiers() {
        let page = r#"<table><tr><th>Model ID</th><th>Service Deployment Scope</th><th>Mode</th><th>Input token range per request</th>
        <th>Input unit price (per million tokens)</th><th>Output unit price (per million tokens)</th><th>Free quota</th></tr>
        <tr><td rowspan='3'>qwen7-latest</td><td>International</td><td>x</td><td>0&lt;Token≤32K</td><td>$1</td><td>$2</td><td>-</td></tr>
        <tr><td>International</td><td>x</td><td>32K&lt;Token≤1M</td><td>$3</td><td>$4</td><td>-</td></tr>
        <tr><td>Global</td><td>x</td><td>No tiered pricing</td><td>$5</td><td>$6</td><td>-</td></tr></table>"#;
        let rates = &parse("aliyun", page)["aliyun:qwen7-latest"];
        assert_eq!(rates.len(), 2);
        assert_eq!(rates[1].max_prompt_tokens, Some(1_000_000));
        assert!(parse("aliyun", &page.replace("32K&lt;", "33K&lt;")).is_empty());
        assert!(parse("aliyun", &page.replace("$3", "N/A")).is_empty());
        assert_eq!(token_bound("1,024,000", 1), Some(1_024_000));
        assert_eq!(token_bound("10,24", 1), None);
    }

    #[test]
    fn ark_honors_column_units_and_skips_merge_markers() {
        for upper in ["32", "32K", "0.032M"] {
            let page = format!(
                "## 在线推理（常规）\n| |K token|元/M token|x|元/M token|x|元/M token|x|\n\
                |Doubao-Seed-new|输入长度 [0, {upper}]|1|x|0.5|x|2|x|\n|^^| | | | | | | |\n\
                | |输入长度 (32, 128]|2|x|1|x|3|x|\n## 其他\n"
            );
            let data = parse("volcengine", &page);
            let nested = page
                .replace("## ", "### ")
                .replace("### 其他", "### 批量推理");
            let with_batch = format!("{nested}|Doubao-Seed-new|-|8|x|4|x|8|x|");
            assert_eq!(parse("volcengine", &with_batch), data);
            let rates = &data["volcengine:doubao-seed-new"];
            assert_eq!(rates.len(), 2);
            assert_eq!(rates[0].max_prompt_tokens, Some(32_000));
            assert_eq!(rates[1].max_prompt_tokens, Some(128_000));
            assert!(parse("volcengine", &page.replace("元/M token", "元/K token")).is_empty());
        }
    }

    #[test]
    fn tencent_filters_time_based_rates_and_foreign_models() {
        let page = r#"<table><tr><th>模型名称</th><th>model（调用参数）</th><th>条件</th><th>峰谷</th>
         <th>输入（元/百万 tokens）</th><th>输出（元/百万 tokens）</th><th>缓存命中（元/百万 tokens）</th><th>写入 5min（元/百万 tokens）</th><th>1h</th></tr>
         <tr><td>HY</td><td>hy9</td><td>-</td><td>-</td><td>0.5</td><td>1.8</td><td>0.02</td><td>-</td><td>-</td></tr></table>"#;
        assert_eq!(
            parse("tencent", page)["tencent:hy9"][0].cache_read,
            Some(20)
        );
        assert!(parse("tencent", &page.replace("hy9", "other")).is_empty());
        assert!(parse("tencent", &page.replace("0.5", "$0.5")).is_empty());
        let repeated = page.repeat(2);
        assert_eq!(parse("tencent", &repeated).len(), 1);
        let placeholders = page.replace(
            "</table>",
            r#"<tr><td data-slate-node="element" rowspan="0"></td><td>other</td></tr></table>"#,
        );
        assert_eq!(parse("tencent", &placeholders).len(), 1);
        assert!(parse(
            "tencent",
            &page.replace("<td>-</td><td>0.5", "<td>高峰</td><td>0.5")
        )
        .is_empty());
    }

    #[test]
    fn command_code_requires_aligned_ranges_and_channel_prefix() {
        let chunk = r#"12:[{"id":"gpt-new","name":"New","tiers":[{"context":"≤ 272K","rates":{"input":1,"output":2,"cacheRead":0.1}},{"context":"> 272K","rates":{"input":2,"output":3}}]}]"#;
        let page = format!(
            "self.__next_f.push([1,{}])",
            serde_json::to_string(chunk).unwrap()
        );
        let rates = &parse("commandcode", &page)["commandcode:gpt-new"];
        assert_eq!(rates[0].max_prompt_tokens, Some(272000));
        assert_eq!(rates[1].max_prompt_tokens, None);
        assert!(parse("commandcode", &page.replace("> 272K", "> 128K")).is_empty());
        assert!(parse("commandcode", &page.replace("gpt-new", "openai:gpt-new")).is_empty());
    }
}
