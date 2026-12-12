# Prefecture geometry

`src/prefecture-geometry.ts` contains all 47 prefectures, keyed by the app’s two-digit codes `01`–`47`. The geometry is derived from Natural Earth’s original 1:10 million Admin 1 – States, Provinces dataset, version 5.1.1. Natural Earth places all versions of its vector and raster data in the public domain and permits modification and commercial redistribution. Its suggested optional credit is **“Made with Natural Earth.”** Tom Patterson and Nathaniel Vaughn Kelso are the project’s primary authors. [1] [2]

Natural Earth is a generalized cartographic dataset, not a Japanese cadastral or surveying authority. Its boundary policy is de facto control. The official download, rather than an unattributed redraw or third-party Japan outline, supplies the polygons and their `JP-01`–`JP-47` ISO attributes. [2]

## Source archive

The generator reads the original archive at `https://naturalearth.s3.amazonaws.com/10m_cultural/ne_10m_admin_1_states_provinces.zip`. The archive’s `VERSION.txt` reports `5.1.1`. Its SHA-256 is `efc59726337323058f9446210adc96673179cd344e053666ee3d28cb58ba2b05`. The generator rejects a changed archive rather than silently generating different geometry. The published dataset page identifies this same dataset and version. [2] [3]

All 47 records selected by `adm0_a3 == "JPN"` have unique ISO codes. Their Japanese names match every code/name pair in `src/regions.ts`. The source Japan polygon coverage is valid under Shapely’s coverage validator. No custom boundary shapes or hand-positioned prefecture tiles are used.

## Frame and label anchors

`MAP_FRAME` is `{width:680,height:700,okinawa:[470,565,186,111]}`. The Okinawa tuple is **`[x,y,width,height]`**, not geographic bounds. The frame and inset title are intentionally not included as prefecture path segments; the UI draws them. A heading can sit outside the frame at approximately `(470,552)`, such as “Okinawa — southwest islands · inset.” The inset occupies empty bottom-right water and does not intersect any mainland geometry.

Each `PREF_GEOMETRY` value has `d`, `center`, `color`, and `bounds`. `bounds` is **`[minX,minY,maxX,maxY]`** over every retained polygon of that prefecture, including its retained islands. `center` is a leader anchor, not a geographic centroid or the center of the whole bounds. It comes from an approximate maximum-inscribed circle in the largest retained polygon. Every rounded anchor is strictly inside that polygon; the smallest clearance from its boundary is 2.18 canvas units.

The final Okinawa anchor is `[623.9,581.7]`; its retained island bounds are `[498.3,575,627.7,666]`. Hokkaido’s anchor is `[529.7,113.5]`, Tokyo’s is `[411.6,443.6]`, and Kagoshima’s is `[110.2,604.7]`. Every other anchor is exported with its path.

## Projection and retained islands

The source longitude/latitude coordinates are projected once to north-up equidistant cylindrical coordinates with standard parallel 37°N and central meridian 137°E: `+proj=eqc +lat_ts=37 +lon_0=137 +datum=WGS84 +units=m`. One uniform affine scale and translation fits all non-Okinawa prefectures to the frame with a 24-unit margin. There is no rotation or per-prefecture repositioning. SVG y is reversed so north stays up.

Okinawa uses the same projected coordinate system, with a separate uniform inset fit and a 10-unit margin. Its retained islands preserve their relative geographic positions. The final mainland scale is approximately 0.3842 canvas units per kilometre; the inset scale is approximately 0.3126. The inset is therefore about 81% of the mainland scale, not an equal-scale continuation of the map.

Non-Okinawa components are retained when their projected area is at least 30 square kilometres and their southern edge is at or north of 30°N. Tokyo retains only its main Honshu polygon. This omits distant Tokyo islands and southern island chains, while keeping such larger nearby islands as Sado, Awaji, Tsushima, Yakushima and Tanegashima. Areas used for filtering are planar projected areas, not geodesic land-area statistics.

Okinawa retains components of at least 50 projected square kilometres whose northern edge lies below 27°N. The five retained components depict Okinawa’s main island, Kume, Miyako, Ishigaki and Iriomote. Smaller islets and the distant Daito group are omitted. Each polygon is a closed SVG subpath; there are no connecting strokes between islands.

A source anomaly makes this exclusion important: Natural Earth 5.1.1 includes several Amami components in its `JP-47` feature. Amami-Oshima is in Kagoshima Prefecture, as the Amami Islands’ public administration association identifies. [4] The generator excludes the northern components rather than drawing them as Okinawa. It does not invent replacement boundaries or reassign them to Kagoshima; this map deliberately omits the Amami chain.

## Shared boundaries and palette

