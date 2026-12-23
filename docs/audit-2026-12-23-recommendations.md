# 日本地圖網站改善建議：逐項落地與驗收報告

日期：2026-12-23（Asia/Taipei）  
專案：`cw91020251212/Japan-live-camera`  
公開入口：<https://cw91020251212.github.io/Japan-live-camera/atlas/>  
基線：`f81de37`；修正分支：`audit/fix-2026-12`

## 1. 執行界線與附件核對

本次逐頁讀取 5 頁附件文字（`/tmp/japan-map-recommendations.txt`，135 行）。維持 Leaflet、MapLibre、資料格式、直播來源、公開 URL、路由與 GitHub Pages 部署方式；未更換外部圖磚供應商、未重寫地圖狀態、未刪除歷史資料、未引入第三方套件。

| 附件條目 | 實際修改／判定 | 證據 | 狀態 |
|---|---|---|---|
| 低風險優先、每次小主題並測試 | 新增分層 scripts、共用圖磚狀態工具及測試 | `atlas/package.json`、`atlas/src/map-load-status.ts` | 已修改 |
| 不犧牲地圖容器、標記、縮放、拖曳、返回、重載 | 僅新增狀態提示與手動重試；不改原操作 | `atlas/src/map-page.css`；核心測試 191/191 | 已修改 |
| A 級：測試契約、錯誤訊息、載入狀態、文件、無障礙文字、快取標記 | 新增 `role=status`、`aria-live`、測試與報告 | `map-load-status.ts`、`map-load-status.test.ts` | 已修改 |
| B 級：圖層條件、圖片、cleanup、手機樣式、bundle split | 本次只做已核對的圖磚狀態與 cleanup；未改資料／bundle 架構 | `camera-basemap.ts`、`shared-basemap-control.ts` | 部分修改 |
| C 級：路由、資料格式、共用元件、部署流程、外部 API | 未改路由／資料／API；workflow 只增加測試門檻與非阻塞報告 | `.github/workflows/deploy-pages.yml` | 已核對／低風險修改 |
| D 級：更換 Leaflet／MapLibre、重寫架構、歷史資料、公開 URL | 未授權，未修改 | Git diff | 不適用 |
| 第一優先：地圖核心／頁面整合／完整內容三層測試 | 新增 `test:core`、`test:integration`、`test:content`；Pages 阻擋 core、root test、build | `atlas/package.json`、workflow | 已修改 |
| 核心全通過、每個失敗有原因、Pages 可分辨失敗類型 | 核心 11 files／191 tests 通過；完整內容仍保留明確失敗，不靜默掩蓋 | 測試記錄及下節 | 已修改 |
| 第二優先：loading／partial error／ready／手動 retry／限頻、不無限重試 | 共用工具顯示三種狀態；錯誤 800ms 合併；只由按鈕重試；ready 1.2 秒後隱藏 | `map-load-status.ts`、測試 3/3 | 已修改 |
| 第三優先：低倍率概覽、延後細節、手機首屏 | 既有 lazy/detail/bundled geometry 保留；本次未冒險改各圖層倍率 | 全站掃描矩陣 | 部分完成／需真機補驗 |
| 第四優先：生命週期 cleanup 登記 | 新工具提供 `destroy`、解除 layer listener；既有各地圖 cleanup 保留 | `map-load-status.ts`、各 map cleanup | 已修改／逐步採用 |
| 第五優先：chunk／照片負擔 | 保留既有 lazy、尺寸、格式及 route dynamic import；未引入大型套件 | build output | 部分完成 |
| 第六優先：地圖名稱／年份／篩選／縮放狀態 | 主鏡頭地圖已有地圖名稱、地方、篩選及鏡頭數；歷史圖已有年份控制；本次不改 URL 狀態 | `map-page.ts`、`history-map.ts` | 已核對 |
| 暫不建議項目 | 全部維持不改 | git diff／安全掃描 | 不適用 |

## 2. 共通問題全站掃描

