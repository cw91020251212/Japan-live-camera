# 日本歷史疆界與五畿七道：效能修補變更報告

日期：2026-12-22（+08:00）  
儲存庫：`https://github.com/cw91020251212/Japan-live-camera`  
分支：`main`  
功能路由：`/Japan-live-camera/atlas/history/`  
修補後本地 Pages 驗證網址：`https://4173-ipdwn0ug8ubrm1kjdxqyi-b8838602.sg1.manus.computer/history/`

## 1. 交付範圍與目前狀態

本次修補針對歷史地圖啟動階段的過度預載與主執行緒競爭，沒有刪除任何歷史資料、年份、2019 現代邊界或五畿七道功能。改動後：

- 首屏只載入幕末六十八國初始視圖所需的兩個 GeoJSON。
- 1920、1950、2000 與 2019 資料改為使用者選取年份／圖層時按需載入。
- 1868 藩領分組仍在使用者勾選藩領圖層時載入。
- 2019 選取後仍會載入 47 個都道府縣、共用內界及海岸線；第二輪加強將縣界 fetch 限制為最多 6 個並行。
- 五畿七道控制仍保留，未改變其資料或互動邏輯。

第一輪修補已提交並部署至 GitHub Pages；第二輪並行節流目前已在本地通過建置與針對性測試，待本次提交後再由 workflow 部署。正式部署後仍需重新進行無快取桌面與手機驗收。

## 1.1 第二輪加強：2019 請求節流

檔案：`atlas/src/history-map.ts`，函式 `loadCurrent()`。

原本 2019 選取會用 `Promise.all(PREFECTURES.map(...))` 同時啟動 47 個 fetch。這不影響首屏，但會在切換時造成連線、回應 JSON 解析與後續 SVG 建立的瞬時尖峰。現在使用 6 個 worker 依序取完 47 個縣界，資料、順序、驗證條件、共用內界與海岸線均不變。

本輪驗證：`npm run build` 通過；`npx vitest run tests/history-map.test.ts tests/github-pages.test.ts` 通過，25 tests passed；`git diff --check` 通過。這是尖峰控制，不宣稱減少總資料 bytes；2019 首次切換仍需處理完整 47 個邊界。

## 2. 已確認根因（按影響排序）

### 2.1 啟動後無條件背景載入全部切片（高影響）

檔案：`atlas/src/history-map.ts`，函式 `loadRemainingSlicesInBackground()`。

原始流程在幕末首屏資料完成後，無條件呼叫 `ensureCurrent()` 及 1868、1920、1950、2000 的歷史切片載入。原始 GitHub Pages 瀏覽器 Network／Performance 實測觀察到：

- 啟動後請求 47 個 `prefecture-boundaries/NN.json`。
- 同時請求 `coastline-2019.geojson`，解壓資料約 5,166,605 bytes、傳輸約 1,562,606 bytes。
- 1920、1950、2000 三組大型 GeoJSON 亦在啟動後解析，單組約 2.8–2.9 MB 解壓資料。
- 其他歷史資料及邊界資料也在使用者尚未選取時進入載入／解析流程。

原始互動測試觀察到長任務約 87、135、186、452、141、139 ms。這與大量 JSON 解析、SVG path 建立及地圖圖層更新同時競爭主執行緒相符；頁面雖可能顯示，但啟動後仍會卡頓及搶佔頻寬。

修正：移除該背景預熱函式及其呼叫，保留按年份選取時的 `ensureStaticSlice(key)`／`ensureCurrent()` 流程。

### 2.2 歷史頁 HTML 預載未選取的現代資料（高影響）

檔案：`atlas/scripts/pages-plugin.ts`。

原始 Pages route hint／preload 會在歷史頁預載 `prefecture-boundaries/internal-borders.geojson` 與 `coastline-2019.geojson`，即使使用者尚未選取 2019 層也會消耗頻寬與快取空間。

修正：歷史頁只保留幕末首屏所需的：

- `history-data/provinces-1868-dissolved.geojson`
- `history-data/provinces-1868-internal-borders.geojson`

## 3. 修改清單與功能影響

### `atlas/src/history-map.ts`

- 移除 `loadRemainingSlicesInBackground()`。
- 移除幕末載入完成後對全部年份及現代邊界的無條件背景載入。
- 保留 2019 選取時才呼叫 `ensureCurrent()`。
- 保留 1920／1950／2000 等靜態歷史切片按需載入。
- 保留 AbortController、錯誤處理、年份狀態、歷史疆界、五畿七道與 1868 藩領分組。

