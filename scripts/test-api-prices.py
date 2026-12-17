"""Offline checks for the official pricing parsers and the v1 release contract."""
import importlib.util
import json
from datetime import datetime, timezone
from pathlib import Path
import shutil
import subprocess
import unittest
from unittest.mock import patch

HERE = Path(__file__).resolve().parent
SRC = HERE.parent / "src-tauri" / "src"


def load(name):
    spec = importlib.util.spec_from_file_location(name, HERE / f"{name}.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


collector = load("collect-api-prices")
verifier = load("verify-api-prices")
NOW = datetime(2026, 12, 13, 12, tzinfo=timezone.utc)


def gemini(model="gemini-4-neon", output="$15", cache="$0.15"):
    return f"""## Example
[model](models/{model})
{{% tab title="Standard" %}}
  * Input price $3
  ---
  * Output price {output}
  ---
  * Context caching price {cache}
{{% /tab %}}
"""


def collect(previous, pages, now=NOW):
    def fetch(source, _url):
        if source in pages:
            return pages[source]
        raise OSError("no fixture")

    with patch("builtins.print"):
        return collector.collect(previous, now, fetch)


def table(rows):
    return "<table>" + "".join(
        "<tr>" + "".join(f"<td>{value}</td>" for value in row) + "</tr>"
        for row in rows) + "</table>"


class PriceTests(unittest.TestCase):
    def test_google_non_token_units_are_not_token_rates(self):
        self.assertEqual(collector.google(gemini(output="$0.039 per image")), {})
        self.assertEqual(collector.google(gemini(output="$1 / 1,000 tokens")), {})
        self.assertEqual(collector.google(gemini(model="gemini-2.5-flash-image", output="$0.039")), {})
        self.assertEqual(collector.google(gemini())["gemini-4-neon"][0]["output"], 15000)

    def test_cache_price_disappearance_or_zero_keeps_last_verified_price(self):
        baseline = collect({}, {"google": gemini()})
        for cache in ("$0.15; $4 storage price", "$0"):
            new = collect(baseline, {"google": gemini(cache=cache)}, NOW.replace(hour=16))
            self.assertEqual(new["prices"], baseline["prices"])
            self.assertEqual(new["revision"], baseline["revision"])
            source = next(row for row in new["sources"] if row["name"] == "Google Gemini API")
            self.assertEqual(source["status"], "needs_review")
            self.assertEqual(source["last_success_at"], NOW.isoformat())

    def test_utc_day_and_intraday_revision(self):
        baseline = collect({}, {"google": gemini()})
        new = collect(baseline, {"google": gemini(output="$14")},
                      datetime.fromisoformat("2026-12-14T01:00:00+09:00"))
        self.assertEqual(new["prices"]["gemini-4-neon"][0]["observed_from"], "2026-12-13")
        self.assertEqual(len(new["prices"]["gemini-4-neon"]), 1)
        self.assertGreater(new["revision"], baseline["revision"])
        self.assertEqual(baseline["prices"]["gemini-4-neon"][0]["tiers"][0]["output"], 15000)
        later = collect(new, {"google": gemini(output="$13")}, NOW.replace(day=14))
        self.assertEqual(len(later["prices"]["gemini-4-neon"]), 2)

    def test_volcano_k_suffix_and_bare_numbers(self):
        for cap in ("32", "32K", "0.032M"):
            page = "## 在线推理（常规）\n| Doubao-Seed-model | ≤" + cap + " | 2 | x | 1 | x | 8 | x |\n"
            self.assertEqual(collector.volcengine(page)["doubao-seed-model"][0]["max_prompt_tokens"], 32000)

    def test_volcano_keeps_following_context_tiers_across_spans(self):
        doc = "## 在线推理（常规）\n" + "\n".join([
            "|Doubao-Seed-example |输入长度 [0, 32] |3 |x |0.5 |x |16 |x |",
            "|^^| | | | | | | | \\",
            "| |输入长度 (32, 128] |4 |x |0.6 |x |24 |x |",
        ])
        self.assertEqual([row["max_prompt_tokens"] for row in collector.volcengine(doc)["doubao-seed-example"]], [32000, 128000])

    def test_invalid_or_missing_middle_tier_excludes_whole_model(self):
        header = ["Model ID", "Service Deployment Scope", "x", "window", "in", "out", "Free quota"]
        first = ["qwen-a", "International", "", "(0,32K]", "1", "2", ""]
        middle = ["qwen-a", "International", "", "(32K,128K]", "unclear", "4", ""]
        last = ["qwen-a", "International", "", "(128K,256K]", "4", "8", ""]
        valid = ["qwen-b", "International", "", "(0,32K]", "1", "2", ""]
        for rows in ([first, middle, last], [first, last]):
            result = collector.aliyun(table([header, *rows, valid]))
            self.assertEqual(list(result), ["qwen-b"])
        middle[4] = "2"
        rows = collector.aliyun(table([header, first, middle, last]))
        self.assertEqual([r["max_prompt_tokens"] for r in rows["qwen-a"]], [32000, 128000, 256000])

    def test_bad_json_source_does_not_stop_other_providers(self):
        chunk = json.dumps('{"id":"test","name":"m","pricing":[null]}')
        page = f"self.__next_f.push([1,{chunk}])"
        self.assertEqual(collector.commandcode(page), {})
        with patch.dict(collector.PARSERS, {"commandcode": lambda _: None.invalid}):
            new = collect({}, {"commandcode": page, "google": gemini()})
        self.assertIn("gemini-4-neon", new["prices"])
        source = next(row for row in new["sources"] if row["name"] == "Command Code")
        self.assertEqual(source["status"], "stale")

    def test_bad_signature_is_not_inherited(self):
        data = SRC / "test-data"
        key = (data / "price-feed-public-key.txt").read_text()
        raw = (data / "signed-price-feed.json").read_bytes()
        with patch.object(verifier.subprocess, "run", side_effect=subprocess.CalledProcessError(1, "minisign")):
            with self.assertRaises(subprocess.CalledProcessError):
                verifier.verify(raw, key)

    def test_bundle_validates_and_old_image_is_excluded(self):
        bundled = json.loads((SRC / "api-prices-bundled.json").read_bytes())
        old = {"gemini-2.5-flash-image": [{"currency": "USD", "tiers": [{"output": 39}]}]}
        self.assertFalse(set(old) & set(bundled["prices"]))
        envelope = json.loads((SRC / "test-data" / "signed-price-feed.json").read_bytes())
        envelope["payload"] = json.dumps(bundled)
        with patch.object(verifier.subprocess, "run"):
            self.assertTrue(verifier.verify(json.dumps(envelope).encode(), ""))
        bundled["prices"].update(old)
        self.assertFalse(set(old) & set(collect(bundled, {"google": gemini()})["prices"]))

    @unittest.skipUnless(shutil.which("minisign"), "CI installs minisign for the real fixture")
    def test_signature_roundtrip_and_tampering(self):
        data = SRC / "test-data"
        key = (data / "price-feed-public-key.txt").read_text()
        raw = (data / "signed-price-feed.json").read_bytes()
        self.assertEqual(json.loads(verifier.verify(raw, key))["revision"], 42)
        with self.assertRaises(subprocess.CalledProcessError):
            verifier.verify(raw.replace(b"test-model", b"changed"), key)


if __name__ == "__main__":
    unittest.main()
