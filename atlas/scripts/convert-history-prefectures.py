#!/usr/bin/env python3
"""Convert CODH's low-resolution prefecture TopoJSON slices to GeoJSON.

Source snapshots (all Japan-wide, 47 valid prefecture codes):
  1920-01-01 https://geoshape.ex.nii.ac.jp/city/topojson/19200101/jp_pref.l.topojson
  1950-10-01 https://geoshape.ex.nii.ac.jp/city/topojson/19501001/jp_pref.l.topojson
  2000-10-01 https://geoshape.ex.nii.ac.jp/city/topojson/20001001/jp_pref.l.topojson

CODH's embedded metadata attributes the geometry to Japan MLIT's National Land
Numerical Information (N03, Administrative Area Data), marks the processed files
CC BY-SA 4.0, and records the actual issue date. Obtain the source snapshots into
--source-dir with filenames {year}.topojson before running this converter.
The output preserves the source's already-low-resolution geometry; it does not
interpolate between dates or claim survey-grade historical boundaries.
"""
from __future__ import annotations
import argparse
import json
from pathlib import Path

YEARS = {
    "1920": ("1920-01-01", "https://geoshape.ex.nii.ac.jp/city/topojson/19200101/jp_pref.l.topojson"),
    "1950": ("1950-10-01", "https://geoshape.ex.nii.ac.jp/city/topojson/19501001/jp_pref.l.topojson"),
    "2000": ("2000-10-01", "https://geoshape.ex.nii.ac.jp/city/topojson/20001001/jp_pref.l.topojson"),
}
EXPECTED_CODES = {f"{n:02d}" for n in range(1, 48)}


def decode_arc(topology, arc_index):
    arcs = topology["arcs"]
    points = arcs[~arc_index] if arc_index < 0 else arcs[arc_index]
    scale = topology["transform"]["scale"]
    translate = topology["transform"]["translate"]
    x = y = 0
    out = []
    for dx, dy, *rest in points:
        x += dx
        y += dy
        # Six decimals retain more precision than the source's quantization
        # (roughly 2–3 m) while avoiding noisy binary-float output.
        out.append([round(x * scale[0] + translate[0], 6), round(y * scale[1] + translate[1], 6)])
    return list(reversed(out)) if arc_index < 0 else out


def decode_ring(topology, refs):
    ring = []
    for ref in refs:
        arc = decode_arc(topology, ref)
        if ring and arc and ring[-1] == arc[0]:
            ring.extend(arc[1:])
        else:
            ring.extend(arc)
    # The low-resolution source can contain collapsed islands or seams. They
    # cannot describe an area and must not be emitted as invalid GeoJSON rings.
    if len(ring) < 4 or ring[0] != ring[-1] or len(set(map(tuple, ring))) < 3:
        return None
    return ring


def convert_one(year, source_dir, output_dir):
    day, _url = YEARS[year]
    path = source_dir / f"{year}.topojson"
    with path.open(encoding="utf-8") as handle:
        topo = json.load(handle)
    meta = topo.get("metadata", {})
    if meta.get("dc:issued") != day:
        raise ValueError(f"{path}: issue date {meta.get('dc:issued')!r}, expected {day}")
    if meta.get("cc:license") != "http://creativecommons.org/licenses/by-sa/4.0/":
        raise ValueError(f"{path}: unexpected embedded license {meta.get('cc:license')!r}")
    if "N03-" not in meta.get("dc:source", ""):
        raise ValueError(f"{path}: missing N03 source metadata")
    geometries = topo["objects"]["pref"]["geometries"]
    features = []
    seen = set()
    dropped_outer_rings = dropped_holes = 0
    for geom in geometries:
        props = geom.get("properties") or {}
        code, name = props.get("N03_007"), props.get("N03_001")
        # Some CODH/N03 snapshots contain one null-property record that is not a prefecture.
        if not name or not code:
            continue
        if code in seen:
            raise ValueError(f"{path}: duplicate valid prefecture code {code}")
        if code not in EXPECTED_CODES:
            raise ValueError(f"{path}: unexpected prefecture code {code}")
        if geom.get("type") != "MultiPolygon":
            raise ValueError(f"{path}: {code} geometry is not MultiPolygon")
        polygons = []
        for polygon in geom.get("arcs", []):
            rings = [decode_ring(topo, ring) for ring in polygon]
            if not rings or rings[0] is None:
                dropped_outer_rings += 1
                continue
            holes = [ring for ring in rings[1:] if ring is not None]
            dropped_holes += len(rings) - 1 - len(holes)
            polygons.append([rings[0], *holes])
        if not polygons:
            raise ValueError(f"{path}: empty geometry for {code} {name}")
        seen.add(code)
        features.append({
            "type": "Feature",
            "properties": {"code": code, "name": name, "dataDate": day},
            "geometry": {"type": "MultiPolygon", "coordinates": polygons},
        })
    if seen != EXPECTED_CODES:
        raise ValueError(f"{path}: prefecture codes missing={sorted(EXPECTED_CODES-seen)}, extra={sorted(seen-EXPECTED_CODES)}")
    features.sort(key=lambda feature: feature["properties"]["code"])
    collection = {"type": "FeatureCollection", "features": features}
    output_dir.mkdir(parents=True, exist_ok=True)
    out = output_dir / f"prefectures-{year}.geojson"
    with out.open("w", encoding="utf-8") as handle:
        json.dump(collection, handle, ensure_ascii=False, separators=(",", ":"))
        handle.write("\n")
    print(f"{year}: {day}; {len(features)} prefectures; dropped degenerate outer rings={dropped_outer_rings}, holes={dropped_holes}; {out.stat().st_size:,} bytes -> {out}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-dir", type=Path, required=True,
                        help="directory containing 1920.topojson, 1950.topojson, and 2000.topojson")
    parser.add_argument("--output-dir", type=Path,
                        default=Path(__file__).resolve().parents[1] / "public" / "history-data")
    args = parser.parse_args()
    for year in YEARS:
        convert_one(year, args.source_dir, args.output_dir)


if __name__ == "__main__":
    main()
