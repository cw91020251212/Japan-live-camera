# 日本歷史疆界頁面唯讀程式碼審核

日期：2026-12-24（+08:00）  
基準：`5db71bf`（`main`，工作樹乾淨）  
範圍：route／mount、年份與 2019 切換、圖層與 panel 開關、資料載入、事件監聽、re-render、同步計算、資源釋放、既有 performance 文件與 Git 歷史。未修改程式碼。

## 結論

歷史頁面的 route 到 mount 邊界清楚，初始幕末資料採兩個 GeoJSON 並行載入，其他年份與 2019 圖層延遲載入。`AbortController`、`ResizeObserver.disconnect()`、viewport destroy、window resize listener removal 和 remount cleanup 都已存在。

目前仍有兩個應先修的問題。第一，refresh 成功後仍清除整個 CacheStorage 並整頁導向，這與 `docs/history-map-performance-report-2026-12-22.md` 宣稱的原地更新不符，也會影響同一站點的其他功能。第二，年份切換不會取消正在進行的 2019 渲染；使用者離開 2019 後，GeoJSON 解析、投影、SVG 建立、邊界路徑轉換與逐幀 label 插入仍可能繼續。

另外，首屏 mount 會同步把約 295 KB 的 generated underlay payload 轉成 68 個 SVG path，`2019` 與 static slice 也有多處同步幾何轉換。這是可量測的 route 首次主執行緒成本，但是否已造成使用者可見卡頓，仍需瀏覽器 trace。

## 完整流程追蹤

### Route 到 mount

1. `atlas/src/place-route.ts:39-48` 以 `appPathname(pathname)` 分段；單段 `history` 解析為 `{kind:'history'}`。`/atlas/history/` 因 base path 去除後可命中該分支。
2. `atlas/src/main.ts:29-49` 先清除暫存 startup URL、canonicalize URL，再解析 route，並以 `route.kind==='history'` 決定 compact map shell。
3. `atlas/src/main.ts:170-176` 建立 `#main`、返回按鈕與 photo lightbox binding。`atlas/src/main.ts:221-225` 動態 import `history-map` 後呼叫 `mountHistory(root)`。
4. `atlas/src/history-map.ts:269-277` 先執行同一 root 的舊 cleanup，再處理 `hm-clean-reload` query。`atlas/src/history-map.ts:278-317` 重建完整 HTML，包含 SVG、年份按鈕、range、五畿七道 panel、來源 details、圖層 checkbox、refresh 與 fullscreen controls。
5. `atlas/src/history-map.ts:732-743` 建立 fullscreen、ResizeObserver、resize listener、初始 layout，讀取相容的 `hm-pending-year`，執行 `select()`，並啟動幕末資料與 manifest 請求。

### 年份、2019、圖層與 panel

- 年份按鈕和 range 共用 `select()`：`atlas/src/history-map.ts:468-476`。`select()` 更新 `view='history'`、`selected`、button `aria-pressed`、output、各 layer display，2019 走 `ensureCurrent()`，其他 static slice 走 `ensureStaticSlice()`。
- `2019` 的資料請求位於 `atlas/src/history-map.ts:484-570`。兩個 line GeoJSON 以 `Promise.all` 載入，47 個 prefecture shape 分批 append，接著同步／漸進建立內界線和海岸線 path，再分批 append labels。
- static slice 位於 `atlas/src/history-map.ts:614-660`。每個年份第一次選取時載入 area GeoJSON 與 internal-border GeoJSON，對每個 feature 呼叫 `pathForGeometry()`、`centerOf()`，再以一個同步 `borders.features.map(...).join('')` 建立邊界 path。
- 兩個 checkbox 事件位於 `atlas/src/history-map.ts:478`。boundary toggle 只切換 `.hm-boundaries-hidden`，label toggle 只切換 `.hm-labels-hidden`，domain toggle 同時更新顯示並在需要時啟動 `loadDomains()`。
- 五畿七道 panel 由 `atlas/src/history-map.ts:477-479` 切換 `view='roads'`；`updateSlice()` 在 `atlas/src/history-map.ts:436-460` 控制 `.hm-roads`、`.hm-road-key`、legend、range disabled、old layer display。panel 內的 road filter listener 也在同一段綁定。
- `updateSlice()` 會在 `atlas/src/history-map.ts:447-460` 遍歷幕末 paths、更新 fill／display、切換所有 layer，最後呼叫 `updateLabels()`。`updateLabels()` 位於 `atlas/src/history-map.ts:404-434`，計算候選文字的碰撞盒並呼叫 `visibleMapLabels()`。

