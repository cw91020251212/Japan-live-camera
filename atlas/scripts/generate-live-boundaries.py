#!/usr/bin/env python3
"""Generate live-map GeoJSON and full geographic extents from one pinned N03 derivative.

Dependencies: shapely==2.2.0, pyproj==3.8.0, numpy (Shapely dependency).
Writes only public/prefecture-boundaries/NN.json and src/live-boundary-extents.json.
--check validates deterministic output without writing; --source supports offline use.
"""
import argparse
import hashlib
import json
from pathlib import Path
import re
import urllib.request

import numpy as np
import pyproj
import shapely
from shapely.geometry import MultiPolygon, Point, Polygon, mapping, shape

ROOT = Path(__file__).resolve().parents[1]
REVISION = '513fb852832c99470e16b95a30ddd68bf3469dc0'
URL = f'https://raw.githubusercontent.com/piuccio/open-data-jp-prefectures-geojson/{REVISION}/output/prefectures.geojson'
SHA256 = 'c12ec2656d13fe9c59237e742274fbc072e6b4a540de3cc41d432042aef7bace'
OFFICIAL_URL = 'https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N03-2019.html'
CREDIT = '「国土数値情報（行政区域データ）」（国土交通省、2019年1月1日時点）を加工して作成'
CRS = '+proj=eqc +lat_ts=37 +lon_0=137 +datum=WGS84 +units=m'
INTERVAL = 100  # Coverage Visvalingam area-based tolerance, in projected metres.


def parts(g):
    return list(g.geoms) if isinstance(g, MultiPolygon) else [g]


def topology_signature(g):
    return (len(parts(g)), sum(len(p.interiors) for p in parts(g)))


def quantize(g):
    """Uniform digits preserve shared edges; six digits collapse some tiny rocks."""
    q = shapely.transform(g, lambda x, y: (x.round(7), y.round(7)), interleaved=False)
    assert q.is_valid and not q.is_empty and topology_signature(q) == topology_signature(g)
    return q, len(parts(g))


def compact(value):
    return json.dumps(value, ensure_ascii=False, separators=(',', ':'), allow_nan=False) + '\n'


def verify_places(gs):
    # Lon/lat interior probes: Fukushima cities/current camera positions and distant islands.
    probes = {
        '07': [(140.4747, 37.7608), (140.3839, 37.4005), (139.9297, 37.4948),
               (140.8877, 37.0505), (140.500067, 37.4076991),
               (140.260121, 37.570606), (140.562894, 37.819095)],
        '13': [(139.6917, 35.6895), (139.39, 34.75), (139.79, 33.10),
               (142.209577, 27.070906), (153.98, 24.29)],
        '46': [(130.56, 31.60), (130.99, 30.62), (130.53, 30.35),
               (129.50, 28.37), (128.97, 27.77), (128.44, 27.05)],
        '47': [(127.68, 26.21), (125.28, 24.80), (124.16, 24.34),
               (123.78, 24.34), (122.99, 24.46), (131.24, 25.85)]
    }
    for code, points in probes.items():
        for xy in points:
            assert gs[code].covers(Point(xy)), f'Geographic probe outside {code}: {xy}'
    # Okinotorishima is tiny: test retained land geometry in its true vicinity, not ocean center.
    assert gs['13'].intersects(shapely.box(136.06, 20.42, 136.10, 20.44))
    assert not gs['47'].covers(Point(129.50, 28.37)), 'Amami belongs to Kagoshima'
    assert not gs['07'].covers(Point(139.767, 35.681)), 'Tokyo must not be in Fukushima'
    w, s, e, n = gs['07'].bounds
    assert 139.1 < w < 139.3 and 36.7 < s < 36.9 and 141.0 < e < 141.1 and 37.9 < n < 38.1


