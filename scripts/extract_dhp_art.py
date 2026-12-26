#!/usr/bin/env python3
"""
Fetch and encode all 423 verse illustrations from 'Treasury of Truth: Illustrated Dhammapada'
(Ven. Weragoda Sarada Maha Thero, 1993; artwork by P. Wickramanayaka; "This Book is not
Copyright. Any portion of the Book may be reproduced with due acknowledgement") into a single
set of crisp WebP files under public/dhp-art/ (dhp-001.webp ... dhp-423.webp).

Sources:
  --source wisdomlib  (default) Downloads 400-DPI scans (~2190x2360 JPEG) from WisdomLib's
                      public Treasury of Truth archive and resizes to --max-width (default 800px).
  --source pdf        Offline fallback extracting lower-res (~350px) images from a local PDF.

Usage:
  python3 scripts/extract_dhp_art.py
  python3 scripts/extract_dhp_art.py --start 1 --end 423 --max-width 800 --quality 80 --force
  python3 scripts/extract_dhp_art.py --source pdf --pdf tmp/dhammapada_illustrated.pdf
"""

from __future__ import annotations

import argparse
import concurrent.futures
import io
import logging
import re
import sys
import time
import urllib.request
from pathlib import Path

from PIL import Image

WISDOMLIB_URL_TEMPLATE = (
    "https://www.wisdomlib.org/uploads/files/ill_dhp/dhammapada-verse-{verse}.jpg"
)
REQUEST_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
    ),
    "Referer": "https://www.wisdomlib.org/",
}
VERSE_RE = re.compile(r"^(?:\d{3,4}\s*\n\s*)?(\d{1,3})\s*\.(?:\s|…|[A-Za-z])")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Fetch and encode Dhammapada verse illustrations as WebP."
    )
    parser.add_argument(
        "--source",
        choices=("wisdomlib", "pdf"),
        default="wisdomlib",
        help="Image source (default: wisdomlib 400-DPI scans)",
    )
    parser.add_argument(
        "--pdf",
        default="tmp/dhammapada_illustrated.pdf",
        help="Path to the source Illustrated Dhammapada PDF (when --source pdf)",
    )
    parser.add_argument(
        "--out",
        default="public/dhp-art",
        help="Output directory for WebP artwork (default: public/dhp-art)",
    )
    parser.add_argument("--start", type=int, default=1, help="First verse number")
    parser.add_argument("--end", type=int, default=423, help="Last verse number")
    parser.add_argument(
        "--max-width",
        type=int,
        default=800,
        help="Maximum output width in pixels (default: 800; 0 = keep native size)",
    )
    parser.add_argument(
        "--quality",
        type=int,
        default=80,
        help="WebP quality 1-100 for full-res artwork (default: 80)",
    )
    parser.add_argument(
        "--thumb-width",
        type=int,
        default=280,
        help="Width (px) for git-committed fallback thumbnails under <out>/thumbs (0 = skip)",
    )
    parser.add_argument(
        "--thumb-quality",
        type=int,
        default=72,
        help="WebP quality for fallback thumbnails (default: 72)",
    )
    parser.add_argument(
        "--workers",
        type=int,
        default=6,
        help="Concurrent download/encode workers for wisdomlib source (default: 6)",
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="Overwrite existing WebP files instead of skipping them",
    )
    return parser.parse_args()


def encode_webp(
    img: Image.Image,
    dest: Path,
    max_width: int,
    quality: int,
    thumb_width: int = 280,
    thumb_quality: int = 72,
) -> tuple[tuple[int, int], int]:
    rgb = img.convert("RGB")
    if max_width > 0 and rgb.width > max_width:
        new_h = max(1, round(rgb.height * (max_width / rgb.width)))
        rgb = rgb.resize((max_width, new_h), Image.Resampling.LANCZOS)
    tmp_dest = dest.with_suffix(".webp.tmp")
    rgb.save(tmp_dest, format="WEBP", quality=quality, method=6)
    tmp_dest.replace(dest)

    if thumb_width > 0:
        thumb_dir = dest.parent / "thumbs"
        thumb_dir.mkdir(parents=True, exist_ok=True)
        thumb_dest = thumb_dir / dest.name
        th_h = max(1, round(rgb.height * (thumb_width / rgb.width)))
        thumb = rgb.resize((thumb_width, th_h), Image.Resampling.LANCZOS)
        tmp_thumb = thumb_dest.with_suffix(".webp.tmp")
        thumb.save(tmp_thumb, format="WEBP", quality=thumb_quality, method=6)
        tmp_thumb.replace(thumb_dest)

    return rgb.size, dest.stat().st_size


