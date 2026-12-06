#!/usr/bin/env python3
"""
Extract verse illustrations from 'Treasury of Truth: Illustrated Dhammapada'
(Ven. Weragoda Sarada Maha Thero, 1993; artwork by P. Wickramanayaka) into
WebP assets under public/dhp-art/.

Usage:
  python3 scripts/extract_dhp_art.py --start 1 --end 20
  python3 scripts/extract_dhp_art.py --pdf tmp/dhammapada_illustrated.pdf --out public/dhp-art
"""

from __future__ import annotations

import argparse
import logging
import os
import re
import sys
from pathlib import Path

from PIL import Image
from pypdf import PdfReader

logging.getLogger("pypdf").setLevel(logging.ERROR)

VERSE_RE = re.compile(r"^\s*(\d{1,3})\.\s")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Extract Dhammapada verse illustrations from the Treasury of Truth PDF."
    )
    parser.add_argument(
        "--pdf",
        default="tmp/dhammapada_illustrated.pdf",
        help="Path to the source Illustrated Dhammapada PDF",
    )
    parser.add_argument(
        "--out",
        default="public/dhp-art",
        help="Output directory for WebP artwork (thumbs saved in <out>/thumbs)",
    )
    parser.add_argument("--start", type=int, default=1, help="First verse number to extract")
    parser.add_argument("--end", type=int, default=423, help="Last verse number to extract")
    parser.add_argument(
        "--thumb-width",
        type=int,
        default=280,
        help="Maximum width (px) for card thumbnails",
    )
    parser.add_argument(
        "--quality",
        type=int,
        default=88,
        help="WebP quality for full artwork (default: 88)",
    )
    parser.add_argument(
        "--thumb-quality",
        type=int,
        default=80,
        help="WebP quality for thumbnails (default: 80)",
    )
    return parser.parse_args()


def pick_illustration(page) -> Image.Image | None:
    best = None
    best_area = 0
    for item in page.images:
        img = item.image
        if img is None:
            continue
        w, h = img.size
        # Skip small vignettes/headers and index-colored chapter dividers
        if w < 280 or h < 280:
            continue
        if img.mode == "P":
            continue
        area = w * h
        if area > best_area:
            best = img
            best_area = area
    return best


def main() -> int:
    args = parse_args()
    pdf_path = Path(args.pdf)
    if not pdf_path.exists():
        print(f"Error: PDF not found at {pdf_path}", file=sys.stderr)
        return 1

    out_dir = Path(args.out)
    thumb_dir = out_dir / "thumbs"
    out_dir.mkdir(parents=True, exist_ok=True)
    thumb_dir.mkdir(parents=True, exist_ok=True)

    reader = PdfReader(str(pdf_path))
    extracted: dict[int, tuple[int, tuple[int, int], int]] = {}

    # Content pages start after the table of contents (~page 57)
    for page_idx in range(50, len(reader.pages)):
        page = reader.pages[page_idx]
        text = (page.extract_text() or "").strip()
        match = VERSE_RE.match(text)
        if not match:
            continue
        verse = int(match.group(1))
        if verse < args.start or verse > args.end or verse in extracted:
            continue

        img = pick_illustration(page)
        if img is None:
            continue

        rgb = img.convert("RGB")
        slug = f"dhp-{verse:03d}.webp"
        full_path = out_dir / slug
        thumb_path = thumb_dir / slug

        rgb.save(full_path, format="WEBP", quality=args.quality, method=6)

        thumb = rgb.copy()
        if thumb.width > args.thumb_width:
            new_h = max(1, round(thumb.height * (args.thumb_width / thumb.width)))
            thumb = thumb.resize((args.thumb_width, new_h), Image.Resampling.LANCZOS)
        thumb.save(thumb_path, format="WEBP", quality=args.thumb_quality, method=6)

        extracted[verse] = (page_idx + 1, rgb.size, full_path.stat().st_size)

        if len(extracted) == (args.end - args.start + 1):
            break

    missing = [v for v in range(args.start, args.end + 1) if v not in extracted]
    total_kb = sum(info[2] for info in extracted.values()) / 1024
    print(
        f"Extracted {len(extracted)}/{args.end - args.start + 1} illustrations "
        f"to {out_dir} ({total_kb:.1f} KB total full WebP)."
    )
    for verse in sorted(extracted):
        page_num, size, nbytes = extracted[verse]
        print(f"  dhp-{verse:03d}.webp  p.{page_num:4d}  {size[0]}x{size[1]}  {nbytes/1024:5.1f} KB")

    if missing:
        print(f"WARNING: Missing verses: {missing}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
