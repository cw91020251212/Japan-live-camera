#!/usr/bin/env python3
"""Generate prefecture geometry; --detailed targets the two interactive atlases.
Dependencies: pyshp==3.1.13, pyproj==3.8.0, shapely==2.2.0 (GEOS 3.14.1).
The original archive is read in memory; --archive permits an offline ZIP.
"""
import argparse
import hashlib
import io
import json
from pathlib import Path
import re
import urllib.request
import zipfile

import pyproj
import shapefile
import shapely
from shapely.affinity import affine_transform
from shapely.geometry import MultiPolygon, Point, Polygon, box, shape
from shapely import line_merge
from shapely.ops import transform

ROOT = Path(__file__).resolve().parents[1]
URL = 'https://naturalearth.s3.amazonaws.com/10m_cultural/ne_10m_admin_1_states_provinces.zip'
SHA256 = 'efc59726337323058f9446210adc96673179cd344e053666ee3d28cb58ba2b05'
WIDTH, HEIGHT = 680, 700
INSET = [470, 565, 186, 111]  # x, y, width, height; UI draws frame/title.
CRS = '+proj=eqc +lat_ts=37 +lon_0=137 +datum=WGS84 +units=m'
TOLERANCE = 2000  # metres; one joint coverage simplification, not per-prefecture.
PROXIMITY = 1500  # metres, computed before inset/layout/simplification.


def parts(g):
    return list(g.geoms) if isinstance(g, MultiPolygon) else [g]


def multi(polygons):
    return polygons[0] if len(polygons) == 1 else MultiPolygon(polygons)


def number(n, precision=1):
    n = round(float(n), precision)
    return str(int(n)) if n.is_integer() else str(n)


def quantize(g, precision=1):
    def ring(r):
        return [(round(x, precision), round(y, precision)) for x, y in r.coords]
    return multi([Polygon(ring(p.exterior), [ring(r) for r in p.interiors]) for p in parts(g)])


def svg_path(g, precision=1):
    paths = []
    for p in parts(g):
        for ring in [p.exterior, *p.interiors]:
            xy = list(ring.coords)[:-1]
            paths.append('M' + 'L'.join(number(x, precision) + ',' + number(y, precision) for x, y in xy) + 'Z')
    return ''.join(paths)


def svg_line_path(g, precision=1):
    def parts_of(geometry):
        if geometry.geom_type == 'LineString':
            return [geometry]
        if hasattr(geometry, 'geoms'):
            return [line for child in geometry.geoms for line in parts_of(child)]
        return []

    lines = []
    for line in parts_of(g):
        coords = tuple((round(float(x), precision), round(float(y), precision)) for x, y, *_ in line.coords)
        lines.append(min(coords, tuple(reversed(coords))))
    lines.sort()
    return ''.join('M' + 'L'.join(number(x, precision) + ',' + number(y, precision) for x, y in coords)
                   for coords in lines)


def color_graph(graph):
    # Deterministic DSATUR: saturation, degree, then ascending ISO code.
    colors = {}
    while len(colors) < len(graph):
        k = min((k for k in graph if k not in colors), key=lambda k: (
            -len({colors[n] for n in graph[k] if n in colors}), -len(graph[k]), k))
        used = {colors[n] for n in graph[k] if n in colors}
        colors[k] = next(c for c in range(6) if c not in used)
    assert all(colors[a] != colors[b] for a in graph for b in graph[a])
    return colors


def layout(gs, rect, padding, reference=None, precision=1):
    minx, miny, maxx, maxy = shapely.union_all(reference if reference is not None else gs).bounds
    x, y, w, h = rect
    scale = min((w - 2 * padding) / (maxx - minx), (h - 2 * padding) / (maxy - miny))
    left = x + (w - (maxx - minx) * scale) / 2
    top = y + (h - (maxy - miny) * scale) / 2
    matrix = [scale, 0, 0, -scale, left - minx * scale, top + maxy * scale]
    return [quantize(affine_transform(g, matrix), precision) for g in gs], scale