def generate(data):
    assert hashlib.sha256(data).hexdigest() == SHA256, 'Pinned source changed; verify provenance before updating hash'
    source = json.loads(data)
    assert source['type'] == 'FeatureCollection' and len(source['features']) == 47
    # Names, not source ordering or camera markers, establish prefecture codes.
    canonical = dict(re.findall(r'code: "(\d{2})", ja: "([^"]+)"', (ROOT / 'src/regions.ts').read_text()))
    assert set(canonical) == {f'{i:02d}' for i in range(1, 48)}
    by_name = {f['properties']['P']: shape(f['geometry']) for f in source['features']}
    assert set(by_name) == set(canonical.values())
    keys = sorted(canonical)
    source_gs = [by_name[canonical[k]] for k in keys]
    assert all(g.is_valid and not g.is_empty for g in source_gs)
    assert shapely.coverage_is_valid(source_gs), 'Source must have coincident non-overlapping boundaries'
    fwd = pyproj.Transformer.from_crs('EPSG:6668', CRS, always_xy=True)
    inv = pyproj.Transformer.from_crs(CRS, 'EPSG:4326', always_xy=True)
    projected = [shapely.transform(g, fwd.transform, interleaved=False) for g in source_gs]
    reduced = shapely.coverage_simplify(projected, INTERVAL)
    assert shapely.coverage_is_valid(reduced) and all(g.is_valid for g in reduced)
    final, extra_digits = [], 0
    for before, reduced_g in zip(projected, reduced):
        assert topology_signature(before) == topology_signature(reduced_g), 'Lost island or hole'
        ll = shapely.transform(reduced_g, inv.transform, interleaved=False)
        q, extra = quantize(ll)
        final.append(q)
        extra_digits += extra
    assert all(g.is_valid for g in final) and shapely.coverage_is_valid(final), 'Quantized coverage invalid'
    gs = dict(zip(keys, final))
    verify_places(gs)
    files, extents, sizes, errors = {}, {}, {}, {}
    for code, original, original_m, g in zip(keys, source_gs, projected, final):
        assert topology_signature(original) == topology_signature(g)
        w, s, e, n = g.bounds
        assert 122 <= w < e <= 155 and 20 <= s < n <= 46, 'Coordinates are not Japan longitude/latitude'
        gm = shapely.transform(g, fwd.transform, interleaved=False)
        error = original_m.symmetric_difference(gm).area / original_m.area
        assert error < 0.02, f'Excess area change: {code}: {error}'
        assert max(abs(np.asarray(g.bounds) - np.asarray(original.bounds))) < 0.005, 'Extent shifted materially'
        errors[code] = round(error * 100, 5)
        feature = {
            'type': 'Feature', 'id': code,
            'properties': {'code': code, 'name': canonical[code], 'nameJa': canonical[code],
                           'source': 'MLIT National Land Numerical Information N03',
                           'sourceDate': '2019-01-01', 'sourceUrl': OFFICIAL_URL,
                           'sourceRevision': REVISION, 'license': 'CC-BY-4.0',
                           'credit': CREDIT, 'processedBy': 'Fabio Crisci; Machi Atlas',
                           'simplificationMetres': INTERVAL},
            'bbox': list(g.bounds), 'geometry': mapping(g)
        }
        text = compact(feature)
        files[ROOT / 'public/prefecture-boundaries' / f'{code}.json'] = text
        extents[code] = list(g.bounds)
        sizes[code] = len(text.encode())
    files[ROOT / 'src/live-boundary-extents.json'] = compact(extents)
    stats = {'prefectures': len(keys), 'polygonComponents': sum(topology_signature(g)[0] for g in final),
             'holes': sum(topology_signature(g)[1] for g in final),
             'vertices': int(sum(shapely.get_num_coordinates(g) for g in final)),
             'coordinateDecimals': 7, 'bytes': sum(sizes.values()),
             'under100KB': sum(n <= 100_000 for n in sizes.values()), 'sizes': sizes,
             'areaSymmetricDifferencePercent': errors, 'fukushimaBounds': extents['07']}
    return files, stats


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', type=Path, help='Checksum-identical downloaded nationwide GeoJSON')
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    data = args.source.read_bytes() if args.source else urllib.request.urlopen(URL, timeout=120).read()
    files, stats = generate(data)
    target_dir = ROOT / 'public/prefecture-boundaries'
    if args.check:
        assert {p.name for p in target_dir.glob('*.json')} == {f'{i:02d}.json' for i in range(1, 48)}
        for path, text in files.items():
            assert path.read_text() == text, f'Output differs from generator: {path}'
    else:
        for path, text in files.items():
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(text)
    print(json.dumps(stats, indent=2))


if __name__ == '__main__':
    main()
