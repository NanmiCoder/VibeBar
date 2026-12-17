//! Offline readers for the public Markdown tariff tables. Only standard
//! text-token prices enter the catalog. Never match by column position alone.
use super::{clean, tier, RateTier};
use chrono::{NaiveDate, Utc};
use regex::Regex;
use std::collections::BTreeMap;
use std::sync::LazyLock;

type Prices = BTreeMap<String, Vec<RateTier>>;
type Bands = Vec<(u64, RateTier)>;

pub(super) fn parse(source: &str, doc: &str) -> Prices {
    let doc = doc.replace("\r\n", "\n");
    let (start, end) = match source {
        "openai" => ("### Standard pricing data", "\n#"),
        "anthropic" => ("## Model pricing", "\n## "),
        "grok" => ("### Text API Pricing", "\n#"),
        "minimax" => ("## LLM", "\n## "),
        "zhipu" => ("## Models", "### Built-in Tools"),
        "google" => return google(&doc, Utc::now().date_naive()),
        _ => return Prices::new(),
    };
    let Some((before, text)) = doc.split_once(start) else {
        return Prices::new();
    };
    // A later Batch, Fast or tools section can use a different unit. Bind
    // the price unit to its table instead of searching the whole document.
    let mut million = before
        .lines()
        .rev()
        .map(str::trim)
        .find(|s| s.starts_with("Prices per "))
        .is_some_and(|s| s.starts_with("Prices per 1M tokens"));
    let text = text.split(end).next().unwrap_or("");
    let mut prices: BTreeMap<String, Bands> = BTreeMap::new();
    let mut header = Vec::new();
    let openai_limit = if source == "openai" {
        short_limit(&doc)
    } else {
        None
    };
    for line in text.lines() {
        let line = line.trim();
        if line.starts_with("Prices per ") {
            million = line.starts_with("Prices per 1M tokens");
        }
        if !line.starts_with('|') || !line.ends_with('|') || line.len() > 8192 {
            header.clear();
            continue;
        }
        let cells: Vec<_> = line
            .trim_matches('|')
            .split('|')
            .map(|cell| clean(&cell.replace("(<", "(less ")))
            .collect();
        let Some(first) = cells.first() else { continue };
        if first.eq_ignore_ascii_case("model") {
            if matches!(source, "openai" | "zhipu") && !million {
                header.clear();
                continue;
            }
            header = cells
                .iter()
                .map(|cell| {
                    let h = cell.to_ascii_lowercase().replace([' ', '$', '*'], "");
                    if matches!(source, "grok" | "minimax") {
                        h.strip_suffix("/1mtokens")
                            .or_else(|| h.strip_suffix("/mtokens"))
                            .unwrap_or("")
                            .to_owned()
                    } else {
                        h
                    }
                })
                .collect();
            continue;
        }
        if header.len() != cells.len() || first.starts_with(['-', ':']) || non_usd(line) {
            continue;
        }
        let Some((id, bands)) = parse_row(source, &header, &cells, openai_limit) else {
            continue;
        };
        prices.entry(id).or_default().extend(bands);
    }
    // A missing or malformed companion row must not extend the other rate to
    // all prompts. Bounds here are exclusive lower and inclusive upper limits.
    prices
        .into_iter()
        .filter_map(|(id, mut bands)| {
            bands.sort_by_key(|(lower, _)| *lower);
            let mut lower = Some(0);
            for (start, row) in &bands {
                if lower != Some(*start) || row.max_prompt_tokens.is_some_and(|end| end <= *start) {
                    return None;
                }
                lower = row.max_prompt_tokens;
            }
            lower
                .is_none()
                .then(|| (id, bands.into_iter().map(|(_, row)| row).collect()))
        })
        .collect()
}

fn non_usd(value: &str) -> bool {
    value.contains(['¥', '￥', '元']) || value.to_ascii_lowercase().contains("cny")
}

fn token_count(digits: &str, scale: &str) -> Option<u64> {
    if let Some((first, rest)) = digits.split_once(',') {
        if !(1..=3).contains(&first.len()) || rest.split(',').any(|g| g.len() != 3) {
            return None;
        }
    }
    let n = digits.replace(',', "").parse::<u64>().ok()?;
    n.checked_mul(match scale.to_ascii_lowercase().as_str() {
        "k" => 1_000,
        "m" => 1_000_000,
        "" => 1,
        _ => return None,
    })
    .filter(|n| *n > 0)
}

