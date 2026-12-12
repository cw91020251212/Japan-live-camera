#!/usr/bin/env python3
"""Build map-only linework from the checked-in administrative polygon sources.

The 2019 MLIT prefecture polygons are the shared contemporary base coastline.
For each historical layer, only line segments shared by two distinct source
regions are emitted as internal boundaries; single-use coast segments are never
mistaken for historical borders. No source polygons or attribution are changed.
"""
from __future__ import annotations
import argparse
import glob
import json
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "public"
HISTORY = PUBLIC / "history-data"
PREFECTURES = PUBLIC / "prefecture-boundaries"


def load_feature(path: Path) -> dict:
    data = json.loads(path.read_text(encoding="utf-8"))
    if data.get("type") == "Feature":
        return data
    raise ValueError(f"Expected a Feature: {path}")


def load_collection(path: Path) -> list[dict]:
    data = json.loads(path.read_text(encoding="utf-8"))
    if data.get("type") != "FeatureCollection" or not data.get("features"):
        raise ValueError(f"Expected a nonempty FeatureCollection: {path}")
    return data["features"]


def rings(geometry: dict):
    kind, coordinates = geometry["type"], geometry["coordinates"]
    polygons = [coordinates] if kind == "Polygon" else coordinates
    if kind not in ("Polygon", "MultiPolygon"):
        raise ValueError(f"Unsupported polygon type: {kind}")
    for polygon in polygons:
        for ring in polygon:
            yield ring


def edge_owners(features: list[dict]) -> dict[tuple, set[int]]:
    owners: dict[tuple, set[int]] = defaultdict(set)
    for feature_index, feature in enumerate(features):
        for ring in rings(feature["geometry"]):
            for a, b in zip(ring, ring[1:]):
                a, b = tuple(a[:2]), tuple(b[:2])
                if a == b:
                    continue
                edge = (a, b) if a < b else (b, a)
                owners[edge].add(feature_index)
    return owners


def merged_paths(edges: list[tuple]) -> list[list[list[float]]]:
    """Deterministically merge adjacent exact source segments into line paths."""
    remaining = set(edges)
    adjacency: dict[tuple, set[tuple]] = defaultdict(set)
    for a, b in edges:
        adjacency[a].add(b)
        adjacency[b].add(a)

    def key(a, b):
        return (a, b) if a < b else (b, a)

    paths: list[list[list[float]]] = []

    def walk(start, nxt):
        path = [start]
        previous, current = start, nxt
        while True:
            edge = key(previous, current)
            if edge not in remaining:
                break
            remaining.remove(edge)
            path.append(current)
            if len(adjacency[current]) != 2:
                break
            choices = sorted(n for n in adjacency[current]
                             if key(current, n) in remaining and n != previous)
            if not choices:
                break
            previous, current = current, choices[0]
        rounded = [[round(float(x), 7), round(float(y), 7)] for x, y in path]
        reverse = list(reversed(rounded))
        paths.append(min(rounded, reverse))

    for node in sorted(v for v, neighbours in adjacency.items() if len(neighbours) != 2):
        for neighbour in sorted(adjacency[node]):
            if key(node, neighbour) in remaining:
                walk(node, neighbour)
    for a, b in sorted(remaining):
        if (a, b) in remaining:
            walk(a, b)
    paths.sort(key=lambda path: tuple(tuple(point) for point in path))
    return paths


def as_feature(paths: list[list[list[float]]], properties: dict) -> dict:
    if not paths:
        raise ValueError(f"No linework for {properties}")
    return {
        "type": "Feature",
        "properties": properties,
        "geometry": {"type": "MultiLineString", "coordinates": paths},
    }


def collection_text(features: list[dict]) -> str:
    return json.dumps({"type": "FeatureCollection", "features": features},
                      ensure_ascii=False, separators=(",", ":")) + "\n"


def derive_internal(collection_path: Path, year: str, expected: int) -> str:
    features = load_collection(collection_path)
    if len(features) != expected:
        raise ValueError(f"{collection_path}: expected {expected} regions, got {len(features)}")
    owners = edge_owners(features)
    shared = [edge for edge, regions in owners.items() if len(regions) > 1]
    paths = merged_paths(shared)
    return collection_text([as_feature(paths, {
        "role": "internal-boundaries-only",
        "slice": year,
        "source": collection_path.name,
        "edgeRule": "exact source segments present in at least two different source regions",
    })])


def build_outputs() -> dict[Path, str]:
    outputs: dict[Path, str] = {}
    coast_features = [load_feature(PREFECTURES / f"{code:02d}.json") for code in range(1, 48)]
    if len(coast_features) != 47:
        raise ValueError("The current common base must contain exactly 47 prefectures")
    for feature in coast_features:
        props = feature.get("properties", {})
        if props.get("sourceDate") != "2019-01-01" or props.get("license") != "CC-BY-4.0":
            raise ValueError(f"Unexpected common-base provenance: {props}")
    coast_owners = edge_owners(coast_features)
    coastlines = []
    for key, codes in (("mainland", set(range(46))), ("okinawa", {46})):
        segments = [edge for edge, owners in coast_owners.items()
                    if len(owners) == 1 and next(iter(owners)) in codes]
        paths = merged_paths(segments)
        coastlines.append(as_feature(paths, {
            "role": "shared-modern-coastline",
            "layout": key,
            "source": "MLIT N03 prefecture polygons",
            "sourceDate": "2019-01-01",
            "license": "CC-BY-4.0",
            "credit": "「国土数値情報（行政区域データ）」（国土交通省、2019年1月1日時点）を加工して作成",
            "edgeRule": "source coastline segments not shared by two prefectures",
        }))
    outputs[PREFECTURES / "coastline-2019.geojson"] = collection_text(coastlines)

    slices = (
        ("1868", HISTORY / "provinces-1868.geojson", 73),
        ("1920", HISTORY / "prefectures-1920.geojson", 47),
        ("1950", HISTORY / "prefectures-1950.geojson", 47),
        ("2000", HISTORY / "prefectures-2000.geojson", 47),
    )
    for year, path, expected in slices:
        outputs[HISTORY / f"internal-borders-{year}.geojson"] = derive_internal(path, year, expected)
    return outputs


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="verify outputs without writing")
    args = parser.parse_args()
    outputs = build_outputs()
    for target, text in outputs.items():
        if args.check:
            if not target.exists() or target.read_text(encoding="utf-8") != text:
                raise SystemExit(f"Generated linework differs: {target}")
        else:
            target.write_text(text, encoding="utf-8")
        features = json.loads(text)["features"]
        coordinates = sum(len(line) for feature in features for line in feature["geometry"]["coordinates"])
        print(f"{target.relative_to(ROOT)}: {len(features[0]['geometry']['coordinates']):,} paths, {coordinates:,} coordinates, {target.stat().st_size if target.exists() else len(text):,} bytes")


if __name__ == "__main__":
    main()
