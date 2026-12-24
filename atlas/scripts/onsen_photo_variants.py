#!/usr/bin/env python3
"""Build small directory-card WebP thumbnails while preserving licensed masters."""

from __future__ import annotations

import hashlib
import json
import os
import shutil
import tempfile
from pathlib import Path, PurePosixPath

from PIL import Image, __version__ as pillow_version

TARGET_WIDTH = 320
QUALITY = 82


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def build_variants(source_root: Path, metadata_path: Path, output_dir: Path) -> dict:
    source_root, metadata_path, output_dir = map(Path, (source_root, metadata_path, output_dir))
    entries = json.loads(metadata_path.read_text(encoding="utf-8"))
    if not isinstance(entries, list) or not entries:
        raise ValueError("Onsen photo metadata must be a non-empty list")

    checked = []
    seen = set()
    for photo in entries:
        src = photo.get("src") if isinstance(photo, dict) else None
        relative = PurePosixPath(src) if isinstance(src, str) else None
        if (relative is None or relative.is_absolute() or len(relative.parts) != 2
                or relative.parts[0] != "photos" or relative.suffix.lower() != ".webp"):
            raise ValueError(f"Unsafe or unexpected onsen-photo path: {src!r}")
        if src in seen:
            raise ValueError(f"Duplicate onsen-photo metadata path: {src}")
        seen.add(src)
        source = source_root.joinpath(*relative.parts)
        if not source.is_file():
            raise ValueError(f"Missing onsen-photo master: {source}")
        with Image.open(source) as original:
            if original.format != "WEBP" or original.mode != "RGB":
                raise ValueError(f"Expected opaque RGB WebP master: {source}")
            original.load()
            image = original.copy()
        checked.append((photo, src, source, image))

    output_dir.parent.mkdir(parents=True, exist_ok=True)
    staging = Path(tempfile.mkdtemp(prefix=f".{output_dir.name}-", dir=output_dir.parent))
    try:
        photos = []
        source_bytes = 0
        variant_bytes = 0
        for photo, src, source, image in checked:
            width = min(TARGET_WIDTH, image.width)
            height = max(1, round(image.height * width / image.width))
            thumbnail = image if image.size == (width, height) else image.resize((width, height), Image.Resampling.LANCZOS)
            name = f"{PurePosixPath(src).stem}-{width}.webp"
            target = staging / name
            thumbnail.save(target, format="WEBP", quality=QUALITY, method=6)
            source_size, thumbnail_size = source.stat().st_size, target.stat().st_size
            source_bytes += source_size
            variant_bytes += thumbnail_size
            photos.append({
                "source": photo,
                "master": {"src": src, "width": image.width, "height": image.height,
                           "bytes": source_size, "sha256": sha256(source)},
                "thumbnail": {"src": f"photos/onsen-thumbnails/{name}", "width": width,
                              "height": height, "bytes": thumbnail_size,
                              "sha256": sha256(target), "format": "webp", "quality": QUALITY},
            })

        manifest = {
            "schemaVersion": 1,
            "encoder": {"pillow": pillow_version, "format": "webp", "quality": QUALITY,
                        "method": 6, "resampler": "LANCZOS", "targetWidth": TARGET_WIDTH},
            "totals": {"sourcePhotos": len(photos), "sourceBytes": source_bytes,
                       "variantFiles": len(photos), "variantBytes": variant_bytes},
            "photos": photos,
        }
        (staging / "manifest.json").write_text(
            json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )
        if output_dir.exists():
            shutil.rmtree(output_dir)
        os.replace(staging, output_dir)
        return manifest
    except Exception:
        shutil.rmtree(staging, ignore_errors=True)
        raise


def main() -> None:
    atlas_dir = Path(__file__).resolve().parents[1]
    manifest = build_variants(
        atlas_dir / "public",
        atlas_dir / "src/onsen-photos.json",
        atlas_dir / "public/photos/onsen-thumbnails",
    )
    totals = manifest["totals"]
    ratio = (1 - totals["variantBytes"] / totals["sourceBytes"]) * 100
    print(f"Built {totals['variantFiles']} onsen thumbnails; {totals['variantBytes']:,} B from "
          f"{totals['sourceBytes']:,} B masters ({ratio:.1f}% smaller); Pillow {pillow_version}")


if __name__ == "__main__":
    main()