## 問題與最小完整修復

### H1：refresh 成功仍清除全站 cache 並整頁 reload

**證據：**

- `atlas/src/history-map.ts:252-260` 的 `clearApplicationCaches()` 會刪除 `sessionStorage` 的 `${BASE}catalog-cache-v1`，並以 `window.caches.keys()` 加 `window.caches.delete(name)` 刪除所有 CacheStorage cache。這不是 history route 專屬資源。
- `atlas/src/history-map.ts:262-267` 的 `cleanReloadPage()` 以 `hm-clean-reload` query 呼叫 `window.location.replace()`。
- `atlas/src/history-map.ts:696-720` 在 refresh 完成後 abort mount controller，再呼叫 `cleanReloadPage()`。因此 refresh 成功不是原地完成，而是全頁重建。
- 這與 `docs/history-map-performance-report-2026-12-22.md:28-30`、`104-114` 的「原地更新／無 reload」結論衝突。Git 歷史顯示 `4b81114` 曾引入 clean reload，`0652370` 後又保留該行為；目前 HEAD 沒有把它移除。

**根因：** refresh 流程先重建 SVG 並驗證新資料，成功後仍沿用舊的 clean-reload recovery 策略。該策略把 history refresh 當成全站 cache reset，沒有只處理 history asset，也沒有保留現有 map state。

**最小完整修復：**

1. 移除 `clearApplicationCaches()` 與 `cleanReloadPage()` 的成功路徑。
2. 在 refresh 成功後保留目前 `dataVersion`、`refreshToken`、selected year、view、selected road、圖層 checkbox 與 viewport，不呼叫 `controller.abort()`，直接顯示完成狀態。
3. 若確實需要 cache busting，只使用現有 `dataUrl()` 的 `v=<manifest.version>&refresh=<token>`，不要刪除其他 route 的 cache。若必須清理 CacheStorage，至少限制到 history asset 的 cache key，而非 `caches.keys()` 全刪。
4. 同步更新 `docs/history-map-performance-report-2026-12-22.md:28-30,42-43,71,84-89,102-114`，避免文件繼續宣稱未發生 reload。

**量測驗證：**

- 用 Playwright／Chrome DevTools Performance 錄製點擊 refresh：確認沒有 `navigation`、`window.location.replace` 或 document reload；`performance.getEntriesByType('navigation')` 在 click 前後只保留同一筆。
- 在 `fetch` monkey patch 中記錄 URL，確認 refresh 只重新請求 manifest 與目前／必要 history assets，沒有因清 cache 導致首頁 catalog、其他 route asset 或整站資源重新請求。
- 點擊 refresh 前後量測 `selected`、`view`、range value、checkbox checked、road filter `aria-pressed` 與 viewport transform，應完全相同。
- 驗證同一頁先開啟非 history route 的 CacheStorage entry，再 refresh history；entry 應保留。

### H2：年份切換沒有取消 in-flight 2019 render

**證據：**

- `atlas/src/history-map.ts:468-475` 的 `select()` 只改 `selected` 並呼叫 `updateSlice()`；沒有增加 render generation，也沒有 abort `renderController`。
- `atlas/src/history-map.ts:494` 的 `active()` 只檢查 `generation===dataGeneration`。`dataGeneration` 只在 refresh 的 `atlas/src/history-map.ts:702` 遞增，不在年份切換時遞增。
- 因此 `2019 → 1950` 時，`loadCurrent()` 仍會執行 `atlas/src/history-map.ts:505-560` 的 47 prefecture loop、`pathForLineCollectionProgressive()`、兩段 coastline conversion 與 labels append。這些結果雖多數會被 `updateSlice()` 隱藏，但主執行緒工作仍發生。
- 同一問題也影響 `loadDomains()`：`atlas/src/history-map.ts:607` 只以 data generation 判斷；從 1868 勾選 domain 後快速切換年份，舊 domain request 完成時仍可能建立隱藏 DOM。

**根因：** request generation 只被用於 manual refresh，沒有分離「資料版本世代」與「目前選取／視圖世代」。`AbortController` 生命週期綁在 mount 或 refresh，沒有綁在 year selection。

**最小完整修復：**