fn short_limit(doc: &str) -> Option<u64> {
    static LIMIT: LazyLock<Regex> = LazyLock::new(|| {
        Regex::new(
            r"(?i)(?:short context:\s*(≤|<=|<)|use\s+(?:\*\*short\*\*|short)\s+for\s+up to)\s*([\d,]+)([km]?)\s+input tokens\b",
        )
        .unwrap()
    });
    let cap = LIMIT.captures(doc)?;
    token_count(&cap[2], &cap[3])?
        .checked_sub(u64::from(cap.get(1).is_some_and(|op| op.as_str() == "<")))
}

fn parse_row(
    source: &str,
    header: &[String],
    cells: &[String],
    limit: Option<u64>,
) -> Option<(String, Bands)> {
    static CLAUDE: LazyLock<Regex> = LazyLock::new(|| {
        Regex::new(r"^claude ([a-z0-9-]+) (\d+(?:\.\d+)*)(?: \((.+)\))?$").unwrap()
    });
    static PROMPTS: LazyLock<Regex> =
        LazyLock::new(|| Regex::new(r"^for prompts (up to|over) ([\d,]+)([km]?) tokens$").unwrap());
    static GROK: LazyLock<Regex> =
        LazyLock::new(|| Regex::new(r"^(less|≥|>=)\s*([\d,]+)([km]?) prompt tokens$").unwrap());
    static MODEL: LazyLock<Regex> =
        LazyLock::new(|| Regex::new(r"^(?:gpt-|o\d|grok-|minimax-m|glm-)[a-z0-9._-]*$").unwrap());

    let get = |name: &str| {
        let mut matches = header.iter().enumerate().filter(|(_, h)| *h == name);
        let (i, _) = matches.next()?;
        matches.next().is_none().then(|| cells[i].as_str())
    };
    let name = cells[0].to_ascii_lowercase();
    let (model, note) = name
        .strip_suffix(')')
        .and_then(|x| x.split_once(" ("))
        .map_or((name.as_str(), None), |(m, n)| (m, Some(n)));
    if [
        "image",
        "realtime",
        "audio",
        "video",
        "live",
        "tts",
        "whisper",
        "transcribe",
    ]
    .iter()
    .any(|word| model.split('-').any(|part| part == *word))
    {
        return None;
    }
    let mut id = model.to_owned();
    let mut lower = 0;
    let mut upper = None;
    if source != "anthropic" && !MODEL.is_match(model) {
        return None;
    }
    let rate = match source {
        "openai" if model.starts_with("gpt-") || model.starts_with('o') => {
            if get("shortcontextinput").is_some() {
                let cap = if let Some(note) = note {
                    let n = note
                        .strip_prefix("less ")?
                        .strip_suffix("k context length")?;
                    token_count(n, "k")?.checked_sub(1)?
                } else {
                    limit?
                };
                let short = tier(
                    get("shortcontextinput")?,
                    get("shortcontextoutput")?,
                    get("shortcontextcachedinput")?,
                    get("shortcontext30mwrite").unwrap_or(""),
                    Some(cap),
                )?;
                let long = tier(
                    get("longcontextinput")?,
                    get("longcontextoutput")?,
                    get("longcontextcachedinput")?,
                    get("longcontext30mwrite").unwrap_or(""),
                    None,
                )?;
                return Some((id, vec![(0, short), (cap, long)]));
            }
            if note.is_some() || header.len() != 4 {
                return None;
            }
            tier(get("input")?, get("output")?, get("cachedinput")?, "", None)?
        }
        "anthropic" => {
            if cells.iter().skip(1).any(|cell| !cell.ends_with("/ MTok")) {
                return None;
            }
            let caps = CLAUDE.captures(&name)?;
            id = format!("claude-{}-{}", &caps[1], caps[2].replace('.', "-"));
            if let Some(note) = caps.get(3).map(|v| v.as_str()) {
                if !note.starts_with("retired") && note != "limited availability" {
                    let parts = PROMPTS.captures(note)?;
                    let n = token_count(&parts[2], &parts[3])?;
                    if &parts[1] == "up to" {
                        upper = Some(n);
                    } else {
                        lower = n;
                    }
                }
            }
            tier(
                get("baseinputtokens")?,
                get("outputtokens")?,
                get("cachehitsandrefreshes")?,
                get("5mcachewrites")?,
                upper,
            )?
        }
        "grok" if model.starts_with("grok-") => {
            if let Some(note) = note {
                let parts = GROK.captures(note)?;
                let n = token_count(&parts[2], &parts[3])?.checked_sub(1)?;
                if &parts[1] == "less" {
                    upper = Some(n);
                } else {
                    lower = n;
                }
            }
            tier(
                get("input")?,
                get("output")?,
                get("cachedinput")?,
                "",
                upper,
            )?
        }
        "minimax" if model.starts_with("minimax-m") && note.is_none() => tier(
            get("input")?,
            get("output")?,
            get("promptcachingread")?,
            "",
            None,
        )?,
        "zhipu" if model.starts_with("glm-") && note.is_none() => {
            tier(get("input")?, get("output")?, get("cachedinput")?, "", None)?
        }
        _ => return None,
    };
    Some((id, vec![(lower, rate)]))
}

