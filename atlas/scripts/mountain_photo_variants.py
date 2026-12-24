#!/usr/bin/env python3
"""Build deterministic responsive derivatives for the researched mountain masters."""

from __future__ import annotations

import hashlib
import json
import math
import os
import re
import shutil
import tempfile
from pathlib import Path
from statistics import mean

from PIL import Image, __version__ as pillow_version, features

TARGET_WIDTHS = (480, 768, 1200)
FORMATS = ("avif", "webp", "jpeg")
METADATA_FIELDS = (
    "src", "alt", "caption", "author", "originalTitle", "sourceUrl",
    "license", "licenseUrl", "modification",
)


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def percentile(values: list[int], fraction: float) -> int:
    ordered = sorted(values)
    return ordered[max(0, math.ceil(fraction * len(ordered)) - 1)]


def stats(files: list[dict]) -> dict:
    sizes = [item["bytes"] for item in files]
    return {
        "count": len(sizes),
        "totalBytes": sum(sizes),
        "meanBytes": round(mean(sizes)) if sizes else 0,
        "p50Bytes": percentile(sizes, 0.50) if sizes else 0,
        "p95Bytes": percentile(sizes, 0.95) if sizes else 0,
        "maxBytes": max(sizes, default=0),
        "largestFile": max(files, key=lambda item: item["bytes"])["src"] if files else "",
    }


def _load_sources(source_dir: Path, metadata_path: Path) -> list[tuple[str, dict, Path]]:
    source_data = json.loads(metadata_path.read_text(encoding="utf-8"))
    if not isinstance(source_data, dict) or not source_data:
        raise ValueError("Mountain enrichment metadata must be a non-empty object")

    entries = []
    seen = set()
    for mountain_id, mountain in source_data.items():
        if not re.fullmatch(r"m\d{3}", mountain_id) or not isinstance(mountain, dict):
            raise ValueError(f"Invalid mountain metadata entry: {mountain_id}")
        photos = mountain.get("photos")
        if not isinstance(photos, list):
            raise ValueError(f"Missing photos array for {mountain_id}")
        for photo in photos:
            if not isinstance(photo, dict) or any(key not in photo for key in METADATA_FIELDS):
                raise ValueError(f"Incomplete photo metadata for {mountain_id}")
            src = photo["src"]
            if not isinstance(src, str) or not re.fullmatch(r"photos/mountains/research/m\d{3}-\d{2}\.webp", src):
                raise ValueError(f"Unsafe or unexpected source path: {src!r}")
            if src in seen:
                raise ValueError(f"Duplicate photo metadata path: {src}")
            seen.add(src)
            source = source_dir / Path(src).name
            if not source.is_file():
                raise ValueError(f"Missing research-photo master: {source}")
            entries.append((src, dict(photo), source))

    masters = {path.name for path in source_dir.glob("*.webp") if path.is_file()}
    expected = {Path(src).name for src in seen}
    if masters != expected:
        missing = sorted(expected - masters)
        unlisted = sorted(masters - expected)
        raise ValueError(f"Photo masters and metadata differ; missing={missing}, unlisted={unlisted}")
    if not entries:
        raise ValueError("No research-photo masters found")
    return sorted(entries, key=lambda item: item[0])


def _open_checked(path: Path) -> Image.Image:
    with Image.open(path) as image:
        if image.format != "WEBP":
            raise ValueError(f"Expected WebP master: {path}")
        info = {str(key).lower(): value for key, value in image.info.items()}
        for key, label in (("icc_profile", "ICC colour profile"), ("exif", "EXIF"), ("xmp", "XMP"), ("iptc", "IPTC")):
            if info.get(key):
                raise ValueError(f"Unsupported embedded {label} in {path}")
        try:
            if image.getexif():
                raise ValueError(f"Unsupported EXIF metadata in {path}")
        except (AttributeError, OSError) as exc:
            raise ValueError(f"Could not validate EXIF metadata in {path}: {exc}") from exc
        if image.mode != "RGB":
            raise ValueError(f"Expected opaque RGB image without alpha: {path} has mode {image.mode}")
        image.load()
        return image.copy()


def _save_variant(image: Image.Image, target: Path, fmt: str) -> None:
    if fmt == "avif":
        image.save(target, format="AVIF", quality=55, speed=6, subsampling="4:2:0")
    elif fmt == "webp":
        image.save(target, format="WEBP", quality=85, method=6)
    else:
        image.save(target, format="JPEG", quality=85, subsampling=2, optimize=True, progressive=True)


