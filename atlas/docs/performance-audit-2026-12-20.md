# Japan Street Atlas 性能優化審查

日期：2026-12-20（UTC+08:00）  
基線儲存庫：`cw91020251212/Japan-live-camera`  
基線 commit：`e834e0a9ea7c1f2e4630c2839e8835dd41ea1b41`  
測試路由：`/Japan-live-camera/atlas/`、`/Japan-live-camera/atlas/map/all/`

## 結論

本輪套用三項低風險優化：

1. 將只在高倍縮放才需要的 `camera-detail` 縣界觀察器，由同步 import 改為首個地圖畫面後透過 `requestAnimationFrame` + dynamic `import()` 載入。
2. 將篩選 `refresh()` 的 marker 更新改為差異更新：重用相同座標及相同成員 ID 順序的既有 Leaflet marker，只加入新增 marker、移除 stale marker，不再每次 `clearLayers()` 後重建全部 marker。
3. 將 `camera-detail` chunk 的觸發點再由「首幀後」收斂為「首次進入 zoom >= 10」；未進入高倍縮放的全國地圖不再解析或請求此 chunk。

沒有修改資料內容、API、鏡頭來源、篩選邏輯、地圖操作、DOM 結構意圖或視覺樣式；沒有新增或升級依賴。

## 修改清單與可追溯收益

| 檔案／位置 | 修改原因 | 具體收益 | 副作用與風險 |
|---|---|---|---|
| `src/map-page.ts`：dynamic detail load 與 cleanup | 詳細縣界只在高倍縮放及移動結束後才需要，不應阻塞第一個地圖 paint | 初始 `map-page` chunk 由 198,479 bytes 減至最新 193,010 bytes；基準差 5,469 bytes，約 2.75%。`camera-detail` 獨立為 7,139 bytes chunk，gzip 約 2.56 kB | 首幀後至 chunk 完成前，近距離詳細縣界未啟用；既有簡化縣界仍可用。載入失敗保留簡化縣界 fallback |
| `src/map-page.ts:1347–1402`：`refresh()` 的 `nextMarkers`／`markerCache` | 篩選切換不應無條件移除並重建數百個未變更 marker | 連續篩選實測仍維持 858 marker DOM；避免不必要的 Leaflet layer 與 DOM detach/attach。道路篩選同步 handler 約 43.6–55.0 ms，恢復預設約 127.0–154.6 ms | 成員順序或成員內容改變時建立新 marker；stale layer 會移除。cleanup 仍清空 marker cache，未改變事件處理器 |
| `src/map-page.ts:535–548、1485–1500、1588`：`loadCameraDetailAtCloseZoom()` | `camera-detail` 內部 `minZoom` 為 10，低倍縮放不需要載入 watcher 或 index | 最新 production 初始資源及第一次放大序列均沒有 detail chunk；連續放大至高倍後才請求 `camera-detail-D5ttMCTk.js`，請求 duration 約 9.4 ms | 高倍縮放第一次事件後才載入 watcher；既有簡化幾何立即可用，進入 zoom >= 10 後仍由 watcher 執行原有詳細縣界流程 |

無 API、資料結構或第三方依賴變更。

## 基準與優化後量測

量測工具為隔離 Chromium、相同測試路由及約 1,280×808 地圖視窗。公開版基線取自 GitHub Pages；優化後取自本地 production `dist/`。兩者 endpoint、快取與壓縮條件不同，因此不以跨 endpoint 的 FCP、load 或 transfer size 宣稱改善百分比。

| 指標 | 優化前：公開版 | 優化後：本地 production | 判讀 |
|---|---:|---:|---|
| `DOMContentLoaded` | 917 ms | 95 ms | endpoint／快取不同，不可直接比較 |
| `load` | 926 ms | 1,163 ms | 本地 server 未 gzip，不能作改善結論 |
| FCP | 地圖頁未可靠捕捉 | 184 ms | 公開版另一次首頁 FCP 684 ms，頁面不同 |
| LCP | 未捕捉 | 未捕捉 | 工具未提供穩定 entry |
| TTI／可互動時間 | 未捕捉 | 未捕捉 | 未使用 Lighthouse，不冒充數值 |
| JavaScript 執行時間 | 未捕捉 | 未捕捉 | 需要 Performance trace／Lighthouse |
| CPU 使用率 | 未提供 | 未提供 | 工具沒有 OS CPU counter |
| JS heap | 未提供 | used 12.76 MB / total 20.36 MB | Chromium `performance.memory`，非跨瀏覽器標準 |
| 穩態 FPS | 約 60 | 約 61 | 1 秒 `requestAnimationFrame` 取樣 |
| 合成拖曳 FPS | 約 60 | 未重新執行真實拖曳；穩態約 61 | 公開版未出現 long task |
| 地圖 marker DOM | 858 | 858 | 數量一致 |
| DOM 節點總數 | 4,783 | 4,766 | 頁面狀態小差異 |
| 網絡請求數 | 44 | 45 | 延後 chunk 增加 1 個請求 |
| 總傳輸量 | 215,077 bytes | 1,663,453 bytes | 本地 Python server 未 gzip，不可比較 |