fn google(doc: &str, day: NaiveDate) -> Prices {
    static LINK: LazyLock<Regex> =
        LazyLock::new(|| Regex::new(r"models/(gemini-[a-zA-Z0-9._-]+)\)").unwrap());
    let mut prices = Prices::new();
    for section in doc.split("## ") {
        let (desc, tab, html) =
            if let Some((desc, body)) = section.split_once(r#"{% tab title="Standard" %}"#) {
                let Some((tab, _)) = body.split_once("{% /tab %}") else {
                    continue;
                };
                (desc, tab, false)
            } else if let Some((desc, body)) = section.split_once("\nStandard\n") {
                let Some((tab, _)) = body
                    .trim_start()
                    .strip_prefix("<table>")
                    .and_then(|s| s.split_once("</table>"))
                else {
                    continue;
                };
                (desc, tab, true)
            } else {
                continue;
            };
        let Some(model) = LINK.captures(desc) else {
            continue;
        };
        let id = model[1].to_ascii_lowercase();
        if [
            "image",
            "live",
            "tts",
            "audio",
            "video",
            "transcribe",
            "embedding",
        ]
        .iter()
        .any(|word| id.contains(word))
            || !tab.contains("per 1M tokens in USD")
        {
            continue;
        }
        let table = if html {
            let Some(table) = google_paid_cells(tab) else {
                continue;
            };
            Some(table)
        } else {
            None
        };
        let field = |name: &str| {
            if let Some(table) = &table {
                return google_rate(table.get(name.strip_prefix("* ")?)?, day);
            }
            let value = tab
                .split("---")
                .find(|row| row.trim_start().starts_with(name))?;
            let paid = value.rsplit_once("* ")?.1;
            google_rate(paid, day)
        };
        let (Some(input), Some(output)) = (field("* Input price"), field("* Output price")) else {
            continue;
        };
        let read = field("* Context caching price").unwrap_or_default();
        let write = if tab.contains("Implicit caching only") {
            &input
        } else {
            ""
        };
        if let Some(price) = tier(&input, &output, &read, write, None) {
            prices.insert(id, vec![price]);
        }
    }
    prices
}

// The newer Markdown uses an HTML table. Keep line breaks in paid cells
// so the hourly storage rate and dated promotions remain separate.
fn google_paid_cells(tab: &str) -> Option<BTreeMap<&'static str, &str>> {
    static CELL: LazyLock<Regex> =
        LazyLock::new(|| Regex::new(r"(?s)<t[hd]>(.*?)</t[hd]>").unwrap());
    let mut rows = tab.split("<tr>").skip(1).map(|row| {
        CELL.captures_iter(row)
            .take(4)
            .map(|c| c.get(1).unwrap().as_str().trim())
            .collect::<Vec<_>>()
    });
    if rows.next()? != ["Feature", "Free Tier", "Paid Tier, per 1M tokens in USD"] {
        return None;
    }
    let mut paid = BTreeMap::new();
    for cells in rows {
        let [label, _, value] = cells.as_slice() else {
            continue;
        };
        let key = match *label {
            "Input price" => "Input price",
            "Output price" | "Output price (including thinking tokens)" => "Output price",
            "Context caching price" => "Context caching price",
            _ => continue,
        };
        if paid.insert(key, *value).is_some() {
            return None;
        }
    }
    Some(paid)
}

