# Japan Street Atlas 大改方案研究與建議

日期：2026-12-23（Asia/Taipei）  
研究對象：`cw91020251212/Japan-live-camera`  
公開網站：<https://cw91020251212.github.io/Japan-live-camera/atlas/>  
目前部署基線：`e6f4229` 的網站程式，Pages workflow `51307650193`

## 結論先行

我有信心在保留現有功能、流程、公開 URL、資料格式、直播來源與 GitHub Pages 的前提下進行較大規模重構。但我不建議一次刪除現有地圖程式並重寫。這個專案的風險不在於單一功能難寫，而在於既有功能數量多、資料來源分散、地圖頁面行為細節已被大量測試固定，以及不同頁面各自保存了不少例外處理。

目前有需要大改，但目的應是降低後續維護成本與回歸風險，不是單純追求更少的檔案或更漂亮的架構。第一階段先整理共用能力，第二階段再按頁面搬遷，第三階段才處理 bundle 和資料載入策略。每一階段都可以獨立部署，也可以在任何階段回滾。

## 目前程式結構透露的主要問題

專案已經有不少可重用的模組，例如 `map-load-status.ts`、`shared-basemap-control.ts`、`atlas-viewport.ts`、`map-overlay-dismissal.ts`、`user-location-core.ts` 和各種 photo／YouTube renderer。問題是共用能力仍未形成完整的邊界。地圖建立、底圖切換、事件清理、詳細資料載入、URL 狀態與畫面狀態仍分散在 `map-page.ts`、`prefecture-map.ts`、`heritage-map.ts`、`mountain-map.ts`、`castle-map.ts`、`onsen-map.ts` 和 `history-map.ts`。

`map-page.ts` 已接近大型 orchestrator。它同時處理地圖初始化、鏡頭搜尋、篩選、marker、群組、詳細資料、媒體播放器、相片、地理邊界、URL 記憶、閱讀狀態及多個 cleanup。這種集中式檔案短期容易加功能，長期則容易出現一個修正影響另一個流程的情況。

目前 production build 仍有大型 chunk：溫泉地圖約 552 KB、MapLibre 約 803 KB、吉祥物目錄約 1.17 MB。這些數字不是立即故障，但代表首次載入與低階手機記憶體壓力仍有改善空間。

完整內容測試仍有 23 個失敗。這些失敗主要是資料、DOM、CSS、mock 和數量契約，不應直接全部修成綠燈。大改前應先把測試分成「產品行為」、「資料完整性」、「編輯內容」、「樣式契約」四類，否則重構時無法知道失敗到底是程式退化還是測試基線過時。

## 我會採用的目標架構

### 1. 建立明確的地圖 runtime 邊界

新增一個只負責生命週期的地圖 runtime 層。它不負責決定頁面內容，也不直接知道鏡頭、名城或溫泉資料。它只管理以下事情：

- 建立及銷毀 Leaflet 或 MapLibre instance。
- 登記及解除事件、timer、animation frame、ResizeObserver、AbortController。
- 管理底圖、載入狀態、部分失敗、手動重試與 attribution。
- 提供統一的 `mount`、`update`、`destroy` 生命週期。
- 在 destroy 後拒絕任何非同步結果更新 DOM。

`map-load-status.ts` 和 `shared-basemap-control.ts` 可以成為這一層的起點，但不要把所有頁面硬塞入同一個巨大 helper。Leaflet 專用能力、SVG viewport 能力和 MapLibre 專用能力仍應分開。

### 2. 將頁面拆成「資料、狀態、視圖、外部效果」

每一幅地圖都應逐步拆成四個邊界：

- **資料層：** 只讀取及驗證資料，輸出已整理的 domain model。
- **狀態層：** 保存選取項目、篩選、年份、底圖、URL scope 和 loading 狀態。
- **視圖層：** 建立 DOM、marker、SVG 或圖層，根據狀態 render。
- **效果層：** 處理 fetch、tile、YouTube、相片、history API、storage 和 browser API。

不要一開始引入 Redux、Pinia 或其他全域狀態套件。這個網站是靜態站，先用頁面內的 typed store 加 reducer-like transition 就足夠。若日後確實需要跨頁共享，再重新評估套件。

### 3. 把 URL 狀態變成可驗證的 route state

目前 deep link、prefecture、camera、place、年份及 region 由多個模組共同解讀。下一步應建立一個純函式 parser／serializer：

```ts
parseRoute(location): RouteState
serializeRoute(state): URLSearchParams
reduceRoute(state, action): RouteState
```

它必須保留現有網址及舊網址行為。新 parser 先以 compatibility adapter 接入，不要直接刪除各頁面的舊解析邏輯。所有舊網址、缺值、錯誤 scope、跨縣 camera ID 和返回行為都應先變成 table-driven tests。

### 4. 用 capability registry 管理地圖功能

各地圖目前有不同能力。可以用明確的 capability 描述它們，而不是讓共用元件猜測頁面類型：

```ts
type MapCapabilities = {
  basemap: 'leaflet' | 'maplibre' | 'svg';
  supportsFullscreen: boolean;
  supportsUserLocation: boolean;
  supportsPrefectureFilter: boolean;
  supportsDetailBoundary: boolean;
  supportsManualRefresh: boolean;
};
```