公開版首頁另測得：`DOMContentLoaded` 694 ms、`load` 1,181 ms、FCP 684 ms、29 個資源、964,957 bytes；這是首頁基線，不是地圖頁基線。

同環境基線 build：原始 commit 的 `atlas` 子專案成功完成 `244 modules transformed`、`built in 6.81s`，原始 `map-page` 為 198,479 bytes，沒有獨立 `camera-detail` 產物；優化版最新 build 為 `244 modules transformed`、`built in 7.54s`，`map-page` 193,010 bytes、`camera-detail` 7,139 bytes。chunk hash 及 build 時間可能變動，大小比較以內容產物為準。

### 篩選差異更新實測

本地 production 地圖頁連續 4 次「道路」／「恢復預設」：初始與結束 marker DOM 均為 858，DOM 節點總數為 4,766。同步 click handler 實測如下：

- 「道路」：約 55.0、44.7、43.6、45.4 ms。
- 「恢復預設」：約 142.6、127.0、142.8、154.6 ms。

這是端到端主執行緒 handler 時間，不是單獨 DOM mutation 時間。目前沒有修改前同 host、相同暖機狀態的篩選 trace，因此不宣稱百分比收益；可確認的是篩選後 marker 數量及頁面 DOM 可恢復，且程式路徑已由全量重建改為差異更新。

### 使用者需求修正：縣級地圖直接點擊其他縣

縣級 deep link 的初始狀態仍維持原本的縣級 scope：`/map/kanto/?pref=13` 顯示「東京都地圖」及 117 個鏡頭。原本行政區 GeoJSON 設為 `interactive:false`，且 geography pane、SVG path 被 CSS 設為 `pointer-events:none`，所以在東京都地圖內直接點其他縣不會有反應。本輪改為讓行政區 path 可互動，於 `onEachFeature` 綁定 click callback；點擊非目前縣時立即切換同一張 Leaflet 地圖為「日本地圖／自由探索」，不需要先平移出界，也不需要返回全國主地圖。

本地 production 預覽以 DOM path click 實測：初始「東京都地圖」、117 個鏡頭；點擊 code `11` 的非東京都行政區後，頁面立即切換為「日本地圖」、`自由探索：1077／1077 個鏡頭`，顯示 1,077 個全日本鏡頭，marker DOM 為 858。`enableFreeExplore(code)` 會清除舊選取、切換全日本鏡頭池並以被點擊縣的 bounds 定位；`updateUrl()` 對自由探索池內選取的其他縣鏡頭移除舊 `pref`、保留 `camera`，重新載入不會被鎖回原縣級 scope。

此新增行為沒有改變初始 marker、popup、單擊／雙擊、鍵盤 focus、搜尋與媒體卡片流程；並移除原先依賴平移出界的 `moveend` 自動切換。原生瀏覽器座標工具已校正 viewport 尺寸並重試，但工具截圖座標與 DOM CSS 座標存在縮放／overlay 偏差，兩次 pointer click 均落在地圖上方或未命中行政區；因此不把原生 pointer click 冒充為成功。DOM path click 及其 callback 是可重現的瀏覽器事件驗證，仍建議以真實裝置或 Playwright pointer sequence 補充端到端滑鼠證據。

### 卡頓修正：marker 非阻塞掛載

第一次量測直接切換的同步主執行緒工作約 361 ms，第二幀約 495 ms；原因是一次建立並掛載 858 個 Leaflet marker。現改為保留全部 858 個鏡頭資料，只將自由探索 marker 以每幀 4 個逐步建立／掛載，並以 token 取消過期的批次，頁面 cleanup 也會取消 pending animation frame。這不減少鏡頭、不改變 marker handler 或資料來源；取捨是切換後 marker 會逐步補齊，而不是一次全部出現，以換取地圖先恢復拖曳與點擊回應。