def generate(archive, detailed=False):
    assert hashlib.sha256(archive).hexdigest() == SHA256, 'Source ZIP changed; do not silently regenerate.'
    z = zipfile.ZipFile(io.BytesIO(archive))
    name = 'ne_10m_admin_1_states_provinces'
    assert z.read(name + '.VERSION.txt').decode().strip() == '5.1.1'
    reader = shapefile.Reader(**{ext: io.BytesIO(z.read(name + '.' + ext)) for ext in ('shp', 'shx', 'dbf')})
    projection = pyproj.Transformer.from_crs('EPSG:4326', CRS, always_xy=True)
    source, names, retained = {}, {}, {}
    for row in reader.iterShapeRecords():
        attrs = row.record.as_dict()
        if attrs['adm0_a3'] != 'JPN':
            continue
        assert re.fullmatch(r'JP-\d{2}', attrs['iso_3166_2'])
        code = attrs['iso_3166_2'][3:]
        assert code not in source
        g = shape(row.shape.__geo_interface__)
        source[code] = transform(projection.transform, g)
        names[code] = attrs['name_ja']
        keep = []
        for p in parts(g):
            pg = transform(projection.transform, p)
            # Keep major islands; no distant Tokyo islands or southern Amami.
            # NE 5.1.1 incorrectly includes Amami polygons in JP-47. Exclude
            # all Okinawa-source components north of 27 N, rather than drawing
            # them as Okinawa or guessing replacement administrative geometry.
            if code == '47':
                include = p.bounds[3] < 27 and pg.area >= 50_000_000
            elif code == '13':
                include = p.bounds[1] > 35 and pg.area >= 30_000_000
            else:
                include = p.bounds[1] >= 30 and pg.area >= 30_000_000
            if include:
                keep.append(pg)
        assert keep, code
        retained[code] = multi(keep)
    expected = {f'{i:02d}' for i in range(1, 48)}
    assert set(source) == expected, 'Missing/extra prefecture ISO IDs'
    canonical = dict(re.findall(r'code: "(\d{2})", ja: "([^"]+)"', (ROOT / 'src/regions.ts').read_text()))
    assert names == canonical, 'ISO/name association differs from app canonical prefectures'
    keys = sorted(source)
    assert shapely.coverage_is_valid([source[k] for k in keys])
    assert shapely.coverage_is_valid([retained[k] for k in keys])
    # Use the retained real projected polygons, never screen/inset proximity.
    graph = {k: set() for k in keys}
    shared, near = [], []
    for i, a in enumerate(keys):
        for b in keys[i + 1:]:
            ga, gb = retained[a], retained[b]
            length = ga.boundary.intersection(gb.boundary).length
            if length > 1 or ga.distance(gb) <= PROXIMITY:
                graph[a].add(b)
                graph[b].add(a)
                (shared if length > 1 else near).append([a, b])
    colors = color_graph(graph)
    original = shapely.coverage_simplify([retained[k] for k in keys], TOLERANCE)
    simplified = shapely.coverage_simplify([retained[k] for k in keys], 500) if detailed else original
    assert shapely.coverage_is_valid(simplified)
    # Preserve the original map projection and frame, including historic overlays.
    precision = 2 if detailed else 1
    mainland, scale = layout(list(simplified[:-1]), [0, 0, WIDTH, HEIGHT], 24, list(original[:-1]), precision)
    okinawa, inset_scale = layout([simplified[-1]], INSET, 10, [original[-1]], precision)
    final = mainland + okinawa
    assert all(g.is_valid for g in final)
    assert shapely.coverage_is_valid(final), 'Rounded SVG coverage has gaps/overlaps'
    assert all(not g.intersects(box(INSET[0], INSET[1], INSET[0] + INSET[2], INSET[1] + INSET[3])) for g in mainland)
    # Every true shared border remains coincident after simplification/rounding.
    for a, b in shared:
        assert final[keys.index(a)].boundary.intersection(final[keys.index(b)].boundary).length > 0
    entries, anchors = {}, {}
    clearance = []
    for k, g in zip(keys, final):
        main = max(parts(g), key=lambda p: p.area)
        circle = shapely.maximum_inscribed_circle(main, tolerance=0.05)
        anchor = [round(v, 1) for v in circle.coords[0]]
        point = Point(anchor)
        assert main.contains(point), 'Anchor outside main polygon: ' + k
        clearance.append(main.boundary.distance(point))
        assert box(0, 0, WIDTH, HEIGHT).covers(g)
        anchors[k] = anchor
        entries[k] = {'d': svg_path(g, precision), 'center': anchor, 'color': colors[k], 'bounds': [round(v, precision) for v in g.bounds]}
    lines = [
        '// Generated by scripts/generate-prefecture-geometry.py. Made with Natural Earth.',
        '// Public-domain NE 5.1.1; provenance and deliberate island omissions: docs/prefecture-geometry.md.',
        '// Keys are Japan prefecture codes 01..47. Bounds: [minX,minY,maxX,maxY].',
        'export const MAP_FRAME: { width: number; height: number; okinawa: [number, number, number, number] } =',
        '  { width: 680, height: 700, okinawa: [470, 565, 186, 111] };',
        '',
        'export const PREF_GEOMETRY: Record<string, {',
        '  d: string; center: [number, number]; color: number;',
        '  bounds: [number, number, number, number];',
        '}> = {',
    ]
    for k in keys:
        lines.append('  ' + json.dumps(k) + ': ' + json.dumps(entries[k], separators=(',', ':'), ensure_ascii=False) + ',')
    lines.append('};')
    if detailed:
        # The outline and internal boundaries come from these exact same
        # simplified polygons. Dissolving linework first means each shared
        # prefecture edge is stroked once, never once per adjacent fill shape.
        coastline = shapely.union_all(final)
        assert coastline.is_valid and isinstance(coastline, (Polygon, MultiPolygon))
        all_edges = shapely.union_all([g.boundary for g in final])
        internal_edges = line_merge(all_edges.difference(coastline.boundary))
        assert not internal_edges.is_empty and internal_edges.length > 0
        lines.append('export const PREF_INTERNAL_BOUNDARIES = ' + json.dumps(svg_line_path(internal_edges, precision)) + ';')
        lines.append('export const PREF_COASTLINE = ' + json.dumps(svg_path(coastline, precision)) + ';')
    text = '\n'.join(lines) + '\n'
    stats = {'prefectures': len(keys), 'retained_polygons': sum(len(parts(g)) for g in final),
             'vertices': sum(len(p.exterior.coords) - 1 + sum(len(r.coords) - 1 for r in p.interiors) for g in final for p in parts(g)),
             'module_bytes': len(text.encode()), 'shared_border_edges': len(shared), 'near_water_edges': near,
             'colors_used': sorted(set(colors.values())), 'min_anchor_clearance_px': round(min(clearance), 2),
             'mainland_px_per_km': round(scale * 1000, 4), 'inset_px_per_km': round(inset_scale * 1000, 4),
             'okinawa_bounds': entries['47']['bounds'], 'anchors': anchors}
    return text, stats


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--archive', type=Path)
    parser.add_argument('--check', action='store_true')
    parser.add_argument('--detailed', action='store_true')
    args = parser.parse_args()
    archive = args.archive.read_bytes() if args.archive else urllib.request.urlopen(URL, timeout=90).read()
    text, stats = generate(archive, args.detailed)
    target = ROOT / ('src/prefecture-map-geometry.ts' if args.detailed else 'src/prefecture-geometry.ts')
    if args.check:
        assert target.read_text() == text, 'Checked-in geometry does not match deterministic generator'
    else:
        target.write_text(text)
    print(json.dumps(stats, indent=2))


if __name__ == '__main__':
    main()
