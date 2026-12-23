#!/usr/bin/env python3
"""Prepare the complete public-domain Tarot de Marseille artwork for embedding.

Source: mixvlad/TarotCards `tarot/marseille/720px` (Wikimedia Commons public-domain scans).
The raw scans are NOT committed (≈130 MB). This script converts them to compact transparent
WebP files under `src/decks/marseille/` and writes a semantic-ID mapping manifest.

Usage:
  python scripts/build_marseille_assets.py --source path/to/marseille/720px
"""
from __future__ import annotations
import argparse, hashlib, json
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "src" / "decks" / "marseille"
TARGET_WIDTH = 540
WEBP_QUALITY = 80

# Rider-Waite semantic IDs used by the app → historical Marseille source file.
# Marseille keeps the historic order: VIII = Justice, XI = Force (Strength).
MAJOR_MAP = {
    "ar00": "00_Le_Mat.png", "ar01": "01_Le_Bateleur.png", "ar02": "02_La_Papesse.png",
    "ar03": "03_L_Imperatrice.png", "ar04": "04_L_Empereur.png", "ar05": "05_Le_Pape.png",
    "ar06": "06_L_Amoureux.png", "ar07": "07_Le_Chariot.png", "ar08": "11_La_Force.png",
    "ar09": "09_L_Ermite.png", "ar10": "10_La_Roue_de_Fortune.png", "ar11": "08_La_Justice.png",
    "ar12": "12_Le_Pendu.png", "ar13": "13_La_Mort.png", "ar14": "14_Temperance.png",
    "ar15": "15_Le_Diable.png", "ar16": "16_La_Maison_Dieu.png", "ar17": "17_L_Etoile.png",
    "ar18": "18_La_Lune.png", "ar19": "19_Le_Soleil.png", "ar20": "20_Le_Jugement.png",
    "ar21": "21_Le_Monde.png",
}
SUITS = {"wa": ("Wands", "权杖"), "cu": ("Cups", "圣杯"), "sw": ("Swords", "宝剑"), "pe": ("Pents", "星币")}
# Historical Marseille court numbering: 11=Cavalier(Knight), 12=Valet(Page), 13=Reine(Queen), 14=Roi(King).
# The app's semantic IDs keep RWS conventions, so Knight→11 and Page→12 are swapped in this mapping.
RANKS = [("ac", "01"), ("02", "02"), ("03", "03"), ("04", "04"), ("05", "05"), ("06", "06"), ("07", "07"),
         ("08", "08"), ("09", "09"), ("10", "10"), ("kn", "11"), ("pa", "12"), ("qu", "13"), ("ki", "14")]
MINOR_MAP = {f"{short}{rank}": f"{prefix}{num}.png" for short, (prefix, _) in SUITS.items() for rank, num in RANKS}
SEMANTIC_TO_SOURCE = {**MAJOR_MAP, **MINOR_MAP}
assert len(SEMANTIC_TO_SOURCE) == 78


def strip_neutral_background(im: Image.Image) -> Image.Image:
    """Remove only the neutral grey scanner backdrop connected to the borders.
    The warm paper, dark ink outline and artwork are untouched."""
    rgb = np.array(im.convert("RGB")).astype(np.int16)
    h, w = rgb.shape[:2]
    mx, mn = rgb.max(axis=2), rgb.min(axis=2)
    sat, mean = mx - mn, rgb.mean(axis=2)
    candidate = (sat < 15) & (mean > 180)
    visited = np.zeros((h, w), dtype=bool)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if candidate[y, x] and not visited[y, x]:
                visited[y, x] = True; q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if candidate[y, x] and not visited[y, x]:
                visited[y, x] = True; q.append((y, x))
    while q:
        y, x = q.popleft()
        if y > 0 and candidate[y - 1, x] and not visited[y - 1, x]: visited[y - 1, x] = True; q.append((y - 1, x))
        if y + 1 < h and candidate[y + 1, x] and not visited[y + 1, x]: visited[y + 1, x] = True; q.append((y + 1, x))
        if x > 0 and candidate[y, x - 1] and not visited[y, x - 1]: visited[y, x - 1] = True; q.append((y, x - 1))
        if x + 1 < w and candidate[y, x + 1] and not visited[y, x + 1]: visited[y, x + 1] = True; q.append((y, x + 1))
    rgba = np.dstack([rgb.astype(np.uint8), np.where(visited, 0, 255).astype(np.uint8)])
    return Image.fromarray(rgba, "RGBA")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--source", required=True, help="directory containing raw 720px Marseille PNG scans")
    args = ap.parse_args()
    src = Path(args.source)
    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.glob("*.webp"): old.unlink()
    manifest = {"deck": "marseille", "title": "Tarot de Marseille — historical public-domain woodcut scans",
                "source": "https://github.com/mixvlad/TarotCards/tree/main/tarot/marseille/720px (Wikimedia Commons scans)", "license": "Public domain",
                "semanticIdConvention": "IDs follow the app's Rider-Waite semantic labels; VIII/XI are remapped to the historic Marseille order.",
                "targetWidth": TARGET_WIDTH, "webpQuality": WEBP_QUALITY, "cards": []}
    total = 0
    for semantic_id, file_name in SEMANTIC_TO_SOURCE.items():
        raw = Image.open(src / file_name).convert("RGB")
        rgba = strip_neutral_background(raw)
        target_h = round(rgba.height * TARGET_WIDTH / rgba.width)
        rgba = rgba.resize((TARGET_WIDTH, target_h), Image.Resampling.LANCZOS)
        dst = OUT / f"{semantic_id}.webp"
        rgba.save(dst, "WEBP", quality=WEBP_QUALITY, method=6, alpha_quality=90)
        data = dst.read_bytes(); total += len(data)
        manifest["cards"].append({"id": semantic_id, "source": file_name, "width": TARGET_WIDTH, "height": target_h,
                                  "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest(),
                                  "sourceSha256": hashlib.sha256((src / file_name).read_bytes()).hexdigest()})
    (OUT / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"built {len(SEMANTIC_TO_SOURCE)} assets · {total} bytes total · avg {total/78:.1f} B · {OUT}")


if __name__ == "__main__":
    main()
