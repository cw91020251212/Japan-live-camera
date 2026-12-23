# Phase 3：三個大型 bundle 的後續改造計畫

日期：2026-12-23（Asia/Taipei）  
專案：`cw91020251212/Japan-live-camera`  
公開網站：<https://cw91020251212.github.io/Japan-live-camera/atlas/>

## 先講結論

目前有三個 production bundle 超過 500 KiB。這三個檔案已被量測並記錄，但尚未直接拆分。原因是它們分別涉及吉祥物目錄、MapLibre 底圖及溫泉地圖。三者都牽涉 route 初始化、共用資料及既有測試契約。直接改動可能令功能在首次進入頁面時失效，或令公開 URL 的深層連結出現回歸。

Phase 3 的後續工作會逐一處理，不會一次更改三個 bundle。每次只改一個載入邊界，完成測試、建置、Pages 部署及公開 URL 驗證後，才進入下一項。

## 目前量測基線

`npm run analyze:bundle` 目前分析 127 個 JS／CSS assets，結果如下：

| Bundle | 未壓縮大小 | 主要來源 | 優先級 |
|---|---:|---|---|
| `mascot-directory` | 1143.0 KiB | `mascot-directory.ts` 及相關預覽、靜態嵌入模組 | 高 |
| `maplibre-gl` | 784.6 KiB | `openfreemap-basemap.ts` 與 MapLibre 路徑 | 高 |
| `onsen-map` | 539.6 KiB | `onsen-map.ts` 及溫泉資料、圖片與互動模組 | 中高 |

這些數字是目前未壓縮的 JavaScript／CSS asset 大小。它們不是下載時間，也不等於使用者每次都會完整下載。實際改善前後必須同時記錄 asset 大小、gzip 大小、首次進入 route 的請求數及頁面互動是否正常。

## 一、吉祥物目錄 bundle

### 現況

主要入口是 `atlas/src/mascot-directory.ts`。相關功能還包括 `mascot-previews.ts`、`mascot-static-embed-render.ts`、`mascot-static-embeds.ts` 及對應 CSS。這個 bundle 約 1143.0 KiB，是目前最大的單一 asset。

### 建議改法

先確認首頁、目錄頁及靜態嵌入頁各自需要的功能，再把非目前 route 需要的預覽資料與靜態嵌入 renderer 改為 route-level dynamic import。目錄基本列表先保留現有顯示流程。使用者點擊預覽或進入詳細內容時，才載入對應的附加模組。

改動應保留：

- 現有吉祥物名稱、排序及圖片來源
- 目錄搜尋及篩選流程
- 靜態嵌入 HTML 的輸出格式
- 現有圖片 lazy loading 及錯誤顯示
- 所有既有 route、query 及 hash 行為

### 主要風險

- 首次開啟目錄時資料未完成載入
- 預覽點擊與 dynamic import 回應順序不一致
- 靜態嵌入頁在 GitHub Pages nested base 下找不到資產
- 目錄測試與完整內容測試的數量契約受到影響

### 驗收條件

- 首頁不預載完整吉祥物目錄附加模組
- 目錄頁仍能顯示全部既有資料
- 搜尋、篩選、圖片及詳細內容流程維持原行為
- `/Japan-live-camera/atlas/` 及相關深層 URL 均可直接重新整理
- root tests、atlas core、Pages tests 及內容測試結果均有記錄
- bundle 大小與首次 route request 數量有前後比較

## 二、MapLibre bundle

### 現況

主要共用入口是 `atlas/src/openfreemap-basemap.ts`，並由 `camera-basemap.ts`、`shared-basemap-control.ts` 等底圖流程使用。MapLibre 約 784.6 KiB。它不是所有頁面都需要，但目前需要 MapLibre 的路徑與其他 Leaflet 頁面有共用初始化關係。

### 建議改法

把 MapLibre library 的載入延後到真正選擇 OpenFreeMap 或需要 MapLibre 的地圖模式時。Leaflet 頁面及 Leaflet 底圖不應因為共用 import 而預先下載 MapLibre。現有 `mountOpenFreeMap`、底圖狀態提示、重試及 destroy 行為應保留，先以 adapter 包住 dynamic import，再逐步移除不必要的靜態依賴。

### 主要風險

- MapLibre 載入期間地圖容器可能顯示錯誤狀態
- 快速切換 Leaflet／MapLibre 時舊結果可能回寫 DOM
- MapLibre destroy、ResizeObserver 及 animation frame cleanup 可能重複執行
- OpenFreeMap 第三方資源失敗時，錯誤提示不能被吞掉
- 某些 camera、castle 或 onsen 頁面可能共用同一底圖 caller

### 驗收條件

- Leaflet-only route 不下載 MapLibre bundle
- 需要 MapLibre 的 route 仍能建立、切換、重試及卸載
- 快速切換底圖不會出現 stale tile error 或舊地圖覆蓋新狀態
- 第三方圖磚失敗時仍顯示既有錯誤及重試入口
- 桌面 Chromium 及 393×852 版面均無白屏或 console error
- MapLibre gzip 大小、首次載入時間及 route request 有前後記錄

## 三、溫泉地圖 bundle

### 現況

主要入口是 `atlas/src/onsen-map.ts`，並使用溫泉地點、足湯、照片及互動資料。bundle 約 539.6 KiB。它包含完整資料及多種互動，包括搜尋、都道府縣選擇、足湯模式、目錄及詳細內容。

### 建議改法

保留溫泉地圖的 route 入口，但把非首屏資料按功能延後載入。第一步應先分辨首屏需要的地點摘要與後續需要的照片、足湯資料及詳細內容。第二步才考慮把照片資料與足湯資料拆成獨立 dynamic import。資料格式不變，只調整載入時機及 caller。

### 主要風險

- 溫泉總數及目錄排序被錯誤拆分
- 足湯 tab 切換時資料尚未完成載入
- 搜尋、都道府縣篩選及空資料狀態不同步
- 既有圖片、Google Maps 定位及詳細內容流程出現延遲或錯誤
- 直接進入溫泉深層 URL 時初始化順序改變

### 驗收條件

- 首屏先顯示既有地圖、控制項及基本統計
- 溫泉搜尋、縣份篩選及足湯 tab 維持原功能
- 目錄仍保持既有 001–079 穩定編號與排序
- 詳細資料、照片及定位連結仍使用原資料及 URL
- 空資料、載入失敗及重試均有明確狀態
- `onsen-map-interactions` 及 `onsen-map-layout` 測試全部通過

## 實施順序

建議順序如下：

1. MapLibre：影響範圍較容易由底圖能力邊界控制，先確認 Leaflet-only route 能否完全排除 MapLibre。
2. 溫泉地圖：在共用底圖載入邊界穩定後，再拆溫泉資料及照片。
3. 吉祥物目錄：資料量最大，最後處理可減少多個 route 同時變動的風險。

每一項只產生一個可回滾 commit。每次變更都必須通過 root tests、atlas core、Pages tests、production build、bundle analysis 及公開 URL smoke test。任何 route、資料格式、直播來源或錯誤提示回歸，都應先回滾，而不是修改測試來配合新結果。

## 目前狀態

Phase 3 已完成 bundle budget 可觀測性，但三個大型 bundle 尚未拆分。現有版本仍可正常部署及使用。下一個可執行切片應先做 MapLibre 的 caller graph 及 route request baseline，再決定實際 dynamic import 位置。

相關文件：

- `docs/architecture-improvement-proposal-2026-12-23.md`
- `docs/audit-2026-12-23-recommendations.md`
- `atlas/scripts/check-bundle-budget.ts`
