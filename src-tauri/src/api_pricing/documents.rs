//! Parsing helpers for public price documents. Rates are integer nanodollars
//! (or nano-yuan) per token. Reject partial matches and unsupported units.
use super::RateTier;
use regex::Regex;
use std::sync::LazyLock;

#[path = "markdown.rs"]
mod markdown;
#[path = "tables.rs"]
mod tables;

fn clean(text: &str) -> String {
    static TAGS: LazyLock<Regex> =
        LazyLock::new(|| Regex::new(r"(?is)<sup\b[^>]*>.*?</sup>|</?[a-z][^>]*>").unwrap());
    static LINK: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"\[([^\]]+)\]\([^)]+\)").unwrap());
    let plain = TAGS.replace_all(text, " ");
    let plain = LINK
        .replace_all(&plain, "$1")
        .replace("&nbsp;", " ")
        .replace("&#160;", " ")
        .replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&le;", "≤")
        .replace("&ge;", "≥")
        .replace("&#36;", "$")
        .replace("&amp;", "&")
        .replace("\\$", "$")
        .replace("\\-", "-");
    plain
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
        .trim_matches(|c| matches!(c, '*' | '\x60' | ' '))
        .to_owned()
}

fn rate(raw: &str) -> Option<Option<u64>> {
    let raw = clean(raw);
    match raw.as_str() {
        "-" | "–" | "—" | "" | "N/A" | "Not available" => return Some(None),
        "Free" | "free" | "Free of charge" => return Some(Some(0)),
        _ => {}
    }
    static MONEY: LazyLock<Regex> = LazyLock::new(|| {
        Regex::new(
        r"(?i)^[¥￥$]?\s*([0-9]+|[0-9]{1,3}(?:,[0-9]{3})+)(?:\.([0-9]+))?\s*(?:USD|CNY|元)?\s*(?:/\s*(?:MTok|M(?:illion)? tokens))?$"
    ).unwrap()
    });
    let caps = MONEY.captures(&raw)?;
    let major = caps[1].replace(',', "").parse::<u64>().ok()?;
    let frac = caps
        .get(2)
        .map(|m| m.as_str())
        .unwrap_or("")
        .trim_end_matches('0');
    if frac.len() > 3 {
        return None;
    }
    let nanos = major
        .checked_mul(1000)?
        .checked_add(format!("{frac:0<3}").parse::<u64>().ok()?)?;
    (nanos <= 10_000_000).then_some(Some(nanos))
}

fn tier(input: &str, output: &str, read: &str, write: &str, cap: Option<u64>) -> Option<RateTier> {
    Some(RateTier {
        input: rate(input)??,
        output: rate(output)??,
        cache_read: rate(read)?,
        cache_write: rate(write)?,
        max_prompt_tokens: cap,
    })
}

// The endpoint list is app-owned. IPC selections are IDs, never URLs.
#[derive(Clone, Copy, Debug)]
pub(crate) struct Source {
    pub id: &'static str,
    pub name: &'static str,
    pub url: &'static str,
}

pub(crate) const SOURCES: &[Source] = &[
    Source {
        id: "openai",
        name: "OpenAI",
        url: "https://developers.openai.com/api/docs/pricing.md",
    },
    Source {
        id: "anthropic",
        name: "Anthropic",
        url: "https://platform.claude.com/docs/en/about-claude/pricing.md",
    },
    Source {
        id: "google",
        name: "Google Gemini API",
        url: "https://aistudio.google.com/docs/pricing",
    },
    Source {
        id: "grok",
        name: "Grok API",
        url: "https://docs.grok.com/developers/pricing.md",
    },
    Source {
        id: "kimi",
        name: "Kimi API",
        url: "https://www.kimi.com/resources/kimi-k3-1-pro-pricing",
    },
    Source {
        id: "minimax",
        name: "MiniMax API",
        url: "https://platform.minimax.io/docs/pricing/overview.md",
    },
    Source {
        id: "aliyun",
        name: "Alibaba Cloud Model Studio",
        url: "https://www.alibabacloud.com/help/en/model-studio/model-pricing",
    },
    Source {
        id: "volcengine",
        name: "Volcano Engine Ark",
        url: "https://console.volcengine.com/ark/region%3Acn-beijing/docs/model-pricing",
    },
    Source {
        id: "tencent",
        name: "Tencent Cloud TokenHub",
        url: "https://cloud.tencent.com/document/product/1823/130055",
    },
    Source {
        id: "deepseek",
        name: "DeepSeek API",
        url: "https://api-docs.deepseek.com/quick_start/pricing/",
    },
    Source {
        id: "zhipu",
        name: "Z.AI API",
        url: "https://docs.z.ai/guides/overview/pricing.md",
    },
    Source {
        id: "commandcode",
        name: "Command Code",
        url: "https://commandcode.ai/docs/resources/pricing-limits",
    },
    Source {
        id: "qoder",
        name: "Qoder",
        url: "https://docs.qoder.com/cli/model",
    },
    Source {
        id: "codebuddy",
        name: "CodeBuddy",
        url: "https://www.codebuddy.ai/docs/cli/costs",
    },
    Source {
        id: "trae",
        name: "TRAE",
        url: "https://www.trae.ai/pricing",
    },
];