def _build_into(entries: list[tuple[str, dict, Path]], output_dir: Path) -> dict:
    output_dir.mkdir(parents=True, exist_ok=True)
    photos = []
    source_files = []
    variant_files = []

    for photo_index, (src, metadata, source_path) in enumerate(entries, start=1):
        image = _open_checked(source_path)
        master = {
            "src": src,
            "width": image.width,
            "height": image.height,
            "bytes": source_path.stat().st_size,
            "sha256": sha256(source_path),
        }
        source_files.append({"src": src, "bytes": master["bytes"]})
        widths = sorted({min(requested, image.width) for requested in TARGET_WIDTHS})
        variants = []
        for width in widths:
            height = max(1, round(image.height * width / image.width))
            resized = image if (width, height) == image.size else image.resize((width, height), Image.Resampling.LANCZOS)
            for fmt in FORMATS:
                suffix = "jpg" if fmt == "jpeg" else fmt
                name = f"{Path(src).stem}-{width}.{suffix}"
                target = output_dir / name
                _save_variant(resized, target, fmt)
                record = {
                    "src": f"photos/mountains/research/variants/{name}",
                    "format": fmt,
                    "width": resized.width,
                    "height": resized.height,
                    "bytes": target.stat().st_size,
                    "sha256": sha256(target),
                    "quality": {"avif": 55, "webp": 85, "jpeg": 85}[fmt],
                }
                variants.append(record)
                variant_files.append(record)
        photos.append({"source": metadata, "master": master, "variants": variants})
        if photo_index % 25 == 0:
            print(f"Processed {photo_index}/{len(entries)} mountain photos", flush=True)

    by_format = {fmt: stats([item for item in variant_files if item["format"] == fmt]) for fmt in FORMATS}
    manifest = {
        "schemaVersion": 1,
        "encoder": {
            "pillow": pillow_version,
            "libavif": features.version("avif"),
            "libwebp": features.version("webp"),
            "settings": {
                "resampler": "LANCZOS",
                "avif": {"quality": 55, "speed": 6, "subsampling": "4:2:0"},
                "webp": {"quality": 85, "method": 6},
                "jpeg": {"quality": 85, "subsampling": "4:2:0", "optimize": True, "progressive": True},
                "widths": list(TARGET_WIDTHS),
            },
        },
        "totals": {
            "sourcePhotos": len(source_files),
            "sourceBytes": sum(item["bytes"] for item in source_files),
            "variantFiles": len(variant_files),
            "variantBytes": sum(item["bytes"] for item in variant_files),
            "variants": stats(variant_files),
            "byFormat": by_format,
        },
        "photos": photos,
    }
    (output_dir / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    return manifest


def build_variants(source_dir: Path, metadata_path: Path, output_dir: Path) -> dict:
    """Validate all masters, then atomically replace only the generated variants directory."""
    source_dir = Path(source_dir)
    metadata_path = Path(metadata_path)
    output_dir = Path(output_dir)
    entries = _load_sources(source_dir, metadata_path)
    output_dir.parent.mkdir(parents=True, exist_ok=True)
    staging = Path(tempfile.mkdtemp(prefix=f".{output_dir.name}-", dir=output_dir.parent))
    try:
        manifest = _build_into(entries, staging)
        if output_dir.exists():
            shutil.rmtree(output_dir)
        os.replace(staging, output_dir)
        return manifest
    except Exception:
        shutil.rmtree(staging, ignore_errors=True)
        raise


def write_width_index(manifest: dict, path: Path) -> None:
    widths = {
        Path(photo["source"]["src"]).name: [variant["width"] for variant in photo["variants"] if variant["format"] == "webp"]
        for photo in manifest["photos"]
    }
    Path(path).write_text(json.dumps(widths, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def main() -> None:
    atlas_dir = Path(__file__).resolve().parents[1]
    manifest = build_variants(
        atlas_dir / "public/photos/mountains/research",
        atlas_dir / "src/mountain-enrichment.json",
        atlas_dir / "public/photos/mountains/research/variants",
    )
    write_width_index(manifest, atlas_dir / "src/mountain-photo-variant-widths.json")
    totals = manifest["totals"]
    print(
        f"Built {totals['variantFiles']} mountain-photo variants from {totals['sourcePhotos']} masters; "
        f"{totals['variantBytes']:,} bytes; Pillow {manifest['encoder']['pillow']}, "
        f"AVIF {manifest['encoder']['libavif']}, WebP {manifest['encoder']['libwebp']}"
    )


if __name__ == "__main__":
    main()
