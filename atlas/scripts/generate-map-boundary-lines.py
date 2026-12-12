#!/usr/bin/env python3
"""Derive single-draw internal map boundaries from existing polygon assets.

Run from atlas/: python3 scripts/generate-map-boundary-lines.py [--check]
Requires Shapely 2.2.0. No geometry is added or fetched: shared edges are
noded/dissolved from the checked-in prefecture and 1868 polygon datasets.
"""
import argparse
import json
from pathlib import Path

from shapely import line_merge, make_valid, union_all
from shapely.geometry import LineString, MultiLineString, mapping
from shapely.geometry import shape

ROOT = Path(__file__).resolve().parents[1]


def polygon_parts(geometry):
    if geometry.geom_type == 'Polygon':
        return [geometry]
    if hasattr(geometry, 'geoms'):
        return [part for child in geometry.geoms for part in polygon_parts(child)]
    return []


def line_parts(geometry):
    if geometry.geom_type == 'LineString':
        return [geometry]
    if hasattr(geometry, 'geoms'):
        return [line for child in geometry.geoms for line in line_parts(child)]
    return []


def canonical_line(line):
    coords = tuple((float(x), float(y)) for x, y, *_ in line.coords)
    reverse = tuple(reversed(coords))
    return min(coords, reverse)


def unique_inner_edges(features):
    polygons = []
    for feature in features:
        geometry = shape(feature['geometry'])
        repaired = make_valid(geometry) if not geometry.is_valid else geometry
        polygons.extend(polygon_parts(repaired))
    assert polygons, 'No valid polygon geometry'
    edge_network = union_all([polygon.boundary for polygon in polygons])
    coast = union_all(polygons).boundary
    interior = line_merge(edge_network.difference(coast))
    lines = sorted((canonical_line(line) for line in line_parts(interior)), key=lambda points: points)
    assert lines and sum(LineString(line).length for line in lines) > 0
    geometry = MultiLineString(lines) if len(lines) > 1 else LineString(lines[0])
    # The dissolved network contains each exact shared edge once, and excludes
    # the aggregate exterior so the map's single shared coastline owns that line.
    assert geometry.geom_type in ('LineString', 'MultiLineString')
    return geometry


def collection(features, source):
    geometry = unique_inner_edges(features)
    return {
        'type': 'FeatureCollection',
        'features': [{
            'type': 'Feature',
            'properties': {'derivedFrom': source, 'role': 'single-draw-internal-boundaries'},
            'geometry': mapping(geometry),
        }],
    }


def write_or_check(target, value, check):
    text = json.dumps(value, ensure_ascii=False, separators=(',', ':')) + '\n'
    if check:
        assert target.read_text(encoding='utf8') == text, f'{target.relative_to(ROOT)} is stale'
    else:
        target.write_text(text, encoding='utf8')
    feature = value['features'][0]
    geometry = shape(feature['geometry'])
    print(f'{target.relative_to(ROOT)}: {geometry.geom_type}, {len(line_parts(geometry))} paths, {geometry.length:.6f} coordinate units')


def read_collection(path):
    value = json.loads(path.read_text(encoding='utf8'))
    assert value.get('type') == 'FeatureCollection' and value.get('features')
    return value['features']


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()

    prefectures = []
    for code in range(1, 48):
        path = ROOT / 'public' / 'prefecture-boundaries' / f'{code:02d}.json'
        feature = json.loads(path.read_text(encoding='utf8'))
        assert feature.get('type') == 'Feature' and feature.get('properties', {}).get('code') == f'{code:02d}'
        prefectures.append(feature)
    province_features = read_collection(ROOT / 'public/history-data/provinces-1868-dissolved.geojson')

    write_or_check(ROOT / 'public/prefecture-boundaries/internal-borders.geojson',
                   collection(prefectures, 'MLIT N03 2019 prefecture polygons in public/prefecture-boundaries/*.json'), args.check)
    write_or_check(ROOT / 'public/history-data/provinces-1868-internal-borders.geojson',
                   collection(province_features, 'provinces-1868-dissolved.geojson'), args.check)


if __name__ == '__main__':
    main()
