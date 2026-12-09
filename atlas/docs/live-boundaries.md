# Live map prefecture boundaries

`public/prefecture-boundaries/01.json` through `47.json` contain geographically registered prefecture Features for Leaflet. They come from the official MLIT National Land Numerical Information administrative-area dataset N03, dated 2019-01-01, through Fabio Crisci’s processed prefecture GeoJSON. The distributed coordinates are real `[longitude, latitude]` positions, with no SVG projection, island inset, camera hull, or artificial connecting polygon. [1] [2] [3]

## Source credit and permission

Use this exact credit in the live map tools, linked to the official 2019 dataset page at `https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N03-2019.html`:

> 「国土数値情報（行政区域データ）」（国土交通省、2019年1月1日時点）を加工して作成

Also acknowledge the intermediate derivative in the source information:

> Prefecture dissolve: © 2019 Fabio Crisci, open-data-jp-prefectures-geojson, MIT.

The official 2019 page identifies the source as GSI’s Numerical Map national fundamental geospatial information, uses JGD2011 geographic coordinates, and states that data from 2018 onward are open data under the applicable terms. MLIT’s terms allow commercial reuse, require source attribution and a separate processing notice, and are compatible with CC BY 4.0. The processing credit above follows their official attribution example. The derivative repository carries the MIT notice reproduced below; that software notice does not replace MLIT attribution for the underlying geographic data. [3] [4] [5]

For traceability, the official source page records GSI reproduction approval `平30情複、第1397号`. This is the approval recorded for the original N03 production, not a new approval issued to Machi Atlas. [3]

## Pinned nationwide download

The generator downloads one nationwide file, not 47 separate sources. The source is pinned to repository commit `513fb852832c99470e16b95a30ddd68bf3469dc0`, at:

```text
https://raw.githubusercontent.com/piuccio/open-data-jp-prefectures-geojson/513fb852832c99470e16b95a30ddd68bf3469dc0/output/prefectures.geojson
```

Its SHA-256 is `c12ec2656d13fe9c59237e742274fbc072e6b4a540de3cc41d432042aef7bace`, and its downloaded size is 71,707,886 bytes. A changed checksum aborts generation. The derivative’s build script names `N03-190101_GML.zip`, dissolves the municipality polygons by `N03_001` prefecture name, and applies mapshaper simplification at a 5-metre interval. [1] [2]

Names are matched against the app’s canonical `src/regions.ts` to assign two-digit prefecture codes. Neither source feature order nor camera locations determine boundaries.

## Geographic processing and files

`scripts/generate-live-boundaries.py` interprets the official source in JGD2011, EPSG:6668. It temporarily transforms the complete coverage into a metre-based equidistant cylindrical projection with standard parallel 37°N and central meridian 137°E. Shapely’s joint coverage simplifier applies an area-based Visvalingam tolerance of 100 projected metres. It preserves shared prefecture edges. The result is transformed to WGS84 longitude/latitude for GeoJSON.

This is a display generalization parameter, not a promise that every coastline vertex is within 100 ground metres of a surveying position. Projection scale varies with latitude. No epoch-sensitive datum refinement is attempted for this generalized map.

Coordinates are uniformly rounded to seven decimal places. Six-decimal rounding invalidated some tiny source components, so the extra digit protects those components and the joint coverage. Decimal precision does not imply centimetre surveying accuracy. All 30,970 source polygon components and all seven holes survive. The rounded geometry and its complete 47-feature coverage pass Shapely validity checks.

Each file is a top-level GeoJSON `Feature`, with `id` and `properties.code` equal to its two-digit filename stem. `properties.name` and `properties.nameJa` contain the canonical Japanese name. Other properties identify the source, its date and URL, immutable derivative revision, license, credit, processor and simplification interval. Geometry is `Polygon` or `MultiPolygon` in `[longitude, latitude]` order. `bbox` is `[west, south, east, north]` over all distributed components.

`src/live-boundary-extents.json` contains only the object `{ "07": [west, south, east, north], ... }` for all 47 prefectures. Its values are computed from those same distributed features, including their remote islands. It is 2,475 bytes. Leaflet bounds require the separate latitude-first conversion `[[south, west], [north, east]]`; GeoJSON coordinates themselves must not be reversed.

## Islands and display caveats

Tokyo retains the Izu and Ogasawara chains, including Minamitorishima and Okinotorishima. Its full bounds are `[136.065309,20.4228228,153.9868386,35.898424]`. The large ocean span is legitimate and can make the Honshu portion small when fitting the entire prefecture. Ogasawara Village confirms the islands’ remote geographic extent and identifies Minamitorishima and Okinotorishima. [6]