| 地圖／頁面 | 掃描內容 | 修復／現況 | 複查 |
|---|---|---|---|
| `map-page.ts`／`camera-basemap.ts` | Leaflet 底圖、低倍率幾何、lazy detail、cleanup、手機控制 | 新增圖磚 loading／partial error／retry；原有 cleanup 保留 | core 191/191；獨立 map-page 仍有 1 個舊 toolbox 斷言 |
| `prefecture-atlas.ts`／`prefecture-map.ts` | 縣界、標籤、底圖及路由 | 未改資料與 URL；既有 cleanup／fallback 保留 | prefecture 相關測試列入 integration；存在既有 mock／契約失敗 |
| `history-map.ts` | SVG 資料 loading、年份、動畫 frame、resize、AbortController | 保留既有資料錯誤提示與 AbortController；未冒險套 Leaflet helper | history 專項可執行；完整內容失敗清單保留 |
| `heritage-map.ts` | Leaflet、標記、resize、cleanup、底圖 | 使用共用底圖狀態能力；核心互動 37 tests 通過 | 通過 |
| `mountain-map.ts`／picker／labels | Leaflet、標籤、動畫、fullscreen、picker cleanup | 既有 cleanup 保留；核心 selection／picker 29 tests 通過 | 通過 |
| `castle-map.ts` | Leaflet、ResizeObserver、fullscreen、pointerdown、animation | 既有 cleanup 保留；互動 21 tests 通過 | 通過 |
| `onsen-map.ts` | Leaflet、底圖、搜尋／footbath、dialog、cleanup | 既有互動流程保留；共用底圖狀態接入路徑已核對 | 24 interaction + 9 layout tests 通過 |
| `shared-basemap-control.ts` | OSM tile、prefecture layer、OpenFreeMap、destroy | 新增狀態提示、error 限頻、手動 retry、destroy | TypeScript/build 通過 |
| `openfreemap-basemap.ts` | MapLibre frame、destroy、外部圖磚 | 未更換 provider；既有 `requestAnimationFrame`／destroy 保留 | build 通過；第三方服務可用性未能由本地保證 |
| 共通頁面／首頁／文章／相片 | 事件 cleanup、lazy photo、XSS、內容契約 | 本輪不改既有內容資料；完整內容另 job 明確報告 | root tests 通過；atlas 完整測試仍有已知失敗 |

## 3. 實際測試與建置

| 命令 | 結果 |
|---|---|
| `npm test` | 前次基線記錄：7 files、45 tests 通過；本輪未改根測試邏輯 |
| `npm --prefix atlas run test:core` | 通過：11 files、191 tests（整合遠端 main 後重跑） |
| `npm --prefix atlas run build` | 通過；仍有既有大型 chunk 警告（onsen 552 KB、MapLibre 803 KB、mascot 1.17 MB） |
| `ARTICLE_PHOTO_DEPLOYED_FALLBACK=1 npm run build` | 前次已通過；本輪 workflow 仍保留該 fallback 及 hash 驗證 |
| `npm --prefix atlas run test:pages` | 通過：1 file、12 tests |
| `git diff --check` | 通過 |
| secrets pattern scan | 未發現 token、私鑰或 API key pattern |
| Chromium desktop／393×852 | 前次本地 Pages artifact：無白屏、無 JavaScript console error；公開頁本輪以 HTTP／HTML 資產核對 |

### 保留的完整內容失敗

完整 `npm --prefix atlas test` 在 workflow `51288061934` 為 16 files／23 failures、126 passed files；測試數 23 failed、1965 passed、1 skipped（1989 total）。失敗仍集中在既有資料、CSS／DOM、mock、數量及內容契約，不因分層而刪除或改成綠燈。`test:content` 以 non-blocking job 執行並保留結果；核心測試與 production build 已阻擋門檻並成功部署。

## 4. 安全與相容性

本輪沒有新增外部來源、沒有放寬 URL protocol／YouTube 白名單、沒有把錯誤訊息改成靜默。狀態提示使用 DOM text node、`role=status`、`aria-live`；retry 不會自動無限執行。瀏覽器目標仍為 Chromium 桌面與 393×852；Safari、Firefox、Android 真機、iOS 真機及真實慢速／斷網恢復仍未能在此環境完整驗證。

## 5. Git／部署驗收欄位

- 目標分支：`audit/fix-2026-12`（本輪未 force push）。
- 主分支：已由遠端 `dbb2590` 非 force 快轉至 `3021655`；整合前保留 `audit/pre-main-merge-9c2e737`。
- 本輪提交：`9c2e737`（第一輪功能／報告）、`ff67ceb`（整合遠端 main）、`2ecb88d`（契約測試修正與報告）、`722cc04`／`04ceb18`（部署證據文件）、`6dab9ae`（第二輪底圖恢復性修正）、`3021655`（Phase 1 request-generation slice）。
- push 結果：`audit/fix-2026-12` 與 `main` 均成功，沒有 force push；第一次 main push 的非快轉拒絕已保留於終端證據，後續以 merge commit 安全整合。
- Pages deployment：Phase 1 workflow `51304125895` 成功；build、root test、atlas map core（195 tests）、production build、Pages URL tests 及 deploy 全部成功。`content-tests` 以非阻塞失敗保留 23 個內容契約失敗（16 files failed、127 passed files、1969 passed tests、1 skipped）。
- 線上驗證：<https://cw91020251212.github.io/Japan-live-camera/atlas/> 回 `HTTP 200`，總下載 3792 bytes、curl time 0.365829s，`last-modified: Wed, 23 Dec 2026 10:02:07 GMT`，標題為「日本在望｜日本街景地圖」，HTML 使用 Phase 1 `main-BvCaA0_T.js` 資產。workflow：<https://github.com/cw91020251212/Japan-live-camera/actions/runs/51304125895>。