pub(crate) fn select(id: Option<&str>) -> Result<Vec<Source>, String> {
    match id {
        None => Ok(SOURCES.to_vec()),
        Some(id) => SOURCES
            .iter()
            .find(|s| s.id == id)
            .copied()
            .map(|s| vec![s])
            .ok_or_else(|| "Unknown price source".into()),
    }
}

pub(crate) struct Observation {
    pub source: Source,
    pub result: Result<std::collections::BTreeMap<String, Vec<RateTier>>, &'static str>,
}

impl Source {
    pub(crate) fn parse(self, doc: &str) -> Observation {
        let rows = match self.id {
            "qoder" | "codebuddy" | "trae" => {
                // These services quote credits or subscriptions rather than comparable token rates.
                return Observation {
                    source: self,
                    result: Err("unverified"),
                };
            }
            "openai" | "anthropic" | "google" | "grok" | "minimax" | "zhipu" => {
                markdown::parse(self.id, doc)
            }
            _ => tables::parse(self.id, doc),
        };
        Observation {
            source: self,
            result: if rows.is_empty() {
                Err("parse_failed")
            } else {
                Ok(rows)
            },
        }
    }

    pub(super) fn owns(self, id: &str) -> bool {
        let valid = id.len() <= 180
            && !id.is_empty()
            && id
                .bytes()
                .all(|c| c.is_ascii_alphanumeric() || b"._:-".contains(&c));
        if !valid || id == "gemini-2.5-flash-image" {
            return false;
        }
        match self.id {
            "aliyun" | "tencent" | "volcengine" | "commandcode" => {
                id.split_once(':').is_some_and(|(owner, model)| {
                    owner == self.id && !model.is_empty() && !model.contains(':')
                })
            }
            _ if id.contains(':') => false,
            "openai" => {
                id.starts_with("gpt-")
                    || id
                        .strip_prefix('o')
                        .is_some_and(|s| s.starts_with(|c: char| c.is_ascii_digit()))
            }
            "anthropic" => id.starts_with("claude-"),
            "google" => id.starts_with("gemini-"),
            "zhipu" => id.starts_with("glm-"),
            "minimax" | "deepseek" | "kimi" | "grok" => {
                id.strip_prefix(self.id).is_some_and(|s| s.starts_with('-'))
            }
            _ => false,
        }
    }
}

fn suspicious(old: &super::PriceVersion, new: &super::PriceVersion) -> bool {
    let changed = |old: Option<u64>, new: Option<u64>| {
        old.is_some_and(|a| new.is_none_or(|b| a.max(b) > 10 * a.min(b)))
    };
    old.currency != new.currency
        || old.tiers.len() != new.tiers.len()
        || old.tiers.iter().zip(&new.tiers).any(|(a, b)| {
            a.max_prompt_tokens != b.max_prompt_tokens
                || changed(Some(a.input), Some(b.input))
                || changed(Some(a.output), Some(b.output))
                || changed(a.cache_read, b.cache_read)
                || changed(a.cache_write, b.cache_write)
        })
}