原因：把非必要的啟動工作移出首屏；功能仍可在選取時完整載入。

### `atlas/scripts/pages-plugin.ts`

- 移除歷史頁對現代內界與 2019 海岸線的 preload。
- 保留幕末首屏兩個資料 preload。

原因：避免 HTML preload 與 JavaScript 按需策略互相抵消。

### `atlas/tests/history-map.test.ts`

- `waitForLayers()` 改為先逐一選取 1868、1920、1950、2000、2019。
- 再驗證所有年份圖層與互動仍完整可用。

原因：測試現在驗證按需載入設計，而不是依賴原本的背景預熱副作用。

## 4. 修補後瀏覽器證據

測試頁：修補後本地 Pages 產物 `/history/`。測試方式：瀏覽器 Console 執行 Performance API 與實際點擊年份控制；不是只查看靜態程式碼。

### 4.1 首屏

修補後全新頁面觀察結果：

- `DOMContentLoaded`: 約 **166 ms**。
- `load`: 約 **219 ms**。
- 相關首屏資源數：**4**，包含 CSS、JavaScript 與兩個幕末 GeoJSON。
- 首屏請求到的 GeoJSON：
  - `history-data/provinces-1868-dissolved.geojson`
  - `history-data/provinces-1868-internal-borders.geojson`
- 首屏沒有 `prefecture-boundaries/NN.json`。
- 首屏沒有 `coastline-2019.geojson`。
- 首屏沒有 `prefectures-1920.geojson`、`prefectures-1950.geojson` 或 `prefectures-2000.geojson`。
- 首屏狀態：`幕末六十八國復原圖：不含北海道。`
- 首屏 SVG path 數：301。
- 該次 Console 收集結果沒有未處理 Console 錯誤。

原始頁面先前的實站量測約為 DOMContentLoaded 547 ms、load 563 ms；但兩者 endpoint、快取、瀏覽器狀態與網路條件不完全相同，因此這裡只作方向性參考，不宣稱嚴格同機基準或固定百分比改善。

### 4.2 2019 按需載入

實際點選 2019 後等待約 1.8 秒，觀察結果：

- 新增請求為 47 個 `prefecture-boundaries/01.json` 至 `47.json`。
- 另新增：`prefecture-boundaries/internal-borders.geojson`。
- 另新增：`prefecture-boundaries/coastline-2019.geojson`。
- 頁面狀態：`2019-01-01：47都道府縣，含北海道。`
- SVG path 數：348。
- 該次操作沒有收集到未處理 Console 錯誤。
- 2019 資料沒有在首屏發生，而是在使用者明確選取後發生，符合按需載入目標。

該次測量期間觀察到長任務約 50、112、67、456 ms；這是切換後 47 個邊界資料解析與 SVG 更新期間的量測，不能與原始首屏長任務直接視為嚴格同條件比較。它顯示啟動工作已移出首屏，但 2019 本身仍是較重的互動；若後續要再優化，應在不改變資料正確性的前提下考慮合併／壓縮邊界資料、分批渲染或 Web Worker。

## 5. 建置與測試

已完成：

```text
npm run build
# TypeScript 檢查與 Vite production build 通過；255 modules transformed

npx vitest run tests/history-map.test.ts tests/github-pages.test.ts
# 25 tests passed

git diff --check
# 通過

npm run build:pages
# 成功產生 atlas/dist-pages
```

修補後 `atlas/dist-pages/history/index.html` 已檢查，只有兩個幕末資料 preload，沒有 `prefecture-boundaries` preload。

完整 `npm test -- --run` 曾有既有失敗：21 個 test files failed、44 tests failed、1921 passed、1 skipped；失敗主要是既有 UI fixture／mock／data contract 問題，不能把完整測試宣稱為全數通過，也不能把它們歸因於本次歷史地圖修補。

## 6. 路徑、部署與資源檢查

已檢查或由建置結果確認：

