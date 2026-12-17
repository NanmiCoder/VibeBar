#!/usr/bin/env python3
"""Collect public token tariffs. Run on the publisher, outside the desktop app."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from copy import deepcopy
from datetime import datetime, timezone
from decimal import Decimal, InvalidOperation
import gzip
from html import unescape
import json
from pathlib import Path
import re
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

MAX_DOCUMENT = 10 * 1024 * 1024

SOURCES = {
    "openai": ("OpenAI", "https://developers.openai.com/api/docs/pricing.md"),
    "anthropic": ("Anthropic", "https://platform.claude.com/docs/en/about-claude/pricing.md"),
    "google": ("Google Gemini API", "https://aistudio.google.com/docs/pricing"),
    "grok": ("Grok API", "https://docs.grok.com/developers/pricing.md"),
    "kimi": ("Kimi API", "https://www.kimi.com/resources/kimi-k3-1-pro-pricing"),
    "minimax": ("MiniMax API", "https://platform.minimax.io/docs/pricing/overview.md"),
    "aliyun": ("Alibaba Cloud Model Studio", "https://www.alibabacloud.com/help/en/model-studio/model-pricing"),
    "volcengine": ("Volcano Engine Ark", "https://console.volcengine.com/ark/region%3Acn-beijing/docs/model-pricing"),
    "tencent": ("Tencent Cloud TokenHub", "https://cloud.tencent.com/document/product/1823/130055"),
    "deepseek": ("DeepSeek API", "https://api-docs.deepseek.com/quick_start/pricing/"),
    "zhipu": ("Z.AI API", "https://docs.z.ai/guides/overview/pricing.md"),
    "commandcode": ("Command Code", "https://commandcode.ai/docs/resources/pricing-limits"),
    "qoder": ("Qoder", "https://docs.qoder.com/cli/model"),
    "codebuddy": ("CodeBuddy", "https://www.codebuddy.ai/docs/cli/costs"),
    "trae": ("TRAE", "https://www.trae.ai/pricing"),
}
REFERENCE_ONLY = {"qoder", "codebuddy", "trae"}
# This model mixes text and per-image billing. Local logs do not provide the
# breakdown needed to distinguish the two. Older feeds treated $/image as $/M.
EXCLUDED_MODELS = {"gemini-2.5-flash-image"}


def clean(value):
    value = re.sub(r"<br\s*/?>", " / ", value, flags=re.I)
    value = re.sub(r"<sup\b[^>]*>.*?</sup>", "", value, flags=re.I | re.S)
    value = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", value)
    return " ".join(unescape(re.sub(r"<[^>]*>", " ", value)).split()).strip("*` ")


def number(raw):
    value = clean(raw).replace("\\", "").replace(",", "").strip()
    if value in {"-", "–", "—", "N/A", "Not available", ""}:
        return None
    if value.lower() in {"free", "free of charge"}:
        return 0
    match = re.fullmatch(
        r"(?:[$¥￥]\s*)?(\d+(?:\.\d+)?)\s*(?:(?:USD|CNY|元)\s*)?(?:/\s*(?:MTok|M(?:illion)? tokens))?",
        value,
        re.I,
    )
    if not match:
        raise ValueError(f"Ambiguous token rate: {value[:100]}")
    nanos = Decimal(match[1]) * 1000
    if not 0 <= nanos <= 10_000_000 or nanos != nanos.to_integral_value():
        raise ValueError("Rate outside the supported range or precision")
    return int(nanos)


def tier(input_price, output_price, read=None, write=None, maximum=None):
    price = dict(input=number(input_price), output=number(output_price),
                 cache_read=number(read or ""), cache_write=number(write or ""),
                 max_prompt_tokens=maximum)
    if price["input"] is None or price["output"] is None:
        raise ValueError("Missing standard input or output rate")
    return price


def markdown_rows(doc):
    for line in doc.splitlines():
        first = line.lstrip(" >")
        if first.startswith("|"):
            yield [clean(col) for col in first.strip().strip("\\").strip("|").split("|")]


def html_tables(doc):
    """Expand rowspans in official HTML table rows. A colspan repeats the cell."""
    for table in re.findall(r"<table\b[^>]*>(.*?)</table>", doc, re.I | re.S):
        carry = {}
        rows = []
        for physical_row in re.findall(r"<tr\b[^>]*>(.*?)</tr>", table, re.I | re.S):
            row = {}
            col = 0
            for start, value in re.findall(r"<t[dh]\b([^>]*)>(.*?)</t[dh]>", physical_row, re.I | re.S):
                while col in carry:
                    col += 1
                colspan = re.search(r"\bcolspan=['\"]?(\d+)", start, re.I)
                rowspan = re.search(r"\browspan=['\"]?(\d+)", start, re.I)
                width = min(30, int(colspan[1])) if colspan else 1
                height = min(100, int(rowspan[1])) if rowspan else 1
                value = clean(value)
                for offset in range(width):
                    row[col + offset] = value
                    if height > 1:
                        carry[col + offset] = (height, value)
                col += width
            for position, (remaining, value) in list(carry.items()):
                row.setdefault(position, value)
                if remaining == 1:
                    del carry[position]
                else:
                    carry[position] = (remaining - 1, value)
            if row:
                rows.append([row.get(index, "") for index in range(max(row) + 1)])
        if rows:
            yield rows


def short_long(prices):
    """Only publish complete sets of tiers. Unknown tails remain uncovered."""
    output = {}
    for model, tiers in prices.items():
        if not tiers or len(tiers) > 10 or len({row["max_prompt_tokens"] for row in tiers}) != len(tiers):
            continue
        output[model] = sorted(tiers, key=lambda row: row["max_prompt_tokens"] or float("inf"))
    return output


def openai(doc):
    match = re.search(r"### Standard pricing data\n(.*?)(?=\n### |\Z)", doc, re.S)
    if not match:
        raise ValueError("OpenAI Standard table missing")
    result = {}
    for row in markdown_rows(match[1]):
        if len(row) != 11 or not re.fullmatch(r"gpt-[\w.-]+", row[0]):
            continue
        result[row[0]] = [
            tier(row[1], row[2], row[3], row[4], 272_000),
            tier(row[6], row[7], row[8], row[9]),
        ]
    return result


def anthropic(doc):
    block = doc.split("## Model pricing", 1)[1].split("\n## ", 1)[0]
    prices = {}
    for row in markdown_rows(block):
        if len(row) < 6:
            continue
        name = re.match(r"Claude (Opus|Sonnet|Haiku|Fable|Mythos) (\d(?:\.\d)?)\b", row[0])
        if not name:
            continue
        ident = f"claude-{name[1].lower()}-{name[2].replace('.', '-')}"
        # A split-context row stays unpriced until both rates can be read as tiers.
        if "for prompts" in " ".join(row).lower() or ident == "claude-haiku-5-5":
            continue
        try:
            prices[ident] = [tier(row[1], row[5], row[4], row[2])]
        except ValueError:
            continue
    return prices


def google(doc):
    result = {}
    for section in re.split(r"(?m)^## ", doc)[1:]:
        model = re.search(r'models/(gemini-[\w.-]+)', section)
        standard = re.search(r'{% tab title="Standard" %}(.*?){% /tab %}', section, re.S)
        if not model or not standard or re.search(r"(?:image|live|tts|audio|video)", model[1], re.I):
            continue
        rows = standard[1].split("\n  ---")
        parts = {}
        for name, label in (("input", "Input price"), ("output", "Output price"), ("read", "Context caching price")):
            field = next((row for row in rows if "* " + label in row), "")
            # Do not discard a unit by extracting only the number. In particular,
            # USD per generated image is not a per-million-token rate.
            if re.search(r"(?:/|\bper)\s*(?:an?\s+)?(?:images?|requests?|minutes?|seconds?|hours?|frames?|pages?|videos?|characters?|(?:1[,]?000|1k)\s+tokens?)\b", field, re.I):
                continue
            if re.search(r"starting |through |<=|≤|context (?:length|window)|audio|storage price", field, re.I):
                # Catch explanatory text about implicit caching without confusing a second rate.
                if len(re.findall(r"\$\d", field)) != 1 or re.search(r"starting |through |audio|storage price", field, re.I):
                    continue
            amounts = re.findall(r"\$\d+(?:\.\d+)?", field)
            if len(amounts) == 1:
                parts[name] = amounts[0]
        if "input" in parts and "output" in parts:
            ident = model[1]
            implicit = "Implicit caching only" in standard[1]
            result[ident] = [tier(parts["input"], parts["output"], parts.get("read"),
                                  parts["input"] if implicit else None)]
    return result


def grok(doc):
    block = doc.split("### Text API Pricing", 1)[1].split("\n### ", 1)[0]
    prices = {}
    for row in markdown_rows(block):
        if len(row) != 5 or not row[0].startswith("grok-"):
            continue
        model = row[0].split(" ", 1)[0]
        short = re.search(r"< (\d+)k prompt tokens", row[0])
        prices.setdefault(model, []).append(tier(row[2], row[4], row[3],
                                                 maximum=int(short[1]) * 1000 - 1 if short else None))
    return short_long(prices)


def kimi(doc):
    for table in html_tables(doc):
        if len(table[0]) >= 6 and all(re.match(r"kimi-k[\w.-]+$", row[0]) for row in table[1:]):
            prices = {row[0]: [tier(row[1], row[2], row[3], row[4])] for row in table[1:]}
            if prices:
                return prices
    return {}


def minimax(doc):
    block = doc.split("## LLM", 1)[1].split("\n## ", 1)[0]
    result = {}
    for row in markdown_rows(block):
        if len(row) == 4 and re.fullmatch(r"MiniMax-M[\d.]+(?:-Flash|-Highspeed)?", row[0], re.I):
            try:
                result.setdefault(row[0].lower(), [tier(row[1], row[2], row[3])])
            except ValueError:
                continue
    return result


def zhipu(doc):
    block = doc.split("## Models", 1)[1].split("### Built-in Tools", 1)[0]
    return {
        row[0].lower(): [tier(row[1], row[4], row[2])]
        for row in markdown_rows(block)
        if len(row) == 5 and re.fullmatch(r"GLM-[\w.-]+", row[0])
    }


def deepseek(doc):
    for rows in html_tables(doc):
        if not rows[0] or rows[0][0] != "MODEL":
            continue
        columns = [(i, model) for i, model in enumerate(rows[0]) if model.startswith("deepseek-")]
        rate_rows = {}
        for row in rows[1:]:
            # This catalog offers a consistent peak-rate reference. The request
            # logs do not always provide the billing timestamp for off-peak rates.
            if "OFF-PEAK" in row:
                continue
            for name, label in (("input", "CACHE MISS"), ("read", "CACHE HIT"), ("output", "OUTPUT TOKENS")):
                title = " ".join(row[:columns[0][0]]).upper() if columns else ""
                if label in title and "1M" in title:
                    rate_rows[name] = row
        if set(rate_rows) == {"input", "read", "output"}:
            return {
                re.sub(r"\s*\(\d+\)$", "", model): [tier(rate_rows["input"][i], rate_rows["output"][i], rate_rows["read"][i])]
                for i, model in columns
            }
    return {}


CONTEXT_VALUE = r"((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?)\s*([kKmM]?)"


def context_upper(text, default_scale=1):
    if re.search(r"(?:^[-—–]$|no tiered pricing)", text, re.I):
        return None
    m = re.search(r"(?:≤|<=|,)\s*" + CONTEXT_VALUE + r"\s*(?:[)\]]|$)", text)
    if not m:
        raise ValueError("Unrecognized context bracket")
    cap = Decimal(m[1].replace(",", "")) * {"k": 1000, "m": 1_000_000, "": default_scale}[m[2].lower()]
    if not 0 < cap < 2**64 or cap != cap.to_integral_value():
        raise ValueError("Invalid context bound")
    return int(cap)


def append_context_row(grouped, model, bracket, default_scale, *rates):
    """Reject the entire model if a middle row is missing or ambiguous."""
    rows = grouped.setdefault(model, [])
    if rows is None:
        return
    try:
        cap = context_upper(bracket, default_scale)
        prev = rows[-1]["max_prompt_tokens"] if rows else 0
        if prev is None or (cap is not None and cap <= prev):
            raise ValueError("Non-increasing context range")
        lower = re.match(r"^\s*[\[(]?\s*" + CONTEXT_VALUE + r"\s*(?:<|≤|,|–|-)", bracket)
        if lower:
            base = lower[1].replace(",", "")
            start = context_upper("≤" + base + lower[2], default_scale) if Decimal(base) else 0
            if start not in (prev, prev + 1):
                raise ValueError("Non-contiguous context range")
        rows.append(tier(*rates, maximum=cap))
    except (ValueError, InvalidOperation):
        grouped[model] = None


def aliyun(doc):
    prices = {}
    for table in html_tables(doc):
        header = table[0]
        if len(header) < 6 or header[:2] != ["Model ID", "Service Deployment Scope"] or "Free quota" not in header[-1]:
            continue
        grouped = {}
        for row in table[1:]:
            if len(row) < 2 or row[1] != "International" or not re.match(r"qwen[\w.-]+", row[0]):
                continue
            if "Batch" in row[0] or "audio" in row[0].lower():
                continue
            name = row[0].split()[0]
            if len(row) < 7:
                grouped[name] = None
                continue
            append_context_row(grouped, name, row[3], 1, row[4], row[5])
        for model, tiers in short_long(grouped).items():
            prices.setdefault(model, tiers)
    return prices


def volcengine(doc):
    block = doc.split("## 在线推理（常规）", 1)[1].split("\n## ", 1)[0]
    prices = {}
    model = None
    for row in markdown_rows(block):
        if row[0] == "^^" and not any(row[1:]):
            # Volcengine inserts empty spanning lines before continuation tiers.
            continue
        if row[0] and row[0] != "^^":
            model = row[0].lower() if re.fullmatch(r"Doubao-Seed-[\w.-]+", row[0], re.I) else None
        if not model:
            continue
        if len(row) != 8:
            prices[model] = None
            continue
        # Bare numbers on Ark are in thousands. Explicit K/M suffixes take precedence.
        append_context_row(prices, model, row[1].replace("\\-", "-"), 1000, row[2], row[6], row[4])
    return short_long(prices)


def tencent(doc):
    for table in html_tables(doc):
        if len(table[0]) != 9 or not table[0][1].startswith("model（调用参数"):
            continue
        grouped = {}
        for row in table[1:]:
            if len(row) < 2 or not re.fullmatch(r"hy[\w.-]+", row[1]):
                continue
            if len(row) != 9 or row[3] not in {"-", "—", ""}:
                grouped[row[1]] = None
                continue
            append_context_row(grouped, row[1], row[2], 1, row[4], row[5], row[6], row[7])
        if grouped:
            return short_long(grouped)
    return {}


def commandcode(doc):
    output = {}
    decoder = json.JSONDecoder(parse_float=Decimal)
    for serialized in re.findall(r'self\.__next_f\.push\(\[1,("(?:\\.|[^"\\])*")\]\)', doc):
        chunk = json.loads(serialized)
        for match in re.finditer(r'\{"id":"([\w.:-]+)","name":', chunk):
            model = decoder.raw_decode(chunk, match.start())[0]
            prices = model.get("pricing")
            if not isinstance(prices, list):
                prices = model.get("tiers")
            if not isinstance(prices, list):
                continue
            if ":" in model["id"]:
                continue
            rows = []
            for item in prices:
                if not isinstance(item, dict) or not isinstance(item.get("rates"), dict):
                    break
                rates = item.get("rates", {})
                if "input" not in rates or "output" not in rates:
                    break
                cap = None
                if len(prices) > 1:
                    context = item.get("context")
                    if not isinstance(context, str):
                        break
                    limit = re.fullmatch(r"(≤|>)\s*(\d+)K", context)
                    if not limit:
                        break
                    bound = int(limit[2]) * 1000
                    if limit[1] == "≤":
                        cap = bound
                    elif not rows or rows[-1]["max_prompt_tokens"] != bound:
                        break
                try:
                    rows.append(tier(str(rates["input"]), str(rates["output"]),
                                     str(rates.get("cacheRead", "")), str(rates.get("cacheWrite", "")), cap))
                except ValueError:
                    break
            if len(rows) == len(prices) and rows:
                output["commandcode:" + model["id"]] = rows
    return short_long({key: value for key, value in output.items() if value})


PARSERS = {key: globals()[key] for key in SOURCES if key not in REFERENCE_ONLY}


def download(url):
    request = Request(url, headers={
        "Accept": "text/markdown,text/html;q=0.9",
        "User-Agent": "VibeBar public pricing catalog",
        "Accept-Encoding": "identity",
    })
    with urlopen(request, timeout=25) as response:
        if urlsplit(response.url).scheme != "https":
            raise ValueError("Pricing page left HTTPS")
        data = response.read(MAX_DOCUMENT + 1)
    return decode_document(data)


def decode_document(data):
    if data.startswith(b"\x1f\x8b"):
        from io import BytesIO
        with gzip.GzipFile(fileobj=BytesIO(data)) as stream:
            data = stream.read(MAX_DOCUMENT + 1)
    if len(data) > MAX_DOCUMENT:
        raise ValueError("Pricing page is too large")
    return data.decode("utf-8")


def collect(previous, now, fetch):
    if now.tzinfo is None:
        raise ValueError("A timezone-aware observation time is required")
    now = now.astimezone(timezone.utc)
    results = {}
    def read(source):
        name, url = SOURCES[source]
        doc = fetch(source, url)
        if source in REFERENCE_ONLY:
            return {}
        data = PARSERS[source](doc)
        if not isinstance(data, dict) or not data:
            raise ValueError("Official pricing format unavailable")
        for model, rows in data.items():
            if not isinstance(model, str) or not re.fullmatch(r"[\w:.-]{1,180}", model):
                raise ValueError("Invalid model identifier")
            if not isinstance(rows, list) or not 1 <= len(rows) <= 10:
                raise ValueError("Invalid tier count")
            last_cap = 0
            for row in rows:
                cap = row["max_prompt_tokens"]
                cap = 2**64 - 1 if cap is None else cap
                if type(cap) is not int or not last_cap < cap < 2**64:
                    raise ValueError("Invalid tier order")
                last_cap = cap
                for field in ("input", "output", "cache_read", "cache_write"):
                    value = row[field]
                    if value is None and field.startswith("cache_"):
                        continue
                    if type(value) is not int or not 0 <= value <= 10_000_000:
                        raise ValueError("Invalid token rate")
        return data

    with ThreadPoolExecutor(max_workers=6) as pool:
        jobs = {key: pool.submit(read, key) for key in SOURCES}
        for key, job in jobs.items():
            try:
                results[key] = job.result()
            # External formats evolve independently. This boundary also covers
            # ill-typed JSON, truncated gzip streams and parser-specific errors.
            except Exception as err:
                print(f"{key}: {type(err).__name__}")
                results[key] = None

    prices = deepcopy(previous.get("prices", {}))
    for model in EXCLUDED_MODELS:
        prices.pop(model, None)
    source_rows = []
    prev_sources = {source["name"]: source for source in previous.get("sources", [])}
    for key, (name, _) in SOURCES.items():
        old = prev_sources.get(name, {})
        entries = results[key]
        count = old.get("models", 0)
        checked = old.get("last_success_at")
        status = "stale"
        if entries is not None:
            currency = "CNY" if key in {"volcengine", "tencent", "kimi"} else "USD"
            status = "unverified" if key in REFERENCE_ONLY else "ok"
            count = len(entries)
            if count < old.get("models", 0) and key not in REFERENCE_ONLY:
                status = "needs_review"
            for ident, tiers in entries.items():
                # Chinese cloud reseller prices must only be selected for their own channel.
                model = f"{key}:{ident}" if key in {"aliyun", "volcengine", "tencent"} else ident
                if model in EXCLUDED_MODELS:
                    continue
                history = prices.setdefault(model, [])
                desired = dict(currency=currency, tiers=tiers)
                latest = history[-1] if history else None
                if latest and desired == {field: latest[field] for field in desired}:
                    continue
                day = now.date().isoformat()
                if latest and (suspicious_change(latest, desired)
                               or (latest.get("effective_from") or "") >= day
                               or latest["observed_from"] > day
                               or (len(history) >= 400 and latest["observed_from"] != day)):
                    status = "needs_review"
                    continue
                # Schema v1 has one row per UTC day. CI archives the signed
                # snapshot before replacement so intraday changes remain auditable.
                row = dict(**desired, observed_from=day, effective_from=None)
                if latest and (latest.get("effective_from") or latest["observed_from"]) == day:
                    history[-1] = row
                else:
                    history.append(row)
            if status != "needs_review":
                checked = now.isoformat()
        source_rows.append(dict(name=name, status=status, last_success_at=checked, models=count))

    if not prices or not any(results[key] for key in PARSERS):
        raise ValueError("No prices could be confirmed during this run")
    old_revision = previous.get("revision", 0)
    revision = old_revision if prices == previous.get("prices") else max(old_revision + 1, int(now.timestamp()))
    return dict(schema=1, revision=revision, checked_at=now.isoformat(),
                sources=source_rows, prices=prices)


def suspicious_change(old, new):
    if old["currency"] != new["currency"] or len(old["tiers"]) != len(new["tiers"]):
        return True
    for a, b in zip(old["tiers"], new["tiers"]):
        if a["max_prompt_tokens"] != b["max_prompt_tokens"]:
            return True
        for field in ("input", "output", "cache_read", "cache_write"):
            x, y = a[field], b[field]
            if x is not None and (y is None or (x == 0) != (y == 0)):
                return True
            if x and y and max(x, y) > min(x, y) * 10:
                return True
    return False


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--previous", type=Path)
    parser.add_argument("--documents", type=Path, help="Read saved official pages for offline checks.")
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args()
    previous = json.loads(args.previous.read_text(encoding="utf-8")) if args.previous else {}
    if "payload" in previous:
        raise ValueError("Verify the signed feed and supply the verified payload first")
    fetch = (lambda key, _: decode_document((args.documents / key).read_bytes())) if args.documents else (lambda _, url: download(url))
    outcome = collect(previous, datetime.now(timezone.utc), fetch)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    payload = (json.dumps(outcome, ensure_ascii=False, separators=(",", ":")) + "\n").encode()
    if len(payload) > 4 * 1024 * 1024 or len(outcome["prices"]) > 20_000:
        raise ValueError("Price catalog exceeds desktop client limits")
    args.output.write_bytes(payload)
    for source in outcome["sources"]:
        print(f'{source["name"]}: {source["status"]}, {source["models"]} models')


if __name__ == "__main__":
    main()
