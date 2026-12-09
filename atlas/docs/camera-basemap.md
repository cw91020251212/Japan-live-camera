# Geographic camera basemap

`src/camera-land.json` is a bundled nationwide land layer for every camera-map scope. It contains all 47 prefectures in actual `[longitude, latitude]` coordinates. Its measured size is **269,914 bytes raw / 87,934 bytes gzip**: it meets the under-100-KB gzip target, but not the under-200-KB raw target. The gzip figure is a local level-9 calculation, not a production HTTP measurement.

The file is separate from the inset-based directory atlas. No land is translated, offset, resized, connected across ocean, or placed in an inset. Camera catalog coordinates remain unchanged. Only the simplified geometry is required for the first frame. A county page then requests its highlighted detailed outline. At settled zoom 10 and above, a 5,512-byte land-cell index (`src/camera-detail-index.json`) identifies nearby land, including tiny islands, without loading all 47 detailed files. At most four visible neighboring prefectures are refined in place; obsolete requests are cancelled. Unavailable detail leaves the bundled simplification visible.

## Feature API

The top-level object is a GeoJSON `FeatureCollection`. Features are ordered by two-digit code `01` through `47`. Each feature has `type: "Feature"`, a `Polygon` or `MultiPolygon` geometry, and exactly these properties:

```ts
{
  code: string;             // "01" ... "47"; resolve names from src/regions.ts
  anchor: [number, number]; // geographic [longitude, latitude], not screen coordinates
  clearM: number;           // conservative inscribed radius, EPSG:3857 projected metres
  color: number;            // deterministic contrasting fill index, currently 0..3
}
```

`anchor` is an approximate interior pole of inaccessibility of the largest drawn component in EPSG:3857. The pole search uses a 20-projected-metre numerical tolerance. Islands use this same interior search; no bounding-box center is used. For Tokyo, the largest component is its Honshu land, not the midpoint of the remote-island ocean span.

`clearM` measures the minimum distance from the rounded anchor to every boundary segment, including hole boundaries, of both the drawn mainland polygon and its detailed source mainland polygon. The smaller distance is floored and reduced by two metres. Generation checks the corresponding inscribed circle against both polygons. The smallest current value is 6,877 projected metres, for Okinawa. This is a **Web Mercator projected distance**, not a ground-distance radius.

Leaflet marker placement reverses the anchor only at the API boundary: `L.latLng(anchor[1], anchor[0])`. Keep GeoJSON geometry in longitude-first order. The collection has no nationwide bounding box or inset metadata; use the existing scope logic and actual geographic extents rather than fitting every remote island to a mainland viewport.

## Readable-label containment

For ordinary Leaflet EPSG:3857, the uniform pixel-per-projected-metre scale at zoom `z` is:

```ts
const pxPerM = 256 * 2 ** z / (2 * Math.PI * 6378137);
const availableRadiusPx = feature.properties.clearM * pxPerM;
const halfDiagonalPx = Math.hypot(labelWidthPx / 2, labelHeightPx / 2);
const fits = halfDiagonalPx + extraPaddingPx <= availableRadiusPx;
```

Measure the rendered readable label, including its box padding and border. Center it on the projected anchor; account for any external halo with `extraPaddingPx`. A rectangle inside that circle remains inside the mainland polygon, including any holes. Do not treat `clearM` as independent horizontal/vertical clearance. Do not use it with CSS-scaled map coordinates without applying that scale. Hiding a label that fails the fit test is preferable to shrinking text until unreadable. A detailed selected-prefecture overlay has the same verified clearance constraint.

## Joint borders and coastal retention

The generator reads only the checked-in boundaries and `public/catalog.json`; it performs no downloads. It projects the existing geographic polygons into EPSG:3857 for area decisions, simplification, graph proximity, and label clearance. It retains each prefecture's largest component, every source component of at least 2,000,000 projected square metres, every component containing a current catalog camera, and components containing the geographic island probes. Tiny Okinotorishima source rocks are explicitly retained at their actual position.

The retained source coverage is simplified in two stages. First, Shapely's joint Visvalingam coverage simplifier reduces shared administrative edges with an area-based tolerance of 4,000 projected metres, leaving exterior coastlines intact. A camera containment check can lower this single border tolerance if a future catalog camera requires it. All shared segments and their endpoints are then frozen. Second, free coastline arcs between frozen endpoints are reduced using Douglas–Peucker simplification. Short original shoreline arcs closest to coastal cameras and island probes are frozen too. Local coastline tolerances are halved until source-land camera containment, individual polygon validity, and complete coverage validity pass.

