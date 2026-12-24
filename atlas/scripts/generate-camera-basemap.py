#!/usr/bin/env python3
"""Build src/camera-land.json offline from the 47 checked-in live boundaries.

Dependencies: shapely==2.2.0, pyproj==3.8.0, numpy.
--check regenerates in memory, validates geoprobes, and compares bytes; writes nothing.
"""
import argparse
from collections import Counter, defaultdict
import gzip
import hashlib
import json
import math
from pathlib import Path

import numpy as np
import pyproj
import shapely
from shapely.geometry import LineString, MultiPolygon, Point, Polygon, mapping, shape

ROOT = Path(__file__).resolve().parents[1]
TARGET = ROOT / 'src/camera-land.json'
TOLERANCE_M = 4000
MIN_COMPONENT_AREA_M2 = 2_000_000
DECIMALS = 6
# Equivalent coordinates may differ by one last-place rounding unit (~0.12 m).
MAX_COORDINATE_DRIFT_DEGREES = 1.1e-6
FWD = pyproj.Transformer.from_crs('EPSG:4326', 'EPSG:3857', always_xy=True)
INV = pyproj.Transformer.from_crs('EPSG:3857', 'EPSG:4326', always_xy=True)
# Interior geographic probes from the existing live-boundary validation, with
# added island-chain probes. They retain source land, never fabricate land.
PROBES = {
    '01': [(141.35, 43.06), (141.21, 45.18), (141.04, 45.30)],
    '07': [(140.4747, 37.7608), (140.3839, 37.4005), (139.9297, 37.4948),
           (140.8877, 37.0505)],
    '13': [(139.6917, 35.6895), (139.39, 34.75), (139.79, 33.10),
           (142.209577, 27.070906), (153.98, 24.29)],
    '15': [(138.43, 38.02)],
    '32': [(133.30, 36.20)],
    '42': [(129.29, 34.20), (129.70, 33.75), (128.84, 32.70)],
    '46': [(130.56, 31.60), (130.99, 30.62), (130.53, 30.35),
           (129.50, 28.37), (128.97, 27.77), (128.44, 27.05)],
    '47': [(127.68, 26.21), (125.28, 24.80), (124.16, 24.34),
           (123.78, 24.34), (122.99, 24.46), (131.24, 25.85)],
}


def project(g):
    return shapely.transform(g, FWD.transform, interleaved=False)


def parts(g):
    return list(g.geoms) if isinstance(g, MultiPolygon) else [g]


def multi(gs):
    return gs[0] if len(gs) == 1 else MultiPolygon(gs)


def coastal_simplify(p, tolerance, frozen, points):
    def ring(r):
        coords = list(r.coords)[:-1]
        stops = {i for i, xy in enumerate(coords) if xy in frozen}
        # Freeze a small, unchanged source arc closest to each coastal camera.
        # This is a retention constraint, not a buffer added to the land.
        segments = [LineString([a, b]) for a, b in zip(coords, coords[1:] + coords[:1])]
        for point in points:
            if r.distance(point) <= 2 * TOLERANCE_M:
                nearest = min(range(len(segments)), key=lambda i: segments[i].distance(point))
                stops.update((nearest + d) % len(coords) for d in range(-4, 6))
        stops = sorted(stops)
        if not stops:
            # Preserve topology/at least a triangular island when simplifying
            # a closed ring that has no shared administrative edge.
            return list(Polygon(coords).simplify(tolerance, preserve_topology=True).exterior.coords)
        result = []
        for j, start in enumerate(stops):
            end = stops[(j + 1) % len(stops)]
            arc = coords[start:end + 1] if end > start else coords[start:] + coords[:end + 1]
            if len(arc) > 2:
                arc = list(LineString(arc).simplify(tolerance).coords)
            result.extend(arc[:-1])
        return result + [result[0]]
    return Polygon(ring(p.exterior), [ring(r) for r in p.interiors])


def freeze_nearby_edges(a, b, frozen):
    connector = shapely.shortest_line(a, b)
    endpoints = list(connector.coords)
    changed = False
    for geom, xy in ((a, endpoints[0]), (b, endpoints[-1])):
        point = Point(xy)
        ring = min([geom.exterior, *geom.interiors], key=lambda r: r.distance(point))
        coords = list(ring.coords)[:-1]
        segments = [LineString([x, y]) for x, y in zip(coords, coords[1:] + coords[:1])]
        nearest = min(range(len(segments)), key=lambda i: segments[i].distance(point))
        for d in range(-4, 6):
            vertex = coords[(nearest + d) % len(coords)]
            if vertex not in frozen:
                changed = True
            frozen.add(vertex)
    return changed