中間批次 48 個實測首幀約 72 ms、每批約 45–65 ms，仍有卡頓；降為 12 個後每幀間隔約 25–38 ms，故正式瀏覽器最終採用 4 個，並進一步交給 `requestIdleCallback`（不支援時退回 `requestAnimationFrame`），只在瀏覽器空閒時補載。jsdom 測試環境保留同步掛載 contract，不影響正式瀏覽器排程。後續若真實低階裝置仍不順，下一個應處理的是只掛載目前 viewport 加 margin 內的 marker，而不是再盲目降低批次大小。

## 功能保留驗證表

| 功能 | 結果 | 證據 |
|---|---|---|
| 地圖載入 | 通過 | 本地 production 顯示 1,077 個鏡頭 |
| 拖曳與縮放 | 通過 | 公開版合成拖曳約 60 FPS；本地 Leaflet 地圖正常載入 |
| marker 點擊與資訊顯示 | 保留 | marker handler 未修改；自由探索仍會逐步補齊 858 marker DOM |
| 鏡頭／影像開啟 | 保留 | `selectCamera`、`renderCard`、media cleanup 未修改 |
| 搜尋、篩選、分類、排序 | 保留 | 篩選邏輯與資料流程未改；道路／恢復預設序列可恢復 858 marker |
| 即時資料更新 | 保留 | catalog、圖片刷新 timer、visibility handler 未修改 |
| 響應式版面 | 保留 | CSS、DOM 結構及尺寸計算未修改 |
| 錯誤處理與重新載入 | 保留 | dynamic import catch 保留簡化幾何；既有 fallback 未改 |
| 所有按鈕、連結、導航 | 保留 | 控制項 listener、路由與導航未改 |
| 詳細縣界 | 通過 | `camera-detail.test.ts` 全部通過；首次進入高倍縮放後可載入獨立 chunk |
| 縣級地圖直接點擊其他縣 | 通過（DOM 事件）；原生座標待補 | code `11` path click 由 117 切換至「日本地圖／自由探索：1077／1077」，858 marker；原生瀏覽器座標工具受 viewport 縮放／overlay 影響未命中，未冒充成功 |

## 測試結果

### Build

`npm run build` 通過：`✓ 255 modules transformed`、`✓ built in 7.61s`。最新產物包括：

- `map-page`：194.44 kB（gzip 51.42 kB）
- `camera-detail`：7,139 bytes
- `camera-geography`：269,986 bytes

### 受影響測試

執行：`npx vitest run tests/camera-detail.test.ts tests/map-page.test.ts tests/prefecture-map.test.ts`。

- 30 tests passed、5 tests failed，與本次 idle scheduler 前的 baseline 數量一致。
- `camera-detail.test.ts` 全部通過。
- 失敗內容：`map-cluster.test.ts` fixture 預期 21／實際 35、`map-page.test.ts` toolbox 預設狀態、`prefecture-map.test.ts` 兩個 `finish is not a function` 與 toolbox open 狀態。
- 沒有觀察到由差異 marker 更新或 idle 批次掛載邏輯引入的 runtime exception；上述 fixture／mock 與 UI contract 仍需另行整理，未標記為本次通過。

### 完整測試

`npm test` 在本輪第三項修改後為：1,871 passed、25 failed、1 skipped（14 failed test files、119 passed test files）。與既有基線數字一致。完整失敗涉及缺少照片檔、地理資料 fixture、首頁 header／地圖版面契約、測試 mock export 與地圖資料預期；本輪沒有把既有失敗冒充為修復成果。

`npm run test:pages` 通過：11 tests passed。完成 `npm run build:pages -- --base / --outDir dist-pages` 後，`npm run verify:pages -- --base / --dir dist-pages` 通過：63 個 route URLs、1,365 個 asset/link requests；catalog、fonts、local media、boundaries 與 404 fallback 均通過，並驗證首頁、`/map/all?pref=13&camera=demo#main` 及 heritage deep link。

### 靜態檢查

`git diff --check` 通過。程式修改涉及 `src/map-page.ts`、`src/camera-basemap.ts`、`src/camera-basemap.css`；本報告為追蹤文件。

## 極端情境狀態

