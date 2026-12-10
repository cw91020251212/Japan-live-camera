# Fifteen exact-story design quotations

The publisher explicitly selected 05, 07, 08, 12, 14, 21, 24, 33, 34, 35, 37, 40, 43, 46 and 47. They are installed in `data/editorial-quotations.json`. Codes 10 and 44 remain separate licensed-photo routes. No original quoted image, PDF, standalone quoted-image file, gallery or download interface is included.

## Exact original story hook

`local-guide.ts` contains one new import and one hook in the mascot branch. The hook runs after ArticlePhoto and native static embeds. Those actual static images win; image-dependent quotation analysis is omitted when another picture is displayed. Original guide text and the existing 47 IDs stay intact. Each accepted alternative adds separately sourced original analysis and exactly one native `<img>` inside the uniquely matching original article. Navigation remains text-only.

Each quotation is a modest bounded full-work inset next to its criticism. Figure captions identify `圖像引述：` plus the work. The footer preserves source, copyright/character credit and honest artist status. Publisher or hosting municipality is never automatically called the illustrator. Legal review reasoning stays in data and documentation; readers see short work identification and attribution. Safe inline Markdown citations are rendered as ordinary HTTPS links, and source links explicitly announce new tabs for accessibility.

A quotation image error removes the added image-dependent criticism block and invokes the old source-link fallback. The existing official-video supplement stays closed and optional, whether an image is present or fails.

## Reproducible inline bytes

`/tmp/atlas-mascots-fix/editorial/import.py --codes NN,NN --check` validates selected recommended reviews without changing the manifest. The same command without `--check` atomically imports only those chosen codes. `--codes` is the publisher's individual review selection, not a blanket rights approval. The importer refuses existing ArticlePhoto/native-static bindings, unresolved or licensed records, missing substantive JP/HK reviews, unrelated mascot identities and paragraphs lacking distinct genuine sources. It never changes guide bodies or other media manifests.

The importer retrieves the precise official original where available, records its SHA-256 and actual dimensions, and uses Pillow LANCZOS for a faithful full-image resize capped at a 320-pixel long side. Tiny originals remain at native size. There is no upscaling, cropping, rotation, recolouring, signature removal, redraw or composition. Only the bounded PNG bytes are stored inline with the reviewed article record. `localFile` remains private and is omitted from the imported record. Exact review text, source, original SHA and reduced image SHA/dimensions are bound by `reviewSha256`.

For 07, the published source is a PDF design collection. Its SHA is stored separately from the already reviewed full independent illustration raster; these are not equated. The selected figure preserves the entire basic pose, not a partial character crop or the whole design sheet.

`editorial-quotations-plugin.ts` hydrates the inline records using Node only. Builds do not fetch official images, call Python/Pillow, open temporary originals or depend on research directories. The plugin checks exact story binding, publisher JP/HK acceptance, substantive separate paragraph sources, original/review SHA metadata, PNG header dimensions, bounded bytes, no upscaling and the reduced raster SHA. Changed bytes or metadata fail closed. Stored originals are unnecessary for fresh builds; no brittle official-origin fallback is exposed to readers.

All 15 original sources returned successfully during import here. Future host failures do not affect the built reading figure. A reduced inline image is technically extractable from page/application data; the presentation has no standalone-image or downloader route and is not DRM.

## Publisher QA contract

1. Confirm the actual complete original mascot identity, source and version; check source/original and reduced SHAs separately. Absent family members must not be claimed as depicted.
2. Confirm original criticism is the article's principal value, at least two substantial separately sourced analytical paragraphs are visible, and JP/HK reasoning accepts only this exact use.
3. Confirm all 47 IDs remain, one native mascot story per code, original body preserved, and exactly one actual static picture inside each reviewed story. Existing licensed/static routes must win without unused image-dependent quotation prose.
4. Confirm intact canvas and proportions at actual phone/desktop sizes, maximum 320-pixel long side, no crop/upscale and no quote in a hero, card, navigation preview, map marker, social image or gallery.
5. Confirm visible short work/source credit, accurate known/unknown artist status, and no fabricated CC licence, permission claim, approval number or reusable rights grant.
6. Trigger an image error: added criticism disappears, the original source link returns, and the old optional video remains available and closed.
7. Build from checked-in project files alone. No external research files, original full images, Pillow installation or live official image request is required for quotation hydration.

The isolated Node 22 staging checkout passed `npm ci`, `npm run build` and a second direct Vite build. Related Vitest checks passed 104 tests, including all 15 real native story DOMs, duplicate suppression, separate citations, absence of family-member overclaims and failure preservation; four deterministic Python validation checks passed. Remote GitHub Actions was not triggered because this task does not authorize publication.

The only citation supplements were genuine separate official sources for 33, 35 and 46. Existing original native stories were not replaced. The incoming 37 alt text was corrected to name the visually verified `親切な青鬼くん`. The private per-code result is `/tmp/atlas-mascots-fix/editorial/import-result.json`.
