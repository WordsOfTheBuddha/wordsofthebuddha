#!/usr/bin/env python3
"""
Sync local Dhammapada illustration WebP files (public/dhp-art/dhp-001.webp ... dhp-423.webp)
with Cloudflare R2.

By default, uploads into the existing R2 bucket under the `dhp-art/` prefix
(e.g. `dhp-art/dhp-001.webp` -> `https://hear.wordsofthebuddha.org/dhp-art/dhp-001.webp`).
Audio scripts (`sync_audio_r2.py` and `generate-audio-status.mjs`) strictly ignore keys
containing `/`, so the `dhp-art/` prefix is completely isolated from audio files.

If you later move to a dedicated bucket (e.g. `dhp-art` mapped to `https://art.wordsofthebuddha.org`),
set `R2_DHP_ART_BUCKET=dhp-art` and `R2_DHP_ART_PREFIX=` (empty).

Usage:
  .venv-voice/bin/python scripts/sync_dhp_art_r2.py push            # upload changed/missing WebPs -> R2
  .venv-voice/bin/python scripts/sync_dhp_art_r2.py push --dry-run  # preview upload diff
  .venv-voice/bin/python scripts/sync_dhp_art_r2.py push --force    # re-upload all 423 WebPs
  .venv-voice/bin/python scripts/sync_dhp_art_r2.py pull            # download missing/changed R2 -> local

Env vars (loaded from .env or environment):
  R2_ACCOUNT_ID          Cloudflare account ID
  R2_ACCESS_KEY_ID       S3-compat access key
  R2_SECRET_ACCESS_KEY   S3-compat secret key
  R2_DHP_ART_BUCKET      Optional bucket override (default: R2_BUCKET or "dhamma-audio")
  R2_DHP_ART_PREFIX      Optional key prefix (default: "dhp-art" when sharing R2_BUCKET, else "")
"""

from __future__ import annotations

import argparse
import hashlib
import os
import re
import sys
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
ART_DIR = REPO_ROOT / "public" / "dhp-art"
DEFAULT_BUCKET = "dhamma-audio"
ART_FILE_RE = re.compile(r"^dhp-\d{3}\.webp$")
CACHE_CONTROL = "public, max-age=31536000, immutable"


def load_dotenv() -> None:
    try:
        from dotenv import load_dotenv as _load
        _load(REPO_ROOT / ".env")
    except ImportError:
        pass


def resolve_bucket_and_prefix(
    bucket_arg: str | None, prefix_arg: str | None
) -> tuple[str, str]:
    default_audio_bucket = os.environ.get("R2_BUCKET", DEFAULT_BUCKET)
    bucket = bucket_arg or os.environ.get("R2_DHP_ART_BUCKET") or default_audio_bucket
    if prefix_arg is not None:
        raw_prefix = prefix_arg
    elif "R2_DHP_ART_PREFIX" in os.environ:
        raw_prefix = os.environ["R2_DHP_ART_PREFIX"]
    else:
        raw_prefix = "dhp-art" if bucket == default_audio_bucket else ""
    prefix = raw_prefix.strip("/")
    return bucket, (f"{prefix}/" if prefix else "")


def get_s3_client():
    import boto3

    account_id = os.environ.get("R2_ACCOUNT_ID", "")
    access_key = os.environ.get("R2_ACCESS_KEY_ID", "")
    secret_key = os.environ.get("R2_SECRET_ACCESS_KEY", "")
    if not all([account_id, access_key, secret_key]):
        print(
            "Set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY in .env or environment.",
            file=sys.stderr,
        )
        sys.exit(1)

    return boto3.client(
        "s3",
        endpoint_url=f"https://{account_id}.r2.cloudflarestorage.com",
        aws_access_key_id=access_key,
        aws_secret_access_key=secret_key,
        region_name="auto",
    )


