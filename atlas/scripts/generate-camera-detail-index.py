#!/usr/bin/env python3
"""Index the full N03 land coverage in ¼-degree cells, including tiny remote islands.
This local, read-only input is documented in docs/live-boundaries.md. No network I/O.
"""
import argparse
import itertools
import json
from math import floor
from pathlib import Path

import shapely
from shapely.geometry import box, shape

ROOT = Path(__file__).resolve().parents[1]
STEP = 4


def runs(path):
    geometry = shape(json.loads(path.read_bytes())['geometry'])
    cells = set()
    for part in shapely.get_parts(geometry):
        west, south, east, north = (floor(n * STEP) for n in part.bounds)
        if west == east and south == north:
            cells.add((south, west))
            continue
        shapely.prepare(part)
        for y in range(south, north + 1):
            for x in range(west, east + 1):
                if (y, x) not in cells and part.intersects(box(x / STEP, y / STEP, (x + 1) / STEP, (y + 1) / STEP)):
                    cells.add((y, x))
    rows = []
    for y, cell_row in itertools.groupby(sorted(cells), key=lambda cell: cell[0]):
        xs = (x for _, x in cell_row)
        for _, run in itertools.groupby(enumerate(xs), key=lambda item: item[1] - item[0]):
            group = [x for _, x in run]
            rows.append([y, group[0], group[-1]])
    return rows


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    index = {p.stem: runs(p) for p in sorted((ROOT / 'public/prefecture-boundaries').glob('[0-9][0-9].json'))}
    assert len(index) == 47 and all(index.values())
    data = json.dumps(index, separators=(',', ':')) + '\n'
    target = ROOT / 'src/camera-detail-index.json'
    if args.check:
        if data != target.read_text():
            raise SystemExit('Stale camera-detail-index.json')
    else:
        target.write_text(data)
    print(f'{len(index)} prefectures; {len(data)} bytes')
