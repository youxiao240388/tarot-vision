#!/usr/bin/env python3
"""Build the optional RWS offline card-art pack for V8.0 AURELIA DUET.

The app itself has no build-time dependency on Python. This helper only fetches the
78 public-domain RWS images (resized WebP via images.weserv.nl) and packages them as
one JSON file that users can optionally import into the app's IndexedDB.

Usage: python scripts/build_offline_pack.py [--proxy http://127.0.0.1:7897]
Output: packs/rws-offline-pack-v1.json
"""
from __future__ import annotations
import argparse
import base64
import hashlib
import json
import sys
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "packs" / "rws-offline-pack-v1.json"
MAJOR_FILES = ['Fool', 'Magician', 'High_Priestess', 'Empress', 'Emperor', 'Hierophant', 'Lovers', 'Chariot',
               'Strength', 'Hermit', 'Wheel_of_Fortune', 'Justice', 'Hanged_Man', 'Death', 'Temperance', 'Devil',
               'Tower', 'Star', 'Moon', 'Sun', 'Judgement', 'World']
CARD_IDS = [f"ar{i:02d}" for i in range(22)]
for suit in ("wa", "cu", "sw", "pe"):
    CARD_IDS += [suit + rank for rank in ("ac", "02", "03", "04", "05", "06", "07", "08", "09", "10", "pa", "kn", "qu", "ki")]
assert len(CARD_IDS) == 78


def fetch(card_id: str, proxy: str | None):
    import requests
    url = f"https://images.weserv.nl/?url=www.sacred-texts.com/tarot/pkt/img/{card_id}.jpg&w=400&output=webp"
    proxies = {"http": proxy, "https": proxy} if proxy else None
    last = None
    for attempt in range(3):
        try:
            r = requests.get(url, proxies=proxies, timeout=30, headers={"User-Agent": "tarot-vision-offline-pack-builder"})
            r.raise_for_status()
            data = r.content
            if len(data) < 2000 or data[:4] != b"RIFF" or data[8:12] != b"WEBP":
                raise ValueError(f"not a WebP image ({len(data)} bytes)")
            return card_id, data
        except Exception as exc:  # retry transient CDN resets
            last = exc
            time.sleep(1 + attempt)
    raise RuntimeError(f"{card_id}: {last}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--proxy")
    ap.add_argument("--workers", type=int, default=8)
    args = ap.parse_args()
    OUT.parent.mkdir(parents=True, exist_ok=True)
    cards: dict[str, dict[str, str]] = {}
    with ThreadPoolExecutor(max_workers=args.workers) as pool:
        futures = {pool.submit(fetch, cid, args.proxy): cid for cid in CARD_IDS}
        for fut in as_completed(futures):
            cid, data = fut.result()
            cards[cid] = {"type": "image/webp", "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest(), "data": base64.b64encode(data).decode("ascii")}
            print(f"  {len(cards):02d}/78 {cid} {len(data)} bytes", flush=True)
    pack = {
        "format": "tarot-vision-offline-pack", "version": 1, "app": "Tarot Vision V8.0 AURELIA DUET",
        "count": len(cards), "license": "RWS 1909 tarot artwork by Pamela Colman Smith, public domain (US); scans via sacred-texts.com, resized WebP via images.weserv.nl",
        "createdAt": "2026-12-23", "cards": {cid: cards[cid] for cid in CARD_IDS},
        "note": "Optional offline art pack for the Rider-Waite-Smith deck. Import locally in the app; never uploaded.",
    }
    encoded = json.dumps(pack, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    OUT.write_bytes(encoded)
    print(f"wrote {OUT} · {len(encoded)} bytes · sha256 {hashlib.sha256(encoded).hexdigest()}")
    print(f"raw images {sum(c['bytes'] for c in cards.values())} bytes")


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"offline pack build failed: {exc}", file=sys.stderr)
        raise