- 新增 `selectionGeneration` 與 selection-scoped `AbortController`。每次 `select()`、切換 roads/history、或 domain 關閉／年份離開 1868 時，先 abort 舊 selection controller，再遞增 generation。
- `loadCurrent()`、`loadDomains()`、static slice async task 接收該 generation／signal；每次 await 後檢查 `signal.aborted || generation !== selectionGeneration`。
- `currentPromise` 與 static promise cache 必須只保留同一 selection generation；generation 變更時清除或以 generation key 儲存，避免回傳已被取消的 promise。
- 若產品希望 2019 已載入後跨年份重用，可另保留已完成且 immutable 的資料 cache；不要讓未完成 render 在隱藏 layer 繼續建構。

**量測驗證：**

- 在 `select()`、`loadCurrent()` 每個 batch、`pathForLineCollectionProgressive()` yield 和 labels append 加 Performance marks。慢速 CPU 6x 下快速點擊 2019、1950、1920，從離開 2019 到下一個 selection generation 後，不應再出現舊 generation 的 marks 或 DOM append。
- 以 `MutationObserver` 記錄 `.hm-current-shapes`、`.hm-current-borders`、`.hm-current-names`；離開 2019 後，舊 request abort 後不應再新增 node。
- mock fetch 延遲 2019 borders，點 2019 再點 1950；斷言 2019 signal `aborted===true`，1950 的 layer 最終顯示且沒有 2019 error/status 覆蓋 1950 status。
- 在 network trace 中比較快速切換前後的 CPU time、long task 數量與 2019 path conversion 時間。

### M1：首屏同步嵌入 295 KB underlay payload

**證據：**

- `atlas/src/history-land-underlay.ts:1-2` 是約 295,902 bytes 的單行 generated module，含 68 個 `d` path。
- `atlas/src/history-map.ts:284-285` 在 `root.innerHTML` 中同步執行 `HISTORY_LAND_UNDERLAYS.map(...)`，首次 mount 即建立 68 個 SVG path。
- 同一個 `root.innerHTML` 還同步建立 47 個 neutral prefecture group，以及 2019 current underlay markup：`atlas/src/history-map.ts:284,289-290`。

**根因：** visual underlay 被編譯進 route JS 並在 mount 時生成 DOM，即使使用者很快切到 2019 或 static slice，也先支付完整 payload parse、template interpolation 和 DOM parse 成本。

**最小完整修復：**

- 將 underlay 改為獨立靜態 SVG／JSON asset，或只在第一次進入幕末／五畿七道時建立。不要把 68 paths 放進整個 root template。
- 若必須首屏顯示幕末，至少把 generated payload 放到獨立檔案並以 measured lazy fetch／`requestIdleCallback` 分段插入；保留 abort 與 generation guard。
- 不要以降低幾何精度取代量測，因為該 payload 是視覺資料。

**量測驗證：**

- 建置前後比較 history route JS chunk bytes、`performance.measure('history-mount')`、DOMContentLoaded 到 first contentful map paint、mount long task duration。
- Chrome Performance 以 desktop 與 393×852、CPU 4x／6x 錄製首次進入；記錄 `root.innerHTML` 到 first interactive、SVG node count 與 scripting time。
- 確認幕末及 roads 視覺 path 數與 geometry hash 不變。

### M2：同步 line path conversion 仍存在於非 2019 路徑

**證據：**

- `atlas/src/history-map.ts:600` 的幕末 internal borders 使用 `borders.features.map(feature=>pathForLineGeometry(...)).join('')`，沒有 progressive yield。
- `atlas/src/history-map.ts:648` 的 1868／1920／1950／2000 internal borders 也使用同步 map/join。
- `pathForGeometry()` 與 `centerOf()` 在 `atlas/src/history-map.ts:147-155,187-202` 對每個 feature 同步走完整 polygon rings。

**根因：** progressive conversion 只套到 2019 `loadCurrent()`，static 與幕末仍在同一個 promise callback 內完成大型字串和幾何計算。

**最小完整修復：** 將所有 line collection conversion 共用 `pathForLineCollectionProgressive()`；對 area geometry 以固定 feature batch 加 `await nextRenderFrame(signal)`，並在每批前後檢查 generation。先以 trace 證明真正有 long task，再決定 batch size，不直接改資料精度。

**量測驗證：** 對 1868、1920、2019 各做 cold cache trace；比較最大 long task、主執行緒 scripting、到 layer ready 的時間和 frame drop。驗證每個 layer path 的 feature／point count 及 DOM node count 未變。

### L1：`history-map.css` 有多段互相覆寫，增加 responsive 回歸風險

**證據：**

