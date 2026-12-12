#!/usr/bin/env python3
"""Verify a signed price envelope before inheriting or publishing its payload."""
import argparse
import base64
from datetime import date, datetime
import json
import os
from pathlib import Path
import subprocess
import tempfile


MAX_BYTES = 4 * 1024 * 1024


def verify(envelope, key):
    if len(envelope) > 2 * MAX_BYTES:
        raise ValueError("Oversized feed")
    feed = json.loads(envelope)
    if set(feed) != {"payload", "signature"}:
        raise ValueError("Bad signed envelope")
    raw = feed["payload"].encode()
    if len(raw) > MAX_BYTES:
        raise ValueError("Oversized catalog")
    with tempfile.TemporaryDirectory() as folder:
        payload = Path(folder, "catalog")
        public = Path(folder, "public.key")
        signature = Path(folder, "catalog.minisig")
        payload.write_bytes(raw)
        public.write_bytes(base64.b64decode(key.strip(), validate=True))
        sig = base64.b64decode(feed["signature"].strip(), validate=True)
        signature.write_bytes(sig)
        # Tauri signatures may use legacy (Ed) or prehashed (ED) minisign.
        legacy = ["-l"] if base64.b64decode(sig.splitlines()[1]).startswith(b"Ed") else []
        subprocess.run(["minisign", "-V", "-q", *legacy, "-p", str(public),
                        "-m", str(payload), "-x", str(signature)], check=True)

    # Mirror the v1 desktop bounds. Reject any invalid tier before signing
    # history from it or replacing a working public asset.
    catalog = json.loads(raw)
    if (set(catalog) != {"schema", "revision", "checked_at", "prices", "sources"}
            or catalog["schema"] != 1 or type(catalog["revision"]) is not int
            or not 0 < catalog["revision"] < 2**64
            or not isinstance(catalog["sources"], list) or not catalog["sources"]
            or not isinstance(catalog["prices"], dict)
            or not 1 <= len(catalog["prices"]) <= 20000):
        raise ValueError("Invalid catalog")
    if datetime.fromisoformat(catalog["checked_at"]).tzinfo is None:
        raise ValueError("Missing catalog timestamp timezone")
    for source in catalog["sources"]:
        if (set(source) - {"name", "status", "last_success_at", "models"}
                or not isinstance(source["name"], str) or not isinstance(source["status"], str)
                or type(source["models"]) is not int or not 0 <= source["models"] < 2**64):
            raise ValueError("Invalid source metadata")
        if source.get("last_success_at") is not None and datetime.fromisoformat(source["last_success_at"]).tzinfo is None:
            raise ValueError("Missing source timestamp timezone")
    for model, versions in catalog["prices"].items():
        if not 1 <= len(model.encode()) <= 200 or not 1 <= len(versions) <= 400:
            raise ValueError("Invalid model history")
        last = date.min
        for version in versions:
            observed = date.fromisoformat(version["observed_from"])
            start = date.fromisoformat(version["effective_from"]) if version.get("effective_from") else observed
            if (set(version) - {"currency", "observed_from", "effective_from", "tiers"}
                    or version["currency"] not in {"USD", "CNY"} or start <= last
                    or not 1 <= len(version["tiers"]) <= 10):
                raise ValueError("Invalid price history")
            last = start
            previous_cap = 0
            for row in version["tiers"]:
                cap = row.get("max_prompt_tokens")
                cap = (2**64 - 1) if cap is None else cap
                if (type(cap) is not int or not previous_cap < cap < 2**64
                        or set(row) - {"input", "output", "cache_read", "cache_write", "max_prompt_tokens"}):
                    raise ValueError("Invalid price tiers")
                previous_cap = cap
                for field in ("input", "output", "cache_read", "cache_write"):
                    value = row.get(field)
                    if field.startswith("cache_") and value is None:
                        continue
                    if type(value) is not int or not 0 <= value <= 10_000_000:
                        raise ValueError("Invalid price")
    return raw


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("feed", type=Path)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    config = Path(__file__).resolve().parents[1] / "src-tauri" / "tauri.conf.json"
    key = os.getenv("VIBEBAR_UPDATER_PUBKEY") or json.loads(
        config.read_text(encoding="utf-8"))["plugins"]["updater"]["pubkey"]
    payload = verify(args.feed.read_bytes(), key)
    if args.output:
        args.output.write_bytes(payload)


if __name__ == "__main__":
    main()