Shapely’s coverage simplifier processes all retained prefectures together at a 2,000-metre tolerance. It preserves coincident internal edges instead of separately simplifying neighboring prefecture rings. Coordinates are rounded to one decimal canvas unit only after layout. The resulting rounded coverage is valid, every polygon is valid, and all 86 pairs with a nonzero shared source border still share a coincident output border.

The color graph is computed from retained polygons in real projected geography **before** simplification and inset placement. Edges join prefectures sharing a border longer than one metre, or whose real polygons are within 1,500 metres. This yields 86 land-border edges and one additional proximity edge, Yamaguchi–Fukuoka across the Kanmon Strait. Deterministic DSATUR coloring breaks ties by ascending prefecture code. The output uses stable palette ordinals `0`–`3`, within the allowed `0`–`5` range. Every graph edge has different endpoint colors. Inset screen proximity cannot affect the palette.

## Regeneration and checks

The geometry generator lives in `scripts/generate-prefecture-geometry.py`. The script reads the ZIP in memory and writes only the geometry module. No original archive is vendored. The versions used were `pyshp==3.1.13`, `pyproj==3.8.0`, and `shapely==2.2.0`, with GEOS 3.14.1.

```sh
python3 -m pip install pyshp==3.1.13 pyproj==3.8.0 shapely==2.2.0
python3 scripts/generate-prefecture-geometry.py
python3 scripts/generate-prefecture-geometry.py --check
# Offline use of an already downloaded, checksum-identical archive:
python3 scripts/generate-prefecture-geometry.py --archive /path/to/source.zip --check
```

The final module contains 82 retained polygon components and 3,662 vertices. Its UTF-8 size is 46,948 bytes; a Python gzip compression measurement is 16,291 bytes. That compressed size is a payload estimate, not a measurement of the application’s final bundle.

Generation and a second `--check` run passed all embedded assertions: exact ID/name coverage, source checksum/version, valid source and simplified coverage, valid rounded output coverage, preserved shared edges, distinct neighboring palette ordinals, interior anchors, canvas containment, and an inset clear of mainland polygons. The owned module also passed a standalone TypeScript `--noEmit` check.

## References

[1]: https://www.naturalearthdata.com/about/terms-of-use/ "Natural Earth terms of use"
[2]: https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-admin-1-states-provinces/ "Natural Earth 10m Admin 1 dataset"
[3]: https://naturalearth.s3.amazonaws.com/10m_cultural/ne_10m_admin_1_states_provinces.zip "Original Natural Earth Admin 1 shapefile archive"
[4]: https://www.amami.or.jp/guide_en/category/interpreter-residence/residence_amamioshima/ "Amami Islands public administration association and Kagoshima attribution"

## Interactive scale and names

The vector view supports finger pan and two-finger zoom as well as +/− buttons, consistent with the [Fukushima Prefecture mobile map controls](https://dmap.pref.fukushima.lg.jp/help/manual_sp_basic.html). Choosing a region fits its bounds; this preset is separate from free pan and zoom. As in [MapLibre’s zoom/overlap rules](https://maplibre.org/maplibre-style-spec/layers/), labels may be omitted at small scales. This locator adds a stricter condition: its readable label footprint must fit inside the originating prefecture polygon. No external leaders are drawn.


## Detailed geometry for the interactive atlases

The prefecture locator and history map use the separate generated module `src/prefecture-map-geometry.ts`; the original `src/prefecture-geometry.ts` remains unchanged for the live-camera map and other consumers. Both modules use the same Natural Earth 5.1.1 source features, prefecture ID/name mapping, retained islands, projection, frame, and color graph. The interactive version jointly simplifies the 47-prefecture coverage at 500 metres rather than 2,000 metres, and rounds final canvas coordinates to 0.01 units. Its 9,296 vertices are preserved as shared boundaries, and the rounded coverage remains valid with all 86 shared land-border edges coincident.

`PREF_COASTLINE` is the union of the retained prefecture polygons after projection and layout. It removes internal seams and draws a separate closed outer outline around each retained island; it is an overlay and does not change fills, hit targets, or the historical year layers. The map's documented island omissions still apply. The detailed module is about 199 KB before compression.

Regenerate and validate the dedicated module with the same checksum-pinned Natural Earth archive:

```sh
python3 scripts/generate-prefecture-geometry.py --archive /path/to/ne_10m_admin_1_states_provinces.zip --detailed
python3 scripts/generate-prefecture-geometry.py --archive /path/to/ne_10m_admin_1_states_provinces.zip --detailed --check
```

Running the generator without `--detailed` still targets the original geometry module and its existing 2,000-metre simplification. Both generation modes passed their embedded geometry and shared-boundary checks.