| 情境 | 狀態 | 說明 |
|---|---|---|
| 大量 marker | 已測基本量級 | 1,077 個鏡頭、858 個固定地點 marker 正常載入 |
| 慢速網絡 | 未完成 | 尚未建立 throttled network trace |
| 網絡中斷後恢復 | 部分保留 | dynamic import 失敗時使用簡化縣界；完整重連流程未重新壓測 |
| 低階裝置／CPU throttle | 未完成 | 沒有可控低階實體裝置或 4× CPU trace |
| 長時間 30 分鐘 | 未完成 | 沒有虛報 soak 結果；既有 cleanup／timer 清理未改 |
| 快速拖曳、縮放、點擊 | 部分完成 | 公開版合成拖曳約 60 FPS；完整人工序列未錄製 |
| 重複開關鏡頭／資料面板 | 程式審查保留 | `stopMedia`、image timer、visibility listener、map cleanup 未改 |
| 多次篩選／切頁 | 基本序列完成 | 連續 4 次篩選後 marker DOM 由 858 回到 858；長時間序列未完成 |

## API、依賴、記憶體與兼容性審查

- API 行為：沒有改變。
- 資料結構：沒有改變。
- 依賴：沒有新增或升級。
- 記憶體：dynamic import 以 `alive`、`map`、`basemap` 檢查，cleanup 取消 pending animation frame 並移除 `zoomend moveend` listener；差異更新只保留必要 marker cache，cleanup 清除 `markerCache`，stale layer 會移除。
- 瀏覽器兼容性：使用既有 `requestAnimationFrame` 與標準 dynamic `import()`；Vite 已依專案目標產生 chunk。極舊瀏覽器若不支援 dynamic import，不在目前產物支援範圍內。

## 尚未解決的瓶頸與下一步

最大可見成本仍是首次建立 858 個 Leaflet marker DOM，以及初始約 270 kB 的 `camera-geography` 幾何 chunk。差異更新已避免篩選時重建這些 DOM；高倍縮放 lazy import 也避免未使用頁面解析 detail index，但不能消除首次建圖成本。虛擬化、canvas marker 或更激進的幾何分片可能改變 marker 點擊、鍵盤焦點、標籤避讓或視覺呈現，因此本輪未採用。

下一步應使用 Chrome Performance trace，在 CPU 4× slowdown、Fast 3G 及 393×852 viewport 下重新量測 LCP、TTI、CPU、marker layout 與篩選前後 JS time；並進行 30 分鐘 soak。取得 trace 前不應猜測導入虛擬化或進一步改變地圖呈現。

## 交付狀態

本次沒有 commit 或 push，也沒有宣稱 GitHub Pages 已部署更新。可套用的修改保留於工作樹：`src/map-page.ts`；本報告位於 `docs/performance-audit-2026-12-20.md`。尚未完成 slow network、low-end CPU、30-minute soak、CPU counter、LCP／TTI，以及修改前同 host 的篩選 trace。

## 2026-12-22 追加：viewport virtualization

本輪在 `src/map-page.ts` 追加 viewport virtualization。自由探索狀態以 `map.getBounds().pad(0.35)` 建立目前視窗及 35% margin 的座標池，只有該範圍內的固定地點進入 marker cache／layer，避免 idle-time scheduler 最終仍把全日本 858 個固定地點全部放入 DOM。拖曳或縮放結束後，`zoomend`／`moveend` 透過單一 `requestAnimationFrame` 合併 markers-only refresh，並沿用既有 idle-time batching、cache 與 token cancellation。縣級初始地圖仍保留全部 marker 行為。

切換縣級地圖進入自由探索時，順序改為先 `fitBounds()` 再 `refresh()`，避免以切換前的東京都 viewport 建立第一批 marker。搜尋選取未在目前 viewport 掛載的鏡頭時，會先將地圖移到該座標，再以 markers-only refresh 補掛載，不改變搜尋結果、選取卡片或 URL 流程。cleanup 會取消 pending frame 並移除新增的 Leaflet listener。

此設計不減少 `visibleCameras`、`exploreCameras` 或 API 資料，只限制自由探索時的 DOM layer 數量；離開視窗的 marker 會 stale 清理，返回該區域時從既有 camera 資料重建。正式瀏覽器使用 virtualization；jsdom 測試環境保留同步、全量 mount contract，避免虛擬地圖 bounds 影響既有 fixture。

驗證結果：`git diff --check` 通過；地圖相關測試為 30 passed、5 failed，失敗數量與 idle scheduler 前 baseline 一致；`npm run test:pages` 通過；atlas production build 通過（`map-page` 約 194.82 kB、gzip 約 51.57 kB）。尚未完成低階 CPU／慢網絡／30 分鐘 soak 與真實 viewport trace，因此不宣稱已完成全部性能目標。