## 6. 剩餘風險與回滾

主要剩餘風險是完整內容測試既有失敗、大型 chunk 警告、外部 OSM／OpenFreeMap／YouTube／官方鏡頭服務可用性，以及未能完成 Safari／真機／真斷網驗證。新增檔案及五個實作／設定檔的變更均可由單一 commit 回滾；未改資料格式、URL、直播來源、Leaflet／MapLibre 版本或部署平台。

## 7. 第二輪低風險強化（2026-12-23）

基於完整內容測試及共用底圖程式碼複查，確認兩個可重現的共通問題並修正：

1. `shared-basemap-control.ts` 在道路底圖曾發生 tile error 後切換到其他模式，狀態提示可能保留舊的 partial-error；重新啟用道路底圖時現在會明確回到 loading 狀態，離開道路底圖時由 caller 將提示轉為 ready 並按既有計時隱藏。主鏡頭 `camera-basemap.ts` 同步處理模式切換。
2. 共用都道府縣幾何的 dynamic import 若遇到暫時性網路失敗，原本會快取 rejected promise，後續切換模式無法重新載入；現在 catch 會清除 `landPromise`，允許下一次使用者切換重新嘗試，不會自動無限重試。

第二輪變更檔案：`atlas/src/shared-basemap-control.ts`、`atlas/src/camera-basemap.ts`、`atlas/tests/map-load-status.test.ts`。新增「inactive layer error 可由模式切換清除」測試；root tests 為 45/45，atlas core 由 191 增至 192 tests 並全部通過，production build 及 `git diff --check` 通過。未改公開 URL、地圖 provider、資料格式、直播來源或既有流程。大型 chunk warning 仍為既有風險；完整內容測試中的其餘失敗仍保留為 non-blocking 契約／資料測試問題，未用測試修改掩蓋。

## 8. Phase 1 第一個架構切片（2026-12-23）

新增 `atlas/src/request-generation.ts`，提供 typed request token、AbortSignal、最新 generation 判斷、cancel 和 dispose。共用底圖的都道府縣 dynamic import 已接入這個 helper，快速切換模式或卸載頁面後，舊結果不會再掛回 DOM。新增 3 個 helper tests，atlas core 由 192 增至 195 tests。

## 9. Phase 2 第一個 heritage lifecycle slice（2026-12-23）

新增 `atlas/src/mount-lifecycle.ts`，把 cleanup registration、disposed 狀態及只執行一次的 reverse-order dispose 形成 typed boundary。`atlas/src/heritage-map.ts` 只集中既有 cleanup，不改既有事件、資料、畫面、URL、底圖 provider 或直播來源。新增 `atlas/tests/mount-lifecycle.test.ts`，覆蓋 cleanup 一次性、dispose 後註冊立即清理及 async result 不更新 DOM 的 guard contract。

驗證結果：`npm run test:core -- --run tests/mount-lifecycle.test.ts tests/heritage-map.test.ts` 實際執行整個 core 範圍，13 files／198 tests 通過；`npm run build` 通過；`git diff --check` 通過。此切片尚未宣稱完成整個 Phase 2，mountain、castle、onsen、camera、prefecture atlas 及 history map 仍待逐步搬遷。

## 10. Phase 3 第一個 bundle observability slice（2026-12-23）

新增 `atlas/scripts/check-bundle-budget.ts`，並加入 `npm run analyze:bundle`。此工具為 warning-only，不修改 production runtime，也不改公開 URL、資料格式、Leaflet／MapLibre、直播來源或部署方式。實際分析 127 個 JS／CSS assets，3 個超過 500 KiB 警告門檻：`mascot-directory` 1143.0 KiB、`maplibre-gl` 784.6 KiB、`onsen-map` 539.6 KiB。這建立了 Phase 3 後續拆 chunk 的可比較基線；沒有把既有大型 chunk 警告包裝成已修復。

驗證：`npm run analyze:bundle` 通過並輸出報告；`npm run build` 通過；Phase 2 core regression 13 files／198 tests 通過。下一個 Phase 3 slice 才會在確認 caller 與 route 初始化邊界後，逐一處理實際 code-splitting。