The current generation took 14 adaptive rounds. It reduced the coastline tolerance for 47 components; the minimum final local tolerance is 31.25 projected metres. The shared-border tolerance remains 4,000 projected metres. Longitude/latitude is rounded to six decimals, with seven decimals retained for components below 100 projected square metres. That small-component exception affects isolated rocks, not shared administrative borders. Precision is a storage choice, not a survey-accuracy claim.

The current output retains **382 of the source's 30,970 components**, with **11,466 coordinates including ring closures**. It keeps Hokkaido, Honshu, Shikoku, Kyushu and their major island groups. Geographic probes cover Sado, Oki, Tsushima, Iki, Goto, the Izu and Ogasawara chains, Minamitorishima, Okinotorishima, Tanegashima, Yakushima, Amami-Oshima, Tokunoshima, Yoron, Miyako, Ishigaki, Iriomote, Yonaguni and Daito. Smaller unprobed, camera-free offshore rocks are deliberately omitted to control payload size.

There are 86 retained shared prefecture adjacency pairs. A deterministic DSATUR graph coloring uses both shared borders and land components within 1,500 projected metres across water. The resulting four indices provide contrasting neighboring soft fills. Island administrative assignments follow the source: Amami stays in Kagoshima, not Okinawa.

## Cameras and generalized accuracy

All **535 current catalog cameras**, including hidden entries, are inside their assigned prefecture in the detailed source and remain inside the generated drawn land. Generation retains source coastline vertices near cameras rather than adding artificial land buffers. It never snaps cameras or changes their catalog coordinates.

This guarantee is checked for the current points, not for every possible coastal point. Where local detail is not available, deep zoom reveals generalized shorelines and omitted small rocks. Narrow bays, peninsulas and border geometry can differ visibly from the detailed overlay. The 4,000-metre simplification parameter is not a maximum coastline positional error. Projection scale also varies with latitude. Load a selected detailed prefecture when a closer geographic context is required.

The source reflects administrative data dated 2019-01-01. Subsequent reclamation, volcanic changes and boundary changes are not included. Geographic assignments, including disputed territories represented in the source, are inherited unchanged. The layer depicts land, not territorial waters. If a future camera is already outside the source land, generation reports `camerasAlreadyOutsideSource` rather than creating a polygon around it; the camera regression test then flags that catalog position for review.

## Regeneration and checks

Only `src/camera-land.json` is written by the generator. `--check` regenerates in memory and compares exact bytes without writing. The current catalog is a generation dependency: regenerate when cameras are added, even if a newly added camera lies on a tiny component below the ordinary area threshold.

```sh
python3 -m pip install shapely==2.2.0 pyproj==3.8.0
python3 scripts/generate-camera-basemap.py
python3 scripts/generate-camera-basemap.py --check
npx vitest run tests/camera-basemap-data.test.ts
npx tsc --noEmit --target ES2022 --module ESNext --moduleResolution bundler \
  --types node --skipLibCheck tests/camera-basemap-data.test.ts
```

The generator reports payload, component and vertex counts, camera preservation, adaptive tolerances, adjacency/color counts, and SHA-256 fingerprints of the concatenated 47 boundary inputs and the catalog. For this generation, those fingerprints are:

```text
boundaries: a827218f77838ee09166cbc7d900d44a07c8cec92d854f10465af0a47f912e94
catalog:    e59bc1607a8fce635ea10327ca453ec6b862ef460c3f6f7ffb368838676e5904
```

Deterministic `--check` passed. All five focused Vitest tests passed, covering the exact API and payload, every catalog camera, remote-island geography and negative assignment probes, clearance against drawn and detailed main components in EPSG:3857, and contrasting colors on all 86 shared-border pairs. The focused standalone TypeScript check passed. The generator also checks complete polygon/coverage validity and shared-edge survival. These are data-level checks; no browser or visual screenshot inspection was performed.

## Source credit

This is a further-generalized derivative of the MLIT N03 2019 source already documented in [live-boundaries.md](live-boundaries.md), including its immutable intermediate source revision, official links, reuse terms and the Fabio Crisci MIT notice. Preserve that document and attribution when distributing this asset. The geometry JSON intentionally omits repeated attribution fields to reduce payload; visible camera-map source information must provide the credit.

Use the exact processing credit, linked to the [official MLIT 2019 source page](https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N03-2019.html):

> 「国土数値情報（行政区域データ）」（国土交通省、2019年1月1日時点）を加工して作成

Also acknowledge:

> Prefecture dissolve: © 2019 Fabio Crisci, open-data-jp-prefectures-geojson, MIT. Further camera-basemap generalization: Machi Atlas.
