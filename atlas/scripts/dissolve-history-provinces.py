#!/usr/bin/env python3
"""Dissolve duplicate 1868 province names in the existing History Omakase data.

Run from atlas/: python3 scripts/dissolve-history-provinces.py
Requires Shapely 2.2.0. Only the two groups with duplicate kuni68 names are
repaired/unioned; other source features are left unchanged. Non-polygon
remnants of make_valid are discarded; no new geographic sources are used.
"""
import json
from collections import defaultdict
from pathlib import Path
from shapely import make_valid, union_all
from shapely.geometry import shape, mapping, MultiPolygon

source = Path('public/history-data/provinces-1868.geojson')
target = Path('public/history-data/provinces-1868-dissolved.geojson')
data = json.loads(source.read_text(encoding='utf8'))
groups = defaultdict(list)
for feature in data['features']:
    props = feature['properties']
    groups[props.get('kuni68') or props.get('kuni')].append(feature)
assert set(name for name, features in groups.items() if len(features) > 1) == {'陸奥', '出羽'}


def polygon_parts(geometry):
    if geometry.geom_type == 'Polygon':
        return [geometry]
    if hasattr(geometry, 'geoms'):
        return [part for child in geometry.geoms for part in polygon_parts(child)]
    return []


features = []
for name, group in groups.items():
    if len(group) == 1:
        features.append(group[0])
        continue
    parts = []
    for feature in group:
        original = shape(feature['geometry'])
        repaired = make_valid(original) if not original.is_valid else original
        parts.extend(polygon_parts(repaired))
    dissolved = union_all(parts)
    polys = polygon_parts(dissolved)
    result = polys[0] if len(polys) == 1 else MultiPolygon(polys)
    assert result.is_valid and not result.is_empty
    assert abs(result.area - sum(shape(f['geometry']).area for f in group)) < 1e-6
    features.append({'type': 'Feature', 'properties': {'kuni68': name}, 'geometry': mapping(result)})
assert len(features) == 68
out = {'type': 'FeatureCollection', 'features': features}
target.write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf8')
print(f'{source}: {len(data["features"])} features -> {target}: {len(features)} provinces')