// Only the text-token line is eligible. A separate explicitly named storage
// rate is per hour and never part of the cache read charge.
fn google_rate(raw: &str, day: NaiveDate) -> Option<String> {
    if non_usd(raw) {
        return None;
    }
    static WINDOW: LazyLock<Regex> = LazyLock::new(|| {
        Regex::new(concat!(
            r"^(\$[0-9.]+) through (\w+ \d{1,2}, \d{4})\.\s+",
            r"(\$[0-9.]+) starting (\w+ \d{1,2}, \d{4})\.$",
        ))
        .unwrap()
    });
    let price = raw
        .lines()
        .map(str::trim)
        .filter(|s| {
            !s.is_empty()
                && !s.starts_with("Implicit caching only")
                && !s.contains("/ 1,000,000 tokens per hour (storage price)")
        })
        .collect::<Vec<_>>()
        .join(" ");
    if price.contains("through ") {
        let dates = WINDOW.captures(&price)?;
        let last = NaiveDate::parse_from_str(&dates[2], "%B %e, %Y").ok()?;
        let first = NaiveDate::parse_from_str(&dates[4], "%B %e, %Y").ok()?;
        if last.succ_opt()? != first {
            return None;
        }
        return Some(dates[if day < first { 1 } else { 3 }].to_owned());
    }
    // Parent's exact decimal parser rejects any remaining unit or qualifier.
    Some(
        price
            .trim_end_matches(" (text / image / video / audio)")
            .to_owned(),
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn standard_tables_match_by_header_and_accept_new_models() {
        let doc = r#"Prices per 1M tokens.
### Standard pricing data
| Model | Short context input | Short context output | Short context cached input | Short context 30m write | Short context 12h write | Long context input | Long context output | Long context cached input | Long context 30m write | Long context 12h write |
| gpt-6.3-astra | $8 | $40 | $0.4 | $10 | $20 | $16 | $60 | $0.8 | $20 | $40 |
| gpt-example-new (<272K context length) | $5 | $30 | $0.5 | - | - | $10 | $45 | $1 | - | - |
| gpt-broken | $8 | $40 | $0.4 | $10 | $20 | $16 | invalid | $0.8 | $20 | $40 |
| Model | Output | Cached input | Input |
| gpt-new-mini | $4 | $0.2 | $1 |
| gpt-image-example | $1 | $0.2 | $4 |
### Fast pricing data
| Model | Output | Cached input | Input |
| gpt-new-mini | $40 | $2 | $10 |
Short context: ≤272K input tokens. Long context: >272K input tokens."#;
        let prices = parse("openai", doc);
        let updated = format!(
            "Use **Short** for up to 272,000 input tokens.\n{}",
            doc.split_once("Short context:").unwrap().0
        );
        assert_eq!(parse("openai", &updated), prices);
        assert!(
            !parse("openai", &updated.replace("272,000", "27,20")).contains_key("gpt-6.3-astra")
        );
        let astra = &prices["gpt-6.3-astra"];
        assert_eq!(astra[0].max_prompt_tokens, Some(272_000));
        assert_eq!(astra[0].cache_read, Some(400));
        assert_eq!(astra[1].output, 60_000);
        assert_eq!(astra[1].cache_write, Some(20_000));
        assert_eq!(
            prices["gpt-example-new"][0].max_prompt_tokens,
            Some(271_999)
        );
        assert_eq!(prices["gpt-new-mini"][0].input, 1_000);
        assert_eq!(prices.len(), 3);
        assert!(parse("openai", &doc.replace("1M tokens", "1K tokens")).is_empty());
    }

    #[test]
    fn anthropic_only_accepts_complete_prompt_tiers() {
        let doc = r#"## Model pricing
| Model | Base input tokens | 5m cache writes | 1h cache writes | Cache hits and refreshes | Output tokens |
| Claude New 12.1 | $1 / MTok | $2 / MTok | $3 / MTok | $0.1 / MTok<sup>1</sup> | $5 / MTok |
| Claude Haiku 5.5 (for prompts up to 100,000 tokens) | $0.1 / MTok | $0.125 / MTok | $0.2 / MTok | $0.01 / MTok | $0.5 / MTok |
| Claude Haiku 5.5 (for prompts over 100,000 tokens) | $0.5 / MTok | $0.625 / MTok | $1 / MTok | $0.05 / MTok | $2.5 / MTok |
"#;
        let prices = parse("anthropic", doc);
        assert_eq!(prices["claude-new-12-1"][0].cache_read, Some(100));
        let rate = &prices["claude-haiku-5-5"];
        assert_eq!(rate[0].max_prompt_tokens, Some(100_000));
        assert_eq!(rate[0].cache_write, Some(125));
        assert_eq!(rate[1].output, 2500);
        let incomplete = doc.replace("over 100,000", "over 200,000");
        assert!(!parse("anthropic", &incomplete).contains_key("claude-haiku-5-5"));
    }

    #[test]
    fn google_keeps_standard_text_units_and_promotion_dates() {
        let doc = r#"## Example
[model](/docs/models/gemini-5-test)
{% tab title="Standard" %}
  * Paid Tier, per 1M tokens in USD
  ---
  * Input price
  * Free
  * $2.50 through December 31, 2026.
  $5.00 starting January 1, 2027.
  ---
  * Output price (including thinking tokens)
  * Free
  * $6
  ---
  * Context caching price
  * Not available
  * $0.25
  Implicit caching only (explicit caching is not supported).
  ---
{% /tab %}"#;
        let day = NaiveDate::from_ymd_opt(2026, 12, 31).unwrap();
        let prices = google(doc, day);
        assert_eq!(prices["gemini-5-test"][0].input, 2500);
        assert_eq!(prices["gemini-5-test"][0].cache_read, Some(250));
        assert_eq!(prices["gemini-5-test"][0].cache_write, Some(2500));
        assert_eq!(
            google(doc, day.succ_opt().unwrap())["gemini-5-test"][0].input,
            5000
        );
        for invalid in [
            "6 CNY",
            "$0.039 per image",
            "$1 / 1,000 tokens",
            "$1 (audio) $2 (text)",
        ] {
            assert!(google(&doc.replace("$6", invalid), day).is_empty());
        }
        assert!(google(&doc.replace("gemini-5-test", "gemini-5-image"), day).is_empty());
    }

    #[test]
    fn google_html_uses_only_the_standard_paid_column() {
        let doc = r#"## Example
[model](/docs/models/gemini-5-text)
Standard

<table>
<tr><th>Feature</th><th>Free Tier</th><th>Paid Tier, per 1M tokens in USD</th></tr>
<tr><th>Input price</th><th>Free</th><th>$3.00</th></tr>
<tr><td>Output price (including thinking tokens)</td><td>Free</td><td>$15</td></tr>
<tr><td>Context caching price</td><td>-</td><td>$0.15
Implicit caching only (explicit caching is not supported).</td></tr>
</table>
Batch
<table><tr><th>Input price</th><th>Free</th><th>$1</th></tr></table>"#;
        let day = NaiveDate::from_ymd_opt(2026, 12, 17).unwrap();
        let prices = google(doc, day);
        let row = &prices["gemini-5-text"][0];
        assert_eq!(
            (row.input, row.output, row.cache_read, row.cache_write),
            (3000, 15000, Some(150), Some(3000))
        );
        assert!(google(&doc.replace("1M tokens", "1K tokens"), day).is_empty());
        assert!(google(&doc.replace("Standard", "Batch"), day).is_empty());
        assert!(google(&doc.replace("Free Tier", "Paid Tier"), day).is_empty());
    }

    #[test]
    fn grok_less_than_is_not_inclusive() {
        let doc = r#"### Text API Pricing
| Model | Context | Input / 1M tokens | Cached input / 1M tokens | Output / 1M tokens |
| grok-future (< 200k prompt tokens) | 500k | $1 | $0.2 | $3 |
| grok-future (≥ 200k prompt tokens) | 500k | $2 | $0.4 | $6 |
"#;
        let prices = parse("grok", doc);
        assert_eq!(prices["grok-future"][0].max_prompt_tokens, Some(199_999));
        assert_eq!(prices["grok-future"][1].input, 2000);
        assert!(parse("grok", &doc.replace("$3", "invalid")).is_empty());
        assert!(parse("grok", &doc.replace(" / 1M tokens", "")).is_empty());
    }

    #[test]
    fn minimax_and_zhipu_text_models_exclude_tools() {
        let mm = r#"## LLM
| **Model** | **Input** \$ / M tokens | **Output** \$ / M tokens | **Prompt caching Read** \$ / M tokens |
| **MiniMax-M5.1-New** | \$0.8 | \$3.1 | \$0.05 |
## Video
| **MiniMax-M5** | \$50 | \$75 | \$5 |
"#;
        let prices = parse("minimax", mm);
        assert_eq!(prices["minimax-m5.1-new"][0].output, 3100);
        assert_eq!(prices.len(), 1);
        let zai = r#"## Models
Prices per 1M tokens.
| Model | Input | Cached Input | Cached Input Storage | Output |
| GLM-6.0-Flash | \$1 | \$0.25 | Free | \$6 |
### Built-in Tools
| GLM-6.0-Tools | \$4 | \$5 | Free | \$7 |
"#;
        let prices = parse("zhipu", zai);
        assert_eq!(prices["glm-6.0-flash"][0].cache_read, Some(250));
        assert_eq!(prices.len(), 1);
    }
}
