# Phase 3 bundle 改造與驗收紀錄

日期：2026-12-23（Asia/Taipei）
儲存庫：`cw91020251212/Japan-live-camera`
依據：`Phase3：三個大型bundle的後續改造計畫.pdf`

## MapLibre bundle：基線判定

**判定：核心延遲載入已存在，沒有改動 production runtime；加入回歸測試固定現況。** 附件把 MapLibre 載入列為待改造，但目前 `atlas/src/openfreemap-basemap.ts` 已以 `import('maplibre-gl')` 與 `import('maplibre-gl/dist/maplibre-gl.css')` 延遲載入；`atlas/src/main.ts` 亦在選擇 map、onsen 或 mountain route 後才動態載入相應頁面模組。直接移除或再包一層會改動載入生命週期而沒有已證明的載入收益，故保守保留。

公開 Pages 實測：直接開啟 `/Japan-live-camera/atlas/onsen/` 後，初次 JS/CSS 資源清單為 26 項，`maplibre` 資產請求為 0。切換底圖到 OpenFreeMap 後，才請求 MapLibre JavaScript 及 CSS；等待 2.5 秒後 DOM 中存在 `.maplibregl-map`。首頁初次載入亦未請求 MapLibre 資產。

目前 production baseline（`ARTICLE_PHOTO_DEPLOYED_FALLBACK=1 npm run build`）：MapLibre JS `803,423 B`（`784.6 KiB`；gzip 以本機 gzip level 9 計為 `216,550 B`／`211.5 KiB`）；MapLibre CSS `65,465 B`（`63.9 KiB`；gzip `9,200 B`／`9.0 KiB`）。這是需求所述的大型 asset 本體大小，並非首次 route 傳輸；Leaflet 首載不請求該 asset。新增 `atlas/tests/maplibre-loading.test.ts`，確認套件與 CSS 保持 dynamic import、地圖 route 仍在選路後載入。

## 基線檢查

- `npm test`：7 files、45 tests 通過。
- `npm --prefix atlas run test:core`：13 files、198 tests 通過。
- `npm --prefix atlas run test:pages`：1 file、12 tests 通過。
- `ARTICLE_PHOTO_DEPLOYED_FALLBACK=1 npm run build`：成功；產出 nested Pages artifact `dist/atlas`，base 為 `/Japan-live-camera/atlas/`。
- `npm --prefix atlas run analyze:bundle` 直接執行會因它預設讀取 `atlas/dist/assets` 而失敗（該 workflow 建置的 artifact 在 `dist/atlas/assets`）；以 `cd atlas && npx tsx scripts/check-bundle-budget.ts ../dist/atlas/assets` 對實際 artifact 重跑，成功分析 127 個 JS/CSS assets，並確認三個大型 bundle。
- `npm --prefix atlas run test:content` 基線結果：144 files 中 129 通過、15 失敗；1,996 tests 中 1,974 通過、21 失敗、1 skipped。失敗涵蓋 camera basemap、deep-link、首頁/版面、route 等舊測試契約；此結果發生於任何 Phase 3 source 改動前，未修改或刪除這些測試。
- 公開首頁及 `/atlas/onsen/` 可開啟；溫泉頁實際顯示 79 個項目、地圖、搜尋、Tab 與底圖控制。第三方 OpenStreetMap/OpenFreeMap 服務品質不由本地建置驗證保證。