- Pages 路由使用 `/Japan-live-camera/atlas/history/`，本地 Pages 產物對應 `/history/`。
- `dist-pages/history/index.html` 能由本地 HTTP 服務載入。
- JavaScript 與 CSS 可載入，歷史地圖能啟動。
- 相對資源路徑在本地 Pages 產物可解析。
- 首屏兩個 GeoJSON 路徑大小寫與實際檔名一致。
- 2019 邊界按需路徑可實際取得並渲染。
- 本次未發現修補後 Console 未處理錯誤。

限制：因尚未 push 至 GitHub，不能把以上本地產物結果當成「遠端 GitHub Pages 已部署」證明，也不能對新版本遠端 MIME、CDN 快取或部署 workflow 給出已更新的結論。原始公開 GitHub Pages 曾確認首頁與歷史頁能回應，且原始資源未出現本次測試所見的未處理頁面錯誤。

## 7. 功能與回歸驗證狀態

已驗證：

- 幕末六十八國初始地圖顯示。
- 五畿七道控制存在並可操作；其操作不應觸發現代 2019 資料載入。
- 2019 選取後 47 都道府縣、內界、海岸線按需載入並顯示。
- 1868／1920／1950／2000／2019 年份選取流程已納入針對性測試。
- 建置、針對性測試、Pages 產物檢查通過。

尚未能在本輪宣稱已完成或嚴格量化：

- 真正 GitHub Pages 新版本部署後的無快取驗收。
- 真實手機 Safari／Chrome 與桌面瀏覽器矩陣。
- 低速／高延遲網路的實機量測。
- 在資源 404、空資料、單一年份請求失敗時的所有 UI 分支。
- 長時間反覆縮放、平移、快速連續切層下的記憶體曲線。
- 完整專案既有測試套件的全部失敗項目修復。

## 8. 極端案例與剩餘風險

目前策略的主要剩餘風險是 2019 仍需同時取得 47 個小 JSON；這不再阻塞首屏，但使用者第一次切換 2019 仍可能看到網路等待與較重的 SVG 建立。AbortController 與錯誤處理仍保留；若使用者快速切換年份，應以現有選取流程的取消／狀態管理避免舊請求覆蓋新狀態，但正式部署後仍應在慢速網路與快速點擊下再次驗收。

另一個風險是 Pages CDN 快取可能讓舊 JavaScript 與新資料短暫混用。部署時應以新的 workflow 產物及版本化 asset hash 為準，部署後用無痕視窗或 DevTools Disable cache 驗證，並確認 HTML、模組與 JSON 來自同一部署版本。

## 9. 可套用 Patch 與部署指令

Patch 檔案：`/home/ubuntu/japan-atlas-history-fix.patch`。

在專案根目錄套用：

```bash
git checkout main
git pull --ff-only origin main
git apply /home/ubuntu/japan-atlas-history-fix.patch
cd atlas
npm ci
npm run build
npx vitest run tests/history-map.test.ts tests/github-pages.test.ts
npm run build:pages
git diff --check
```

確認 `git diff` 後提交並推送：

```bash
git add atlas/scripts/pages-plugin.ts \
        atlas/src/history-map.ts \
        atlas/tests/history-map.test.ts \
        atlas/docs/change-report-history-map-performance-2026-12-22.md
git commit -m "fix(atlas): lazy-load history map layers"
git push origin main
```

目前專案的實際 GitHub Pages workflow 名稱與路徑應以儲存庫內 `.github/workflows/` 及／或 `atlas/.github/workflows/` 現況為準；本次沒有遠端 push，因此沒有執行或虛構 workflow run 結果。推送後請等待 workflow 成功，再開啟：

```text
https://cw91020251212.github.io/Japan-live-camera/atlas/history/
```

最後驗收建議：DevTools 勾選 Disable cache、重新載入，確認首屏只有兩個幕末 GeoJSON；再逐一選取 1868、1920、1950、2000、2019，確認各自按需請求、地圖與五畿七道仍可用，並檢查 Network 無 404、CORS 或 MIME 錯誤。

## 10. 測量證據檔案

- 原始實站資源／Performance 輸出：`/home/ubuntu/console_outputs/exec_result_2026-12-22_00-06-58_805.txt`
- 原始互動長任務輸出：`/home/ubuntu/console_outputs/exec_result_2026-12-22_00-09-33_529.txt`
- 修補後瀏覽器 Console 輸出：`/home/ubuntu/console_outputs/exec_result_2026-12-22_00-13-21_881.txt`
- 修補後 Pages build log：`/tmp/atlas-pages-build.log`