Kagoshima retains Tanegashima, Yakushima, Amami-Oshima, Tokunoshima and Yoron. Okinawa retains the main island, Miyako, Ishigaki, Iriomote, Yonaguni and the Daito group. Tests confirm that the Amami probe is in Kagoshima and outside Okinawa. Every other component in the processed official source is retained too, including very small rocks.

This dataset reflects official Japanese administrative assignments, including disputed territories represented in the source. It does not reassign them according to de facto control. Hokkaido’s full bounds extend east to longitude 148.8928187. These are land and administrative polygons, not territorial-water boundaries.

The 2019 date is intentional: the processed source provides an efficient, immutable nationwide download with reliable Japanese provenance. Later reclamation, volcanic island changes and administrative changes are not incorporated. N03’s newer official edition is 2026, but this output is not labelled as that edition. The official current page also notes provisional boundaries in some municipalities. These generalized polygons are appropriate for contextual camera maps, not surveying, legal boundary decisions or exact coastal camera classification. [7]

## Payload size

The 47 files total 6,439,524 uncompressed bytes. Twenty-four files are at or below 100,000 bytes. Fukushima is 63,728 bytes; Tokyo is 170,649, Kagoshima 492,166 and Okinawa 252,369. The largest file is Hokkaido at 635,108 bytes, followed by Nagasaki at 534,334. Larger island-heavy files are deliberate: preserving every source component costs more than omitting small islands.

A local gzip calculation gives 2,031,972 bytes across the 47 files. Fukushima is 22,751 gzip bytes, Tokyo 51,393, Kagoshima 146,890 and Okinawa 77,221. These are payload estimates, not a measurement of production HTTP compression. The live camera map starts with a [simplified national mosaic](camera-basemap.md). It loads the selected prefecture separately for the highlighted boundary. At zoom 10 or closer, it may refine up to four nearby prefectures on demand, using a land-cell index built by `scripts/generate-camera-detail-index.py` rather than requesting every prefecture.

## Regeneration and verification

The tested versions are `shapely==2.2.0` and `pyproj==3.8.0`; NumPy is a Shapely dependency. No original archive or nationwide GeoJSON is vendored. The script writes only the 47 boundary files and the full-extents JSON. `--check` writes nothing.

```sh
python3 -m pip install shapely==2.2.0 pyproj==3.8.0
python3 scripts/generate-live-boundaries.py
python3 scripts/generate-live-boundaries.py --check
# Reuse the exact downloaded file offline:
python3 scripts/generate-live-boundaries.py --source /path/to/prefectures.geojson --check
npx vitest run tests/prefecture-boundary-data.test.ts
```

Generation and offline deterministic `--check` passed the source checksum, all 47 canonical code/name matches, valid source and output coverage, unchanged component/hole counts, geographic island probes, negative misassignment probes, full-extents consistency and area-change assertions. The largest projected symmetric-difference area fraction is 1.54547% for Nagasaki; Fukushima is 0.06857%. These figures compare the distributed geometry to the pinned processed source, not to an independently surveyed coastline.

All four tests in `tests/prefecture-boundary-data.test.ts` passed. They check file and metadata coverage, every coordinate and closed ring, exact full bounds and extents, distant-island geography, the source component total, file sizes and current visible Fukushima camera containment. The four visible local cameras in the current catalog are inside the output; this does not guarantee containment for future cameras placed on generalized coastal or border edges. The test file also passed a focused standalone TypeScript check.

## Intermediate derivative MIT notice

```text
The MIT License (MIT)
Copyright (c) 2019 Fabio Crisci

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.
IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE
OR OTHER DEALINGS IN THE SOFTWARE.
```

## References

[1]: https://github.com/piuccio/open-data-jp-prefectures-geojson/tree/513fb852832c99470e16b95a30ddd68bf3469dc0 "Pinned processed official N03 prefecture repository"
[2]: https://raw.githubusercontent.com/piuccio/open-data-jp-prefectures-geojson/513fb852832c99470e16b95a30ddd68bf3469dc0/setup.sh "Derivative build source and 2019 archive filename"
[3]: https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N03-2019.html "Official MLIT N03 administrative areas for 2019"
[4]: https://nlftp.mlit.go.jp/ksj/other/agreement_01.html "MLIT reuse terms and attribution examples"
[5]: https://raw.githubusercontent.com/piuccio/open-data-jp-prefectures-geojson/513fb852832c99470e16b95a30ddd68bf3469dc0/LICENSE "Fabio Crisci MIT license notice"
[6]: https://en.vill.ogasawara.tokyo.jp/nature/ "Ogasawara Village remote islands and geographic extent"
[7]: https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N03-2026.html "Official current N03 edition and provisional boundary caveats"
