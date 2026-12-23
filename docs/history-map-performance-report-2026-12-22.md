# 日本歷史疆界地圖：診斷與最小修正版報告

日期：2026-12-22（+08:00）

## 執行前資料確認

| 項目 | 已確認內容 |
|---|---|
| 前端框架 | TypeScript + Vite；不是 React/Vue |
| 地圖實作 | 自製 SVG 地圖與 `atlas-viewport.ts`，不是 Leaflet/Mapbox |
| 歷史疆界資料 | `atlas/public/history-data/` 下的 History Omakase / 本田健一氏・農林水產省農業集落界復原、CODH/MLIT 歷史行政區域資料，以及 MLIT N03-2019 共享底圖與海岸線；沿用原專案既有來源，未更換定義或範圍 |
| 可修改原始碼 | `https://github.com/cw91020251212/Japan-live-camera`，分支 `main`，診斷基準 commit `b48dc58` |
| 目標路徑 | `https://cw91020251212.github.io/Japan-live-camera/atlas/history/`；使用者提供的 `/atlas/` 是入口頁 |
| 優先裝置 | 未另外指定；修正保留桌面、手機、全螢幕及 reduced-motion 路徑 |

## 根因診斷

1. `atlas/src/history-map.ts` 原本的更新按鈕直接呼叫 `window.location.reload()`。它只刷新整個頁面，沒有重抓資料版本、沒有更新狀態，也沒有在頁面內清理及重建目前的圖層。
2. 2019 現代圖層切回其他年代時，`select()` 原本也會把下一個年代寫入 `sessionStorage` 後整頁 reload。這會重新執行 app shell、路由、CSS 與地圖初始化，造成明顯的切換延遲。
3. 歷史 GeoJSON 原本沒有共同的資料版本錨點；各請求使用固定路徑，刷新無法證明資料是否真的更新，也沒有版本/時間/狀態可供使用者核對。
4. 原本程式已有有效的延遲載入、現代 2019 圖層分批 SVG 生成、AbortSignal、ResizeObserver cleanup 與 label collision 限縮；本次保留這些機制，沒有以延遲、隱藏圖層或降低資料解析度掩蓋卡頓。
5. 目前歷史資料總量約 15.36 MB，首屏幕末資料只需兩個 GeoJSON 請求；修正後 manifest 與首屏資料並行，沒有新增首屏的串行等待。

## 修改內容

- 新增 `atlas/public/history-data/manifest.json`：含資料 SHA-256 版本、更新時間 `2026-12-20T16:17:21Z`、11 個資料檔、總 bytes、各年代 feature 數及既有來源範圍。
- 在 `history-map.ts` 新增 manifest 驗證與 `dataUrl()` 集中版本化 URL。首次載入讀取 manifest 並顯示「資料版本／資料更新」；manifest 失敗時仍保留目前地圖載入並明確顯示狀態。
- 更新按鈕改為原地更新：重新抓 manifest、使用新 cache-busting token 重抓目前資料、清理舊 SVG、遞增 render generation、取消過期結果回寫，並在更新期間停用按鈕，防止重複點擊。
- 移除 2019 切片切換的整頁 reload；保留原本的兩個 animation frame 讓大 DOM 清理與下一次 GeoJSON/SVG 建立分開執行。
- 保留原有年代、資料來源、圖層、標籤、縮放、拖曳、定位、五畿七道與手機版版面。

## 效能與資源比較

這次沒有可用的真實使用者瀏覽器 Performance trace，因此下列數字分成「可量測基準」與「尚未宣稱的體感改善」。

| 指標 | 原公開版本基準 | 本地修正版 | 結論 |
|---|---:|---:|---|
| 歷史地圖初始 JS chunk | 335,253 bytes | 336,840 bytes | +1,587 bytes；加入 manifest/原地更新邏輯，沒有新增大型依賴 |
| 歷史地圖 CSS chunk | 13,778 bytes | 13,910 bytes | +132 bytes |
| 歷史 GeoJSON | 11 檔、15,364,750 bytes | 同值 | 資料未縮減、未改解析度 |
| 首屏歷史資料 | 幕末 dissolved + internal border，2 個資料請求 | 同樣 2 個，與 manifest 並行 | 沒有把版本檢查串在首屏資料前 |
| 2019 → 其他年代 | 整頁 reload | 原地清理/切換 | 消除 shell、路由與整頁重建成本；實際 ms 需真實瀏覽器 trace |
| 更新操作 | 只 reload 畫面，無資料版本 | manifest + 版本化資料重抓 | 更新具有可驗證資料觸及與狀態 |

## 驗證證據

### 建置與靜態部署

- `npm run build`：通過；`tsc --noEmit && vite build` 成功，255 modules transformed。
- 本地靜態伺服器驗證：`index.html` HTTP 200、`history-data/manifest.json` HTTP 200（542 bytes）、`provinces-1868-dissolved.geojson` HTTP 200（1,103,488 bytes）、`prefectures-1920.geojson` HTTP 200（2,866,029 bytes）。
- `git diff --check`：通過。
- 本次驗證的本地 branch 工作樹包含 `history-map.ts`、`history-map.css` 與新增 manifest；未推送到 GitHub。

