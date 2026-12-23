# 日本歷史疆界地圖效能修復與全站掃描報告

日期：2026-12-23（UTC+8）

## 結論

日本歷史疆界地圖的核心渲染排程、Heritage 全螢幕詳情狀態，以及 Pages 文章照片下載可靠性已完成最小修正；另修復百名山低倍率地形圖層造成的矩形海色接縫。歷史地圖修正已部署，百名山修正待本次提交後由 Pages workflow 驗證。

完整全站測試仍有既有內容 fixture／測試契約問題：141 個測試檔中 119 通過、22 失敗；1,985 項測試中 1,937 通過、47 失敗、1 skipped，另有 2 個 home search unhandled rejection。這些失敗分布在首頁、camera、版面 fixture、文章與其他既有內容，並非本次歷史地圖修正引入；因此 GitHub workflow 雖然 build 成功，整體 workflow 的測試步驟狀態仍應由專案維護者另行處理。

## 問題重現與根因

公開歷史頁首次量測約 `DOMContentLoaded 661.5 ms`、`load 684.8 ms`，Console 沒有錯誤，首屏只載入幕末資料與 manifest。2 秒 MutationObserver 期間沒有持續 DOM 或 attribute mutation，表示問題不是無限重繪或持續 listener leak。

快速切換 `2019 → 1920 → 2019 → 2000 → 1950 → 2019` 時，2019 是主要成本路徑；它需要建立都道府縣 SVG、共用內界、海岸線與標籤。原本批次之間用 `setTimeout(0)` 讓出主執行緒，下一批可能落在 layout／paint 邊界之外，與 viewport 繪製競爭，造成低效能裝置或快速操作時的卡頓／視覺抖動風險。

另一個既有測試暴露的真實共通問題是：Heritage popup 在全螢幕 map sheet 內開啟詳情時，共用 fullscreen handler 無條件退出全螢幕，返回地圖後遺失原本的全螢幕狀態。

## 修改內容

`atlas/src/history-map.ts`：`nextRenderFrame()` 優先使用 `requestAnimationFrame()`，讓分批 SVG 插入對齊 paint 邊界；保留 AbortSignal 結果判斷與非視覺測試環境的 timer fallback。

`atlas/src/atlas-fullscreen.ts`：只有 Heritage 的 `.wh-map-frame` 內 popup 詳情維持 fullscreen；其他 map 或 sheet 外 overlay 仍沿用原本退出策略，避免改變其他地圖既有行為。

`atlas/scripts/prepare-article-photos.mjs`：將單次外部照片下載 deadline 從 15 秒提高至 30 秒，保留原本兩次有限重試、來源白名單、redirect 限制、大小／格式／SHA-256 驗證與暫存檔原子 rename。這修正了網路暫時 abort 使 Pages build 中止的可靠性問題，沒有放寬安全驗證。

未修改地圖資料、歷史年份、圖例、標籤、路由、Leaflet／SVG 依賴或部署設定。

## 全站相似問題掃描

| 地圖／模組 | 是否相同邏輯 | 檢查結果 | 本次修復 | 驗證方式 |
|---|---:|---|---|---|
| 日本歷史疆界 | 是 | 分批 SVG 建立是主要長任務；首屏無持續 mutation | 是，分批讓出改為 rAF | history tests、公開頁觀察、bundle 檢查 |
| 世界遺產 | 否，Leaflet marker + label rAF | cleanup、ResizeObserver、全域事件與 map remove 完整 | 是，共用 fullscreen 狀態修正涵蓋 Heritage | heritage tests |
| 日本百名山 | 否，Leaflet marker + label rAF | 未發現相同 timer 分批或 listener leak | 否 | mountain tests、cleanup review |
| 日本溫泉 | 否，Leaflet marker + label rAF | map event、picker、basemap、refresh cleanup 完整 | 否 | onsen tests、cleanup review |
| 日本名城 | 否，Leaflet marker + label rAF | label frame、timer、ResizeObserver、全域事件與 map cleanup 完整 | 否 | castle tests、cleanup review |
| LIVE CAM／縣 atlas | 否，Leaflet／SVG 各自排程 | 有既有 frame／observer／map cleanup，無證據支持同根因 | 否 | source scan、既有 tests |
| `atlas-viewport` | 共用 SVG viewport | pointer／wheel／pinch 以 rAF 合併，destroy 完整 | 否 | viewport tests |

### 百名山海色異常

使用者提供的手機畫面顯示低倍率海域出現標準底圖與深色地形圖層的矩形邊界。根因是 GSI relief／hillshade 在 z3–4 的原生覆蓋不完整，Leaflet 仍將其與標準底圖疊加，造成局部海色不一致；不是山岳資料或 marker 資料錯誤。`atlas/src/mountain-map.ts` 將兩個 terrain layer 的 `minZoom` 設為 5，z5 以下只使用完整的 standard layer，並同步更新選峰測試契約。這是可回滾且不影響 z5 以上地形顯示的最小修正。

## 測試與量化驗收

修正前公開頁：`DOMContentLoaded ≈661.5 ms`、`load ≈684.8 ms`；2 秒內 mutation 與 attribute mutation 均為 0；快速切換各年份可完成，2019 首次切換約 1.2 秒後 ready。

修正後歷史相關關鍵回歸為 6 個測試檔、174/174 通過；本次百名山驗證中 production `npm run build` 通過，mountain selection、atlas fullscreen 共 53/53 通過。既有 `mountain-map-marker-dialog.test.ts` 仍有 1 個字串契約失敗，與 terrain layer 修改無關，未以修改程式碼掩蓋；`git diff --check` 通過。

完整 `npm test` 的失敗為 22 個測試檔、47 項測試與 2 個 unhandled rejection，失敗分布在既有首頁搜尋、camera fixture、文章、版面契約與圖片測試；其中原本 Heritage 1574 測試已因本次修正通過。文章照片單獨準備流程成功完成缺失資產下載。

## 部署與公開驗證

歷史修正 Commit：`331a4b5 fix atlas map rendering and fullscreen stability`。百名山修正將另以獨立 commit 部署，便於回滾。

GitHub Actions workflow：`51260966792`，結果 `completed success`。公開歷史頁：<https://cw91020251212.github.io/Japan-live-camera/atlas/history/>，HTTP 200。公開 HTML 實際引用：`/Japan-live-camera/atlas/assets/history-map-_zkHvMfr.js`；bundle 下載約 342 KB，包含 `requestAnimationFrame`。本次驗證時間約 2026-12-23 13:59（UTC+8），執行環境為 Manus Sandbox 的 curl／靜態公開頁驗證。公開頁仍需在真實 Chrome／Safari 手機上補做 FPS 與長任務觀測，本環境沒有真機矩陣。

## 剩餘風險與後續

第一，完整全站測試仍需另行整理 22 個既有 fixture／內容契約失敗；它們不應與本次歷史地圖修正混為一談，但會降低 workflow 的整體可信度。第二，尚未取得 Safari、iPhone、Android 真機的 FPS、長任務與記憶體曲線。第三，Vite 仍提示部分既有 chunk 超過 500 KB，這是 bundle 分割優化議題，不是本次歷史地圖震動根因，也未在本次引入依賴或大幅重構。

建議下一步是在專案維護者可用的 Chrome mobile emulation、Safari／iPhone 真機及慢速網路下，重測首次載入、快速切換、縮放拖曳、重複進出與 5–10 分鐘連續操作；再集中修復全站既有 fixture 測試，而不是繞過 workflow 保護。