def local_md5(path: Path) -> str:
    h = hashlib.md5()
    with open(path, "rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def list_remote_etags(s3, bucket: str, prefix: str) -> dict[str, str]:
    """Return filename -> ETag (without quotes) for matching art keys under prefix."""
    out: dict[str, str] = {}
    paginator = s3.get_paginator("list_objects_v2")
    for page in paginator.paginate(Bucket=bucket, Prefix=prefix):
        for obj in page.get("Contents", []):
            key = obj["Key"]
            if not key.startswith(prefix):
                continue
            name = key[len(prefix) :]
            if "/" in name or not ART_FILE_RE.match(name):
                continue
            etag = (obj.get("ETag") or "").strip('"')
            if etag:
                out[name] = etag
    return out


def cmd_push(s3, bucket: str, prefix: str, dry_run: bool, force: bool, workers: int) -> int:
    if not ART_DIR.is_dir():
        print(f"Local art directory not found: {ART_DIR}", file=sys.stderr)
        return 1

    local_files = sorted(
        p for p in ART_DIR.iterdir() if p.is_file() and ART_FILE_RE.match(p.name)
    )
    if not local_files:
        print(f"No dhp-NNN.webp files found in {ART_DIR}", file=sys.stderr)
        return 1

    remote_etags = {} if force else list_remote_etags(s3, bucket, prefix)
    to_upload: list[Path] = []
    skipped = 0

    for p in local_files:
        if not force and p.name in remote_etags and remote_etags[p.name] == local_md5(p):
            skipped += 1
        else:
            to_upload.append(p)

    total_mb = sum(p.stat().st_size for p in to_upload) / (1024 * 1024)
    print(
        f"Target: r2://{bucket}/{prefix} — "
        f"{len(to_upload)} to upload ({total_mb:.2f} MB), {skipped} up-to-date."
    )
    if dry_run or not to_upload:
        return 0

    def upload_one(path: Path) -> tuple[str, int]:
        key = f"{prefix}{path.name}"
        with open(path, "rb") as fh:
            data = fh.read()
        s3.put_object(
            Bucket=bucket,
            Key=key,
            Body=data,
            ContentType="image/webp",
            CacheControl=CACHE_CONTROL,
        )
        return path.name, len(data)

    uploaded = 0
    uploaded_bytes = 0
    with ThreadPoolExecutor(max_workers=workers) as pool:
        futures = [pool.submit(upload_one, p) for p in to_upload]
        for fut in as_completed(futures):
            _, nbytes = fut.result()
            uploaded += 1
            uploaded_bytes += nbytes
            if uploaded % 50 == 0 or uploaded == len(to_upload):
                print(
                    f"  Uploaded {uploaded}/{len(to_upload)} "
                    f"({uploaded_bytes / (1024 * 1024):.2f} MB)",
                    flush=True,
                )

    print(f"Push complete: {uploaded} files uploaded to r2://{bucket}/{prefix}.")
    return 0


def cmd_pull(s3, bucket: str, prefix: str, dry_run: bool, force: bool, workers: int) -> int:
    ART_DIR.mkdir(parents=True, exist_ok=True)
    remote_etags = list_remote_etags(s3, bucket, prefix)
    if not remote_etags:
        print(f"No dhp-NNN.webp objects found at r2://{bucket}/{prefix}")
        return 1

    to_download: list[str] = []
    skipped = 0
    for name in sorted(remote_etags):
        local_path = ART_DIR / name
        if not force and local_path.exists() and local_md5(local_path) == remote_etags[name]:
            skipped += 1
        else:
            to_download.append(name)

    print(
        f"Source: r2://{bucket}/{prefix} — "
        f"{len(to_download)} to download, {skipped} up-to-date."
    )
    if dry_run or not to_download:
        return 0

    def download_one(name: str) -> str:
        key = f"{prefix}{name}"
        dest = ART_DIR / name
        tmp_dest = dest.with_suffix(".webp.tmp")
        s3.download_file(bucket, key, str(tmp_dest))
        tmp_dest.replace(dest)
        return name

    done = 0
    with ThreadPoolExecutor(max_workers=workers) as pool:
        futures = [pool.submit(download_one, name) for name in to_download]
        for fut in as_completed(futures):
            fut.result()
            done += 1
            if done % 50 == 0 or done == len(to_download):
                print(f"  Downloaded {done}/{len(to_download)}", flush=True)

    print(f"Pull complete: {done} files saved to {ART_DIR}.")
    return 0


def main() -> int:
    load_dotenv()
    parser = argparse.ArgumentParser(description="Sync Dhammapada WebP artwork with Cloudflare R2.")
    parser.add_argument("action", choices=("push", "pull"), help="Sync direction")
    parser.add_argument("--bucket", default=None, help="Override R2 bucket name")
    parser.add_argument("--prefix", default=None, help="Override R2 key prefix (e.g. dhp-art or '')")
    parser.add_argument("--dry-run", action="store_true", help="List changes without transferring")
    parser.add_argument("--force", "-F", action="store_true", help="Ignore ETag/MD5 match")
    parser.add_argument("--workers", type=int, default=12, help="Concurrent transfers (default: 12)")
    args = parser.parse_args()

    bucket, prefix = resolve_bucket_and_prefix(args.bucket, args.prefix)
    s3 = get_s3_client()
    if args.action == "push":
        return cmd_push(s3, bucket, prefix, args.dry_run, args.force, args.workers)
    return cmd_pull(s3, bucket, prefix, args.dry_run, args.force, args.workers)


if __name__ == "__main__":
    raise SystemExit(main())