### 資料正確性核對

| 核對項目 | 證據 |
|---|---|
| manifest hash | 計算值與 manifest 相同：`sha256-028916455f7cb25d22aa32b3b7c8cc60dedaeca08ba3434fff946db06e52e037` |
| 檔案數與大小 | 11 / 15,364,750 bytes，與 manifest 完全相同 |
| 幕末 dissolved | 68 features |
| 1868 原始切片 | 73 features |
| 1920 / 1950 / 2000 | 各 47 features |
| 來源、年代、範圍 | 沿用原 `history-map.ts` 來源說明與資料欄位驗證；沒有新增未證實的歷史疆界 |
| 1950 特殊狀態 | 保留原有「沖繩及奄美當時由美國軍政管理，不等於日本政府直接施政」提示 |
| 來源歧義 | 本次未新增資料定義；原始資料若需重新定義，仍應標示 `[請確認：歷史疆界資料來源與定義]`，本修正沒有自行補史 |

### 程式碼審查

- 單一 refresh click listener：PASS。
- 集中版本化資料 URL：PASS。
- 歷史地圖內無 `window.location.reload`：PASS。
- `fetchJson` 使用 AbortSignal：PASS。
- ResizeObserver disconnect 與 window resize listener removal：PASS。
- 重複更新 guard `if(dataRefreshing)return`：PASS。
- manifest、更新流程與歷史資料失敗均有 catch/狀態文字：PASS。
- 過期舊請求以 `renderGeneration` 阻止回寫：PASS（幕末與 2019 路徑）。

### 回歸與極端案例狀態

| 案例 | 結果 |
|---|---|
| 首次載入 | 本地建置與靜態資料可讀；manifest 與幕末資料並行 |
| 圖層切換、縮放、拖曳、標籤 | 原有程式碼未移除；建置通過；未有可用瀏覽器做實際手勢 trace |
| 更新重複點擊 | `dataRefreshing` guard + disabled 按鈕 |
| 更新失敗 | 保留目前 SVG，顯示錯誤狀態 |
| manifest 失敗 | 顯示版本不可用，仍以目前資料載入 |
| 慢速網路 | AbortSignal/既有分批 render 保留；更新不會並行堆積 |
| 空/錯誤 GeoJSON | 既有 feature count、來源日期、line collection 驗證保留 |
| 重新整理 | 仍可正常重新建立頁面；pending year 的 sessionStorage 相容路徑保留 |
| 手機低效能 | 不新增依賴、不降低互動；手機 CSS/觸控路徑保留 |

完整原專案測試套件結果為 1,910 passed、55 failed、1 skipped、2 unhandled errors；失敗集中於首頁、LIVE CAM、照片與既有版面契約，並非本次歷史地圖檔案。因沒有專門 history-map Vitest suite，不能把完整套件結果宣稱為全綠；本次可直接相關的 TypeScript/Vite build、manifest hash、靜態資源與程式碼檢查均通過。

## 可交付檔案

- `atlas/src/history-map.ts`
- `atlas/src/history-map.css`
- `atlas/public/history-data/manifest.json`

## 部署狀態與剩餘風險

目前公開網址 `https://cw91020251212.github.io/Japan-live-camera/atlas/history/` 尚未包含本地修正，因本次工作沒有 GitHub push/Pages deploy 授權；不能提供虛假的「已部署」URL。將上述三個檔案提交到 `cw91020251212/Japan-live-camera` 的 `main` 後，沿用現有 GitHub Pages workflow 即可部署，既有 URL 不需更改。

真正的首次可互動時間、更新完成時間、手機 FPS、慢速網路 waterfall 與線上請求數，仍需在部署後以 Chrome DevTools/Lighthouse 或 WebPageTest 實測；本報告只提供本地可重現的建置、資源大小、資料完整性與靜態程式碼證據。

## 最終問題表

| 問題 | 根因 | 修正方式 | 驗證證據 | 剩餘風險 |
|---|---|---|---|---|
| 更新按鈕像只刷新畫面 | `window.location.reload()`，無版本/狀態 | manifest + 原地重抓 + cache-busting + 狀態列 | build、manifest hash、source check | 尚未線上部署 |
| 2019 切回年代卡頓 | 整頁 reload 重建整個 app | render generation + 分幀清理/原地切換 | 無 reload 靜態檢查、build | 需真機 trace 量化 ms |
| 資料同步不可證明 | 固定 URL，無共同版本錨點 | 11 檔 manifest、SHA-256、updatedAt | 11/11、bytes/hash/features 全吻合 | 發布新資料時必須同步更新 manifest |
| 過期請求可能回寫 | 非所有流程都有版本世代判斷 | 更新遞增 generation，幕末流程加 generation guard | source check、build | domain/static 仍依 AbortSignal 與單次 promise；需瀏覽器壓測 |
| 初始載入可能被版本檢查拖慢 | 新增 manifest 請求風險 | manifest 與幕末資料並行 | source flow、靜態 build | 真實 CDN/手機 RTT 未量測 |
| 全套測試不全綠 | 原專案已有非本任務測試失敗 | 未修改無關功能，分離報告 | 1,910 passed / 55 failed / 2 errors | 需另開任務處理既有測試基線 |