- `atlas/src/history-map.css:3-5,13-27,33-65,67-92` 多次重宣告 `.hm-timeline`、`.hm-year-buttons`、`.hm-map-frame`、`.hm-year-range`。
- 手機 map frame 先在 `atlas/src/history-map.css:8` 設為 `58dvh/min-height:380px`，後於 `25` 改為 `72dvh/min-height:510px`，再由 `41-45` 的 portrait media 覆寫；短橫向又在 `26-27` 再次覆寫。
- `.hm-year-buttons` 在 `18`、`36`、`56`、`68`、`89`、`92` 多次改變 grid columns 和字級。

**根因：** 多次修補以 append CSS 取代整理 cascade。現在結果可由最後一個 specificity／media 條件決定，但後續 map control 或 panel 修改容易只改到被覆寫的舊宣告。

**最小完整修復：** 依 base、desktop、tablet、portrait mobile、landscape mobile、fullscreen 分組合併同一 selector；保留最後實際值，刪除已被完全覆寫的舊宣告。補 393×852、短橫向和 fullscreen screenshot／computed-style regression。

## 已確認的資源釋放與剩餘風險

目前可確認的 cleanup：

- `atlas/src/history-map.ts:397-401` 的 SVG pointer／wheel／keydown listeners 使用 mount controller signal。
- `atlas/src/history-map.ts:732-733` 解除 map overlay dismissal、user location、fullscreen、ResizeObserver、viewport、window resize listener，並取消 pending layout／paint frame。
- `atlas/src/history-map.ts:400` 在 mount abort 時 abort render controller。
- refresh timeout 在 `atlas/src/history-map.ts:666,728-729` 清理，重複 refresh 由 `dataRefreshing` 和 disabled button 保護。

靜態分析仍無法確認：

1. 真實瀏覽器中 2019 大型 coastline 與 internal border 轉換的 long task、FPS、記憶體 peak，以及 H2 修復前是否達到使用者可感知程度。
2. `window.location.replace()`、CacheStorage deletion 在實際 GitHub Pages、service worker 或瀏覽器 cache policy 下的完整 waterfall 影響。
3. Safari、Firefox、Android／iOS 真機對 `dvh`、fullscreen、ResizeObserver、requestAnimationFrame abort timing 的行為。
4. CDN cache 是否會正確依 `?v=<manifest.version>` 失效，以及 manifest 與 11 個 geometry 檔案是否原子發布。
5. 歷史資料的定義與邊界內容是否符合產品需求；本次只審核資料使用和載入流程，沒有重新鑑定歷史疆界。

## Git 與文件交叉核對

- `56997e5` 引入 history layer lazy loading；`c2218b1`、`82a7c79` 引入 2019 progressive rendering；`c3a6768`、`5cf597f`、`1aab446`、`f2597b3` 反覆修正現代 layer reset／reload。
- `3b87994` 加強 manifest、generation、rollback、timeout 與 refresh lifecycle；`0652370` 將 refresh 改成即使 manifest 不變也重新建立 layer；`4b81114` 又引入 clean reload 和全 cache 清除。這條歷史直接對應 H1：舊的 recovery 方案仍在目前 HEAD。
- `docs/history-map-performance-report-2026-12-22.md` 的測試敘述與目前 source 不完全同步。尤其第 29、42、71、84-89、111 行附近仍把 refresh／2019 切換描述成無 reload 或原地流程，應在修復後重寫並重新量測。
- 目前 `npm run test -- --run tests/history-map.test.ts` 未能執行，因 `/home/ubuntu/Japan-live-camera/atlas/node_modules/.bin/vitest` 不存在（`sh: 1: vitest: not found`）。本次沒有修改 package、lockfile 或 source。應在具備依賴的乾淨 checkout 執行專項測試與 build；不能把既有文件中的歷史測試數字當成目前 HEAD 的現況證據。

## 建議驗收順序

1. 先移除 H1 的全站 cache 清除與整頁 replace，補 refresh state-preservation、CacheStorage isolation、no-navigation tests。
2. 接著加入 H2 的 selection-scoped abort／generation，補快速 2019→其他年份與 remount tests。
3. 在兩項行為修復後，以 Chrome desktop 與 393×852 cold／warm cache trace 量測 M1、M2，再決定 underlay 與 static path conversion 的拆分批次。
4. 最後整理 CSS cascade，並以 fullscreen、portrait、landscape screenshot 和 computed style 驗收 panel、timeline、layer controls。