def quantize(g):
    ll = shapely.transform(g, INV.transform, interleaved=False)
    digits = 7 if g.area < 100 else DECIMALS
    return shapely.transform(ll, lambda x, y: (x.round(digits), y.round(digits)), interleaved=False)


def _compare_coordinates(expected, generated, path):
    if isinstance(expected, list) or isinstance(generated, list):
        if not isinstance(expected, list) or not isinstance(generated, list) or len(expected) != len(generated):
            raise ValueError(f'{path} coordinate structure differs')
        return max((_compare_coordinates(a, b, f'{path}[{i}]')
                    for i, (a, b) in enumerate(zip(expected, generated))), default=0.0)
    if (isinstance(expected, (int, float)) and not isinstance(expected, bool)
            and isinstance(generated, (int, float)) and not isinstance(generated, bool)):
        if not math.isfinite(expected) or not math.isfinite(generated):
            raise ValueError(f'{path} contains a non-finite coordinate')
        drift = abs(expected - generated)
        if drift > MAX_COORDINATE_DRIFT_DEGREES:
            raise ValueError(f'{path} drift {drift:.9g}° exceeds {MAX_COORDINATE_DRIFT_DEGREES:.1e}°')
        return drift
    if expected != generated:
        raise ValueError(f'{path} coordinate structure differs')
    return 0.0


def compare_generated_geojson(expected_text, generated_text):
    if expected_text == generated_text:
        return 0.0
    expected = json.loads(expected_text)
    generated = json.loads(generated_text)
    if not isinstance(expected, dict) or not isinstance(generated, dict):
        raise ValueError('FeatureCollection structure differs')
    if expected.keys() != generated.keys() or expected.get('type') != 'FeatureCollection' \
            or generated.get('type') != 'FeatureCollection':
        raise ValueError('FeatureCollection structure differs')
    if any(expected[key] != generated[key] for key in expected.keys() - {'features'}):
        raise ValueError('FeatureCollection metadata differs')
    expected_features, generated_features = expected.get('features'), generated.get('features')
    if not isinstance(expected_features, list) or not isinstance(generated_features, list) \
            or len(expected_features) != len(generated_features):
        raise ValueError('Feature count differs')
    max_drift = 0.0
    for i, (expected_feature, generated_feature) in enumerate(zip(expected_features, generated_features)):
        if expected_feature.keys() != generated_feature.keys():
            raise ValueError(f'features[{i}] structure differs')
        for key in expected_feature.keys() - {'geometry'}:
            if expected_feature[key] != generated_feature[key]:
                raise ValueError(f'features[{i}].{key} differs')
        expected_geometry, generated_geometry = expected_feature.get('geometry'), generated_feature.get('geometry')
        if not isinstance(expected_geometry, dict) or not isinstance(generated_geometry, dict) \
                or expected_geometry.keys() != generated_geometry.keys():
            raise ValueError(f'features[{i}].geometry structure differs')
        for key in expected_geometry.keys() - {'coordinates'}:
            if expected_geometry[key] != generated_geometry[key]:
                raise ValueError(f'features[{i}].geometry.{key} differs')
        max_drift = max(max_drift, _compare_coordinates(
            expected_geometry.get('coordinates'), generated_geometry.get('coordinates'),
            f'features[{i}].geometry.coordinates'))
    return max_drift


def color_graph(graph):
    colors = {}
    while len(colors) < len(graph):
        k = min((k for k in graph if k not in colors), key=lambda k: (
            -len({colors[n] for n in graph[k] if n in colors}), -len(graph[k]), k))
        used = {colors[n] for n in graph[k] if n in colors}
        colors[k] = next(c for c in range(6) if c not in used)
    assert all(colors[a] != colors[b] for a in graph for b in graph[a])
    return colors