def fetch_wisdomlib_verse(
    verse: int,
    out_dir: Path,
    max_width: int,
    quality: int,
    thumb_width: int,
    thumb_quality: int,
    force: bool,
) -> tuple[int, tuple[int, int] | None, int, str | None]:
    dest = out_dir / f"dhp-{verse:03d}.webp"
    thumb_dest = out_dir / "thumbs" / dest.name
    if not force and dest.exists() and dest.stat().st_size > 1024:
        with Image.open(dest) as existing:
            min_ok = min(max_width, 700) if max_width > 0 else 700
            if existing.width >= min_ok and (thumb_width <= 0 or thumb_dest.exists()):
                return verse, existing.size, dest.stat().st_size, None

    url = WISDOMLIB_URL_TEMPLATE.format(verse=verse)
    last_err: str | None = None
    for attempt in range(1, 4):
        try:
            req = urllib.request.Request(url, headers=REQUEST_HEADERS)
            with urllib.request.urlopen(req, timeout=25) as resp:
                raw = resp.read()
            with Image.open(io.BytesIO(raw)) as img:
                img.load()
                size, nbytes = encode_webp(
                    img, dest, max_width, quality, thumb_width, thumb_quality
                )
            return verse, size, nbytes, None
        except Exception as exc:
            last_err = str(exc)
            time.sleep(attempt * 1.0)
    return verse, None, 0, last_err


def run_wisdomlib(args: argparse.Namespace, out_dir: Path) -> int:
    verses = list(range(args.start, args.end + 1))
    done = 0
    total_bytes = 0
    failures: list[tuple[int, str]] = []
    sizes: dict[int, tuple[int, int]] = {}

    with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as pool:
        futures = {
            pool.submit(
                fetch_wisdomlib_verse,
                v,
                out_dir,
                args.max_width,
                args.quality,
                args.thumb_width,
                args.thumb_quality,
                args.force,
            ): v
            for v in verses
        }
        for fut in concurrent.futures.as_completed(futures):
            verse, size, nbytes, err = fut.result()
            done += 1
            if err or size is None:
                failures.append((verse, err or "unknown error"))
                print(f"  [FAIL] dhp-{verse:03d}: {err}", file=sys.stderr, flush=True)
            else:
                sizes[verse] = size
                total_bytes += nbytes
                if done % 50 == 0 or done == len(verses):
                    print(
                        f"  Processed {done}/{len(verses)} "
                        f"({total_bytes / (1024 * 1024):.1f} MB so far)",
                        flush=True,
                    )

    ok_count = len(sizes)
    avg_kb = (total_bytes / ok_count / 1024) if ok_count else 0.0
    print(
        f"Done: {ok_count}/{len(verses)} WebP illustrations in {out_dir} "
        f"({total_bytes / (1024 * 1024):.2f} MB total, {avg_kb:.1f} KB avg)."
    )
    if failures:
        print(f"WARNING: {len(failures)} failed verses: {sorted(v for v, _ in failures)}", file=sys.stderr)
        return 2
    return 0


def pick_illustration(page) -> Image.Image | None:
    best = None
    best_area = 0
    for item in page.images:
        img = item.image
        if img is None:
            continue
        w, h = img.size
        if w < 280 or h < 280 or img.mode == "P":
            continue
        area = w * h
        if area > best_area:
            best = img
            best_area = area
    return best


def run_pdf(args: argparse.Namespace, out_dir: Path) -> int:
    from pypdf import PdfReader

    logging.getLogger("pypdf").setLevel(logging.ERROR)
    pdf_path = Path(args.pdf)
    if not pdf_path.exists():
        print(f"Error: PDF not found at {pdf_path}", file=sys.stderr)
        return 1

    reader = PdfReader(str(pdf_path))
    extracted: dict[int, tuple[tuple[int, int], int]] = {}

    for page_idx in range(50, len(reader.pages)):
        page = reader.pages[page_idx]
        text = (page.extract_text() or "").strip()
        match = VERSE_RE.match(text)
        if not match:
            continue
        verse = int(match.group(1))
        if verse < args.start or verse > args.end or verse in extracted:
            continue

        dest = out_dir / f"dhp-{verse:03d}.webp"
        if not args.force and dest.exists():
            with Image.open(dest) as existing:
                extracted[verse] = (existing.size, dest.stat().st_size)
            if len(extracted) == (args.end - args.start + 1):
                break
            continue

        img = pick_illustration(page)
        if img is None:
            continue
        size, nbytes = encode_webp(
            img, dest, args.max_width, args.quality, args.thumb_width, args.thumb_quality
        )
        extracted[verse] = (size, nbytes)
        if len(extracted) == (args.end - args.start + 1):
            break

    missing = [v for v in range(args.start, args.end + 1) if v not in extracted]
    total_mb = sum(info[1] for info in extracted.values()) / (1024 * 1024)
    print(f"Extracted {len(extracted)}/{args.end - args.start + 1} illustrations ({total_mb:.2f} MB).")
    if missing:
        print(f"WARNING: Missing verses: {missing}", file=sys.stderr)
        return 2
    return 0


def main() -> int:
    args = parse_args()
    out_dir = Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)
    if args.source == "wisdomlib":
        return run_wisdomlib(args, out_dir)
    return run_pdf(args, out_dir)


if __name__ == "__main__":
    raise SystemExit(main())