這樣可以保留差異，同時讓共用控制知道哪些按鈕應出現。不能用 capability 來偷偷刪除現有功能；它只應讓條件變得可見、可測試。

### 5. 建立統一的非同步 request generation

歷史地圖、縣界、相片、旅遊文字及 OpenFreeMap 都有非同步流程。應統一使用 generation token 加 AbortController：

```ts
const generation = ++state.generation;
const data = await loadData(signal);
if (signal.aborted || generation !== state.generation) return;
apply(data);
```

這可以集中處理快速切換、重複點擊、返回、重新 mount 和慢網路回應。它比在各個 callback 裡加入更多 `if (disposed)` 更容易審查。

## 最值得做的大胆改善

### 大胆方向 A：把所有地圖頁變成同一套 page shell

保留每幅地圖的資料與視圖差異，但統一頁首、狀態區、地圖 host、底圖控制、全螢幕、返回、重試及 cleanup。這會直接減少手機版樣式和無障礙行為漂移。

我會先讓六幅地圖同時通過同一組 shell contract，再逐一搬移。若某幅地圖有特殊行為，透過 adapter 保留，不把特殊行為硬塞入 shell。

### 大胆方向 B：建立本地 asset manifest 與可觀測性

建置時產生一份只供測試與 debug 使用的 asset manifest，記錄 route chunk、資料檔、相片、大小、hash 和來源類型。production 不需要暴露敏感資訊，也不需要加入 analytics。

首頁可保留現有畫面，但開發及測試環境可以顯示 route load、資料失敗、tile error、重試次數和 cleanup 狀態。這會讓「網站慢」變成可量度的事件，而不是依賴人工猜測。

### 大胆方向 C：路由級別的真正 code splitting

目前部分路由已經 dynamic import，但仍有大型地圖和目錄 chunk。可以把 MapLibre、溫泉、吉祥物、歷史地圖、名城及額外相片拆成 route-level chunk，並檢查是否有首頁共用 import 把它們重新拉回主 chunk。

拆分順序應是：先分析 import graph，再逐一拆分，再比較首頁首載、縣頁首載、地圖頁首載。不能只看到 chunk 變小就視為成功，還要確認使用者第一次開啟該頁時不會增加過多 waterfall。

### 大胆方向 D：把內容測試改成資料品質閘門

完整內容測試不應長期只有一個 23 failures 的紅色 non-blocking job。應將失敗拆為：

- 核心產品流程：必須阻擋部署。
- 資料格式及安全 URL：必須阻擋部署。
- 內容數量與編輯選擇：先產生清單供人工審核。
- CSS／DOM snapshot：只有在介面契約明確時才阻擋部署。

這不是刪除測試，而是讓每個失敗有正確的責任人和處理方式。完成分類後，目標不是盲目追求零失敗，而是讓每個失敗都有明確狀態。

## 不建議現在做的事

| 方案 | 判斷 | 理由 |
|---|---|---|
| 一次改用 React、Vue 或 Svelte | 不建議 | 會同時改變 routing、DOM、測試、bundle、無障礙及部署風險。 |
| 更換 Leaflet 或 MapLibre | 不建議 | 現有地圖互動、座標、插件和測試契約會大幅重寫。 |
| 重新設計所有資料格式 | 不建議 | 直播、照片、來源及歷史資料的兼容成本太高。 |
| 加入後端、資料庫或即時 API | 不建議 | GitHub Pages 的靜態部署優點會消失，也不符合目前功能目的。 |
| 用 service worker 強行離線快取全部直播內容 | 暫不建議 | 直播和第三方圖磚不適合保證離線可用，容易造成過期內容及儲存壓力。 |
| 為了清除紅燈而修改內容測試 expected value | 不建議 | 會把產品問題、資料變更和測試基線混在一起。 |
| 將所有地圖合併成一個超大型 generic map component | 不建議 | 表面共用，實際會把 Leaflet、SVG、MapLibre 的差異藏在條件分支中。 |

## 建議的三階段實施計畫

### Phase 0：建立可回滾的重構護欄

先新增 architecture tests、route compatibility table、bundle budget 和資料 schema validation。建立 refactor branch，保留目前 Pages 部署作為 baseline。每一個 PR 只搬一幅地圖或一項共用能力。

驗收條件是現有 root 45 tests、atlas core 192 tests、Pages URL tests 及 public URL smoke tests 全部通過。完整內容測試維持獨立分類，不得被靜默移除。

### Phase 1：共用 runtime 與狀態邊界

先整理 `map-load-status.ts`、`shared-basemap-control.ts`、`map-overlay-dismissal.ts`、`user-location-core.ts` 和各地圖 cleanup。加入 typed lifecycle contract 和 request generation helper。

這一階段不改畫面設計，也不改資料。目標是把最容易造成記憶體洩漏、重複事件和 stale async result 的部分集中管理。

### Phase 2：逐頁搬遷與 route compatibility