#[derive(Clone, Default, serde::Serialize)]
pub(crate) struct Changes {
    pub added: Vec<String>,
    pub changed: usize,
    pub failed: usize,
    pub verified: usize,
    pub reference: usize,
}

impl super::PriceCatalog {
    pub(crate) fn apply_documents(
        &mut self,
        observations: Vec<Observation>,
        now: chrono::DateTime<chrono::Utc>,
    ) -> Changes {
        use super::{Currency, PriceSource, PriceVersion};
        let previous = self.price_revision();
        let day = now.date_naive();
        let mut delta = Changes::default();
        for Observation { source, result } in observations {
            let mut info = self
                .sources
                .iter()
                .find(|s| s.name == source.name)
                .cloned()
                .unwrap_or_else(|| PriceSource {
                    name: source.name.to_owned(),
                    models: 0,
                    status: String::new(),
                    last_success_at: None,
                });
            match result {
                Ok(rows) => {
                    let currency = if matches!(source.id, "kimi" | "volcengine" | "tencent") {
                        Currency::CNY
                    } else {
                        Currency::USD
                    };
                    let mut review = rows.len() < info.models;
                    let mut accepted = 0;
                    for (id, tiers) in rows {
                        if !source.owns(&id)
                            || tiers.is_empty()
                            || tiers.len() > 10
                            || tiers.windows(2).any(|w| {
                                w[0].max_prompt_tokens.unwrap_or(u64::MAX)
                                    >= w[1].max_prompt_tokens.unwrap_or(u64::MAX)
                            })
                        {
                            review = true;
                            continue;
                        }
                        let next = PriceVersion {
                            observed_from: day,
                            effective_from: None,
                            currency,
                            tiers,
                        };
                        let history = self.prices.entry(id.clone()).or_default();
                        if let Some(last) = history.last() {
                            if last.tiers == next.tiers && last.currency == currency {
                                accepted += 1;
                                continue;
                            }
                            if last.start() > day
                                || last.effective_from.is_some_and(|start| start >= day)
                                || (history.len() >= 400 && last.start() != day)
                                || suspicious(last, &next)
                            {
                                review = true;
                                continue;
                            }
                            if last.start() == day {
                                history.pop();
                            }
                            delta.changed += 1;
                        } else {
                            delta.added.push(id);
                        }
                        history.push(next);
                        accepted += 1;
                    }
                    if review || accepted == 0 {
                        info.status = "needs_review".into();
                        delta.failed += 1;
                    } else {
                        info.status = "ok".into();
                        info.last_success_at = Some(now);
                        info.models = accepted;
                        delta.verified += 1;
                    }
                }
                Err("unverified") => {
                    info.status = "unverified".into();
                    info.last_success_at = Some(now);
                    delta.reference += 1;
                }
                Err(reason) => {
                    info.status = reason.to_owned();
                    delta.failed += 1;
                }
            }
            if let Some(slot) = self.sources.iter_mut().find(|s| s.name == source.name) {
                *slot = info;
            } else {
                self.sources.push(info);
            }
        }
        if delta.verified > 0 || !delta.added.is_empty() || delta.changed > 0 {
            self.checked_at = Some(self.checked_at.map_or(now, |t| t.max(now)));
        }
        if !delta.added.is_empty() || delta.changed > 0 {
            self.revision = previous
                .saturating_add(1)
                .max(now.timestamp().max(1) as u64);
        }
        delta
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn scopes_are_static_single_sources_or_the_complete_list() {
        let selected = select(None).unwrap();
        let catalog = crate::api_pricing::current();
        assert_eq!(selected.len(), 15);
        assert_eq!(selected.len(), catalog.sources.len());
        for provider in selected {
            assert!(provider.url.starts_with("https://"));
            assert!(catalog.sources.iter().any(|row| row.name == provider.name));
            let one = select(Some(provider.id)).unwrap();
            assert_eq!(one.len(), 1);
            assert_eq!(one[0].url, provider.url);
        }
        for bad in ["", "OpenAI", "https://example.org/pricing", "all"] {
            assert!(select(Some(bad)).is_err());
        }
    }

    fn example(source: &str, id: &str, input: &str) -> Observation {
        Observation {
            source: select(Some(source)).unwrap()[0],
            result: Ok([(
                id.to_string(),
                vec![tier(input, "40", "0.4", "10", None).unwrap()],
            )]
            .into_iter()
            .collect()),
        }
    }

    #[test]
    fn single_provider_adds_and_reprices_without_corrupting_history() {
        use crate::api_pricing::PriceCatalog;
        let mut catalog = (*crate::api_pricing::current()).clone();
        let timestamp = catalog.checked_at.unwrap();
        let other = serde_json::to_value(&catalog.sources[1..]).unwrap();
        let previous = catalog.cache_version();
        catalog.sources[0].models = 0;
        let id = "gpt-new-model";
        let first = catalog.apply_documents(vec![example("openai", id, "8")], timestamp);
        assert_eq!(first.added, [id]);
        assert_eq!(first.verified, 1);
        assert_ne!(catalog.cache_version(), previous);
        let revision = catalog.revision;
        let unchanged = catalog.apply_documents(vec![example("openai", id, "8")], timestamp);
        assert_eq!(unchanged.changed, 0);
        assert_eq!(catalog.revision, revision);
        let change = catalog.apply_documents(vec![example("openai", id, "7")], timestamp);
        assert_eq!(change.changed, 1);
        assert!(catalog.revision > revision);
        assert_eq!(catalog.prices[id].len(), 1);
        catalog.apply_documents(
            vec![example("openai", id, "6")],
            timestamp + chrono::Duration::days(1),
        );
        let stored = PriceCatalog::parse(&serde_json::to_vec(&catalog).unwrap()).unwrap();
        assert_eq!(stored.prices[id].len(), 2);
        assert_eq!(stored.prices[id][0].tiers[0].input, 7000);
        assert_eq!(stored.prices[id][1].tiers[0].input, 6000);
        assert_eq!(serde_json::to_value(&stored.sources[1..]).unwrap(), other);
    }

    #[test]
    fn failed_documents_cannot_erase_rates_or_contaminate_another_provider() {
        let mut catalog = (*crate::api_pricing::current()).clone();
        let when = catalog.checked_at.unwrap();
        let previous = serde_json::to_value(&catalog.prices).unwrap();
        let changes = catalog.apply_documents(
            vec![
                example("openai", "claude-invented", "1"),
                example("commandcode", "aliyun:foreign", "2"),
                select(Some("anthropic")).unwrap()[0].parse("Missing pricing table"),
                select(Some("trae")).unwrap()[0].parse("Monthly subscription"),
            ],
            when,
        );
        assert_eq!(changes.failed, 3);
        assert_eq!(changes.reference, 1);
        assert_eq!(serde_json::to_value(&catalog.prices).unwrap(), previous);

        let id = "gpt-new-model";
        catalog.apply_documents(vec![example("openai", id, "4")], when);
        let revision = catalog.revision;
        let changes = catalog.apply_documents(vec![example("openai", id, "500")], when);
        assert_eq!(changes.failed, 1);
        assert_eq!(catalog.prices[id][0].tiers[0].input, 4000);
        assert_eq!(catalog.revision, revision);
        let active = catalog.apply_documents(
            vec![
                example("openai", "gpt-next", "9"),
                Observation {
                    source: select(Some("google")).unwrap()[0],
                    result: Err("stale"),
                },
            ],
            when,
        );
        assert_eq!(active.added, ["gpt-next"]);
        assert_eq!(catalog.prices[id][0].tiers[0].input, 4000);
        assert_eq!(
            catalog
                .sources
                .iter()
                .find(|s| s.name == "Google Gemini API")
                .unwrap()
                .status,
            "stale"
        );
    }

    #[test]
    fn only_exact_per_million_token_amounts_are_accepted() {
        assert_eq!(rate("0.01250"), None);
        assert_eq!(rate("¥13.00 / MTok"), Some(Some(13000)));
        assert_eq!(rate("$0.125"), Some(Some(125)));
        assert_eq!(rate("$9.5 / image"), None);
        assert_eq!(rate("$2/$4"), None);
        assert_eq!(rate("0"), Some(Some(0)));
        assert_eq!(rate("\\-"), Some(None));
        assert_eq!(rate("10000.111"), None);
    }
}