def generate():
    codes = [f'{i:02d}' for i in range(1, 48)]
    raw = [(ROOT / 'public/prefecture-boundaries' / f'{code}.json').read_bytes() for code in codes]
    features = [json.loads(b) for b in raw]
    full_ll = {k: shape(f['geometry']) for k, f in zip(codes, features)}
    assert all(f['properties']['code'] == k for k, f in zip(codes, features))
    assert all(g.is_valid for g in full_ll.values())
    assert shapely.coverage_is_valid(list(full_ll.values()))
    name_to_code = {f['properties']['nameJa']: k for k, f in zip(codes, features)}
    camera_bytes = (ROOT / 'public/catalog.json').read_bytes()
    cameras = json.loads(camera_bytes)['cameras']
    probes = defaultdict(list)
    camera_count = 0
    for camera in cameras:
        code = name_to_code[camera['prefectureJa']]
        xy = (camera['longitude'], camera['latitude'])
        assert all(np.isfinite(xy)), f'Invalid camera: {camera["id"]}'
        # New cameras that are already outside source land are reported rather
        # than moving coordinates or adding a fabricated polygon around them.
        if full_ll[code].covers(Point(xy)):
            probes[code].append(xy)
            camera_count += 1
    source_outside = len(cameras) - camera_count
    for code, points in PROBES.items():
        for xy in points:
            assert full_ll[code].covers(Point(xy)), f'Source probe outside {code}: {xy}'
        probes[code].extend(points)
    full = {k: project(full_ll[k]) for k in codes}
    selected, owners, constraints, main_indices = [], [], [], {}
    total_components = sum(len(parts(g)) for g in full.values())
    for code in codes:
        components = parts(full[code])
        main = max(range(len(components)), key=lambda i: components[i].area)
        points = [project(Point(xy)) for xy in probes[code]]
        for i, p in enumerate(components):
            local = [point for point in points if p.covers(point)]
            # Keep the extreme remote Tokyo atoll at its true coordinates, even
            # though its rocks are below the ordinary area threshold.
            atoll = code == '13' and p.intersects(project(shapely.box(136.06, 20.42, 136.10, 20.44)))
            if i == main or p.area >= MIN_COMPONENT_AREA_M2 or local or atoll:
                if i == main:
                    main_indices[code] = len(selected)
                selected.append(p)
                owners.append(code)
                constraints.append(local)
    assert shapely.coverage_is_valid(selected), 'Retained source coverage invalid'
    # Joint shared-border stage; leave the coastline unchanged here. Camera
    # checks may lower the one nationwide border tolerance independently.
    border_tolerance = TOLERANCE_M
    while True:
        border_reduced = shapely.coverage_simplify(selected, border_tolerance, simplify_boundary=False)
        if all(all(g.covers(p) for p in ps) for g, ps in zip(border_reduced, constraints)):
            break
        border_tolerance /= 2
        assert border_tolerance > 0.001
    edges = Counter()
    for p in border_reduced:
        for r in [p.exterior, *p.interiors]:
            for a, b in zip(r.coords, list(r.coords)[1:]):
                edges[tuple(sorted((a, b)))] += 1
    frozen = {xy for edge, count in edges.items() if count > 1 for xy in edge}
    tolerances = np.full(len(selected), TOLERANCE_M, dtype=float)
    rounds = 0
    while True:
        # Only free coastline arcs are reduced independently. Every shared
        # segment and its endpoints remain exactly as in the joint stage.
        reduced = [coastal_simplify(g, t, frozen, ps) for g, t, ps in zip(border_reduced, tolerances, constraints)]
        final = [quantize(g) for g in reduced]
        projected_final = [project(g) for g in final]
        failed = [i for i, (g, ps) in enumerate(zip(projected_final, constraints))
                  if not g.is_valid or any(not g.covers(p) for p in ps)]
        if not failed and not shapely.coverage_is_valid(final):
            invalid = shapely.coverage_invalid_edges(final)
            failed = [i for i, g in enumerate(invalid) if not g.is_empty]
            overlap_indices = set(failed)
            freeze_changed = False
            for i in failed:
                for j, candidate in enumerate(projected_final):
                    if i != j and candidate.intersection(projected_final[i]).area > 0:
                        overlap_indices.add(j)
                        freeze_changed = freeze_nearby_edges(
                            border_reduced[i], border_reduced[j], frozen) or freeze_changed
            failed = sorted(overlap_indices)
            if freeze_changed:
                rounds += 1
                assert rounds <= 24, 'Cannot preserve camera/probe containment after quantization'
                continue
        if not failed:
            break
        rounds += 1
        assert rounds <= 24, 'Cannot preserve camera/probe containment after quantization'
        for i in failed:
            tolerances[i] = tolerances[i] / 2 if tolerances[i] > 0.01 else 0
    assert all(g.is_valid and not g.is_empty for g in final)
    assert shapely.coverage_is_valid(final), 'Rounded coverage invalid'
    by_code = {k: multi([g for g, owner in zip(final, owners) if owner == k]) for k in codes}
    retained_m = {k: multi([g for g, owner in zip(selected, owners) if owner == k]) for k in codes}
    graph = {k: set() for k in codes}
    shared = []
    for i, a in enumerate(codes):
        for b in codes[i + 1:]:
            ga, gb = retained_m[a], retained_m[b]
            length = ga.boundary.intersection(gb.boundary).length
            if length > 1 or ga.distance(gb) <= 1500:
                graph[a].add(b)
                graph[b].add(a)
            if length > 1:
                shared.append((a, b))
                assert by_code[a].boundary.intersection(by_code[b].boundary).length > 0, f'Lost shared edge {a}/{b}'
    colors = color_graph(graph)
    output = []
    for code in codes:
        idx = main_indices[code]
        main_drawn = projected_final[idx]
        assert main_drawn.area == max(project(g).area for g in parts(by_code[code]))
        pole = shapely.maximum_inscribed_circle(main_drawn, tolerance=20)
        anchor = [round(v, DECIMALS) for v in INV.transform(*pole.coords[0])]
        point = project(Point(anchor))
        main_full = selected[idx]
        assert main_drawn.contains(point) and main_full.contains(point)
        # Distance to every exterior/hole segment is the exact inscribed-circle
        # lower bound at this rounded anchor. Floor and reserve two metres.
        clear_m = max(0, int(min(main_drawn.boundary.distance(point), main_full.boundary.distance(point))) - 2)
        assert clear_m > 0
        assert main_drawn.covers(point.buffer(clear_m)) and main_full.covers(point.buffer(clear_m))
        output.append({'type': 'Feature', 'properties': {
            'code': code, 'anchor': anchor, 'clearM': clear_m, 'color': colors[code]},
            'geometry': mapping(by_code[code])})
    for code, ps in probes.items():
        assert all(by_code[code].covers(Point(xy)) for xy in ps), f'Output probe outside {code}'
    assert by_code['13'].intersects(shapely.box(136.06, 20.42, 136.10, 20.44))
    assert not by_code['47'].covers(Point(129.50, 28.37))
    assert not by_code['07'].covers(Point(139.767, 35.681))
    text = json.dumps({'type': 'FeatureCollection', 'features': output}, separators=(',', ':'), allow_nan=False) + '\n'
    payload = text.encode()
    compressed = len(gzip.compress(payload, mtime=0))
    assert compressed < 200_000, (
        f'Mobile payload budget exceeded: raw={len(payload)}, gzip={compressed}, '
        f'borderTolerance={border_tolerance}, rounds={rounds}, reduced={sum(tolerances < TOLERANCE_M)}')
    stats = {
        'prefectures': len(output), 'sourceComponents': total_components,
        'retainedComponents': len(selected), 'vertices': int(sum(shapely.get_num_coordinates(g) for g in final)),
        'rawBytes': len(payload), 'gzipBytes': compressed,
        'cameraCount': len(cameras), 'sourceLandCamerasPreserved': camera_count,
        'camerasAlreadyOutsideSource': source_outside,
        'adaptiveRounds': rounds, 'locallyReducedComponents': int(sum(tolerances < TOLERANCE_M)),
        'minToleranceM': float(min(tolerances)), 'sharedBorderToleranceM': border_tolerance,
        'sharedPrefectureEdges': len(shared),
        'colorsUsed': sorted(set(colors.values())),
        'minClearM': min(f['properties']['clearM'] for f in output),
        'boundaryInputsSha256': hashlib.sha256(b''.join(raw)).hexdigest(),
        'catalogSha256': hashlib.sha256(camera_bytes).hexdigest(),
    }
    return text, stats


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    text, stats = generate()
    if args.check:
        drift = compare_generated_geojson(TARGET.read_text(), text)
        print(f'camera-land.json matches generated geometry (max coordinate drift: {drift:.2e}°)')
    else:
        TARGET.write_text(text)
    print(json.dumps(stats, indent=2))


if __name__ == '__main__':
    main()