建議順序是：heritage → mountain → castle → onsen → camera map → prefecture atlas → history map。前四幅地圖的互動邊界較清楚，適合作為 adapter 試點。camera map 和 history map 的資料及非同步流程較多，最後處理。

每搬一頁，保留舊 mount function 作為 adapter。新舊實作可在測試環境互換，至少經過一個 release cycle 才刪除舊路徑。

### Phase 3：效能與載入策略

最後才處理 route-level code splitting、MapLibre 延後載入、吉祥物資料分頁、相片 manifest、prefetch 與 bundle budgets。每次只改一個資源類型，並以 Chromium desktop 及 393×852 量測首頁、縣頁、全國鏡頭地圖及每幅專題地圖。

建議先把首頁主 chunk、MapLibre chunk、溫泉 chunk 和吉祥物 chunk 設定為警告門檻，而不是立刻設定成部署阻擋。取得穩定基線後，再逐步收緊門檻。

## 信心與風險判斷

我對「保留功能下進行大改」的信心是中高。原因是目前已有 195 個 atlas core tests、root tests、Pages URL tests、多幅地圖互動測試，以及既有的 cleanup 和資料安全處理。這些可以成為重構的安全網。

我對「一次重寫後零回歸」沒有信心，也不會承諾這個目標。現有完整內容測試的失敗分布、第三方直播可用性、瀏覽器差異和手機真機差異，都會讓一次性重寫的風險失控。

如果只問現在是否需要大改，答案是需要，但應先做 Phase 0 和 Phase 1。若目前主要目標是穩定使用，第二輪底圖恢復修正已足夠；若目標是未來持續增加地圖、相片和內容，則應開始執行架構整理，否則新增功能的成本會逐步轉化為回歸測試和 cleanup 風險。

## 我建議批准的第一個大改題目

第一個題目應是「地圖生命週期與非同步 request generation 共用化」，而不是全面換框架或重畫 UI。它的範圍小於整體重寫，但能直接處理最昂貴的錯誤類型：重複初始化、舊回應覆蓋新狀態、卸載後更新 DOM、底圖錯誤殘留和重試流程不一致。

第一個 PR 應只包含：typed lifecycle contract、request generation helper、兩幅地圖 adapter、測試及 rollback note。當這個 PR 穩定後，再把相同模式搬到其餘地圖。

## Phase 1 已完成的第一個可部署切片

本次先完成 request-generation helper，而不是一次搬遷所有地圖。`atlas/src/request-generation.ts` 提供 typed token、AbortSignal、最新 generation 判斷、cancel 和 dispose。`shared-basemap-control.ts` 已用它保護都道府縣底圖的 dynamic import，避免使用者快速切換底圖或卸載頁面後，舊結果重新掛回地圖。

本切片新增 `atlas/tests/request-generation.test.ts`，並把測試納入 `test:core`。驗收結果是 atlas core 12 files／195 tests 通過、root 7 files／45 tests 通過、TypeScript production build 通過。它沒有改變資料格式、公開 URL、畫面設計、底圖 provider 或使用流程。

這個切片仍不是完整 Phase 1。下一個切片應把同一套 lifecycle boundary 接到兩幅有較多事件與非同步流程的專題地圖，先選 heritage 和 mountain，並加入卸載後 DOM 不更新的直接測試。

## Phase 2 第一個 heritage lifecycle slice（2026-12-23）

新增 `atlas/src/mount-lifecycle.ts`，提供 typed `disposed` 狀態、cleanup registration 及只執行一次的 reverse-order `dispose()`。`heritage-map.ts` 保留原有事件、observer、底圖及 Leaflet cleanup 行為，只將既有卸載流程集中交由 lifecycle registry 執行；沒有改變畫面、資料、URL、Leaflet／MapLibre 或直播來源。

新增 `atlas/tests/mount-lifecycle.test.ts`，覆蓋 cleanup 只執行一次、卸載後註冊立即清理，以及 async callback 在 disposed 後不套用結果。受影響的 atlas core 測試為 13 files／198 tests 通過，production build 通過，`git diff --check` 通過。下一個 Phase 2 slice 再處理 mountain map，並逐步加入更直接的卸載後 DOM 不更新測試。

## Phase 3 第一個 bundle observability slice（2026-12-23）

新增 `atlas/scripts/check-bundle-budget.ts` 及 `npm run analyze:bundle`。它只分析 production `dist/assets` 並輸出 warning，不阻擋既有部署、不改 runtime、不改 route、資料或使用流程。現有基線為 127 個 JS／CSS assets，其中 3 個超過 500 KiB warning threshold：mascot directory 1143.0 KiB、MapLibre 784.6 KiB、onsen map 539.6 KiB。這些是後續 code-splitting 的量測目標，不會被誤當成已完成優化。

## 參考資料

- 目前專案原始碼與公開部署：<https://github.com/cw91020251212/Japan-live-camera>、<https://cw91020251212.github.io/Japan-live-camera/atlas/>
- 專案現有驗收報告：`docs/audit-2026-12-23-recommendations.md`
- 專案架構說明：`atlas/README.md`
- 部署工作流程：`.github/workflows/deploy-pages.yml`
