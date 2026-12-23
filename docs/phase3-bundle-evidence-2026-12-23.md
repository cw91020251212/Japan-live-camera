# Phase 3 bundle 改造與驗收紀錄

更新：2026-12-24（Asia/Taipei）
儲存庫：`cw91020251212/Japan-live-camera`
唯一需求依據：`Phase3：三個大型bundle的後續改造計畫.pdf`
公開網站：<https://cw91020251212.github.io/Japan-live-camera/atlas/>

## 部署結論

MapLibre、Onsen、Mascot 依附件順序逐項完成檢查、合併、Pages 部署及公開路由驗收。MapLibre 在既有程式中已按需載入，因此只新增 regression test，沒有改 production runtime。Onsen 與 Mascot 分別將非首屏資料／預覽改為延遲載入。

三次 workflow 的 build 與 deploy jobs 均成功。每次 `content-tests` job 都失敗，但該 job 設為 non-blocking，故 workflow overall success。詳細測試限制見「測試結果與限制」。

| 順序 | PR 與分支 | 合併至 `main` | Pages Actions | 部署結果 |
|---|---|---|---|---|
| MapLibre | [#12](https://github.com/cw91020251212/Japan-live-camera/pull/12) `perf/phase3-maplibre-baseline` | `548cdbd2c191b9a9dfc7206ada99ea71b2f6df44` | [#51315641767](https://github.com/cw91020251212/Japan-live-camera/actions/runs/51315641767) | build/deploy 成功；`content-tests` non-blocking failure |
| Onsen | [#13](https://github.com/cw91020251212/Japan-live-camera/pull/13) `phase3/onsen-summary-lazy` | `56a2c05f4081c24f9a56ffac3ae2729abc6e590d` | [#51319158991](https://github.com/cw91020251212/Japan-live-camera/actions/runs/51319158991) | build/deploy 成功；`content-tests` non-blocking failure |
| Onsen 深層連結修正 | [#14](https://github.com/cw91020251212/Japan-live-camera/pull/14) `fix/onsen-area-deep-link` | `1bffd961f0f089b6565e2a086a3ae218dd9d6e7c` | [#51321615382](https://github.com/cw91020251212/Japan-live-camera/actions/runs/51321615382) | build/deploy 成功；`content-tests` non-blocking failure |
| Mascot | [#15](https://github.com/cw91020251212/Japan-live-camera/pull/15) `feat/mascot-preview-lazy-loading` | `093305ecae69fd5c2bf8f1bb9f1a8740ec3dc9aa` | [#51379821958](https://github.com/cw91020251212/Japan-live-camera/actions/runs/51379821958) | build/deploy 成功；`content-tests` non-blocking failure |

Onsen 項目多了一個獨立的 #14 修正。#13 首次公開 smoke 發現 `/onsen/?area=...` 的 query 會在 startup 被清除；#14 保留 `area` 並加入回歸測試。這是附件「每項一個可回滾 commit」的偏差。兩個已合併提交都可透過新 revert PR 回復；未改寫既有歷史。

## 附件需求對照

| 項目 | 附件要求與修改 | 驗收狀態 |
|---|---|---|
| MapLibre | Leaflet-only route 不下載 MapLibre；需要時仍可載入；保留切換、重試及卸載生命週期。production 程式已使用 dynamic import，新增 `atlas/tests/maplibre-loading.test.ts` 固定套件、CSS 及 route 載入邊界。 | 首載 Leaflet 路徑未請求 MapLibre；選 OpenFreeMap 後才請求 JS/CSS，DOM 出現 `.maplibregl-map`。快速切換 stale tile、第三方圖磚失敗重試、destroy cleanup，以及 393×852 viewport 未在本次公開驗收中逐項觸發。 |
| Onsen | 保留 route 與資料格式；把詳細內容、照片、足湯等非首屏資料拆出；修正 `?area` 直達初始化。主要修改在 `atlas/src/onsen-map.ts`、`onsen-directory-data.ts`、`onsen-details.ts`、`onsen-bath-data.ts`、`onsen-photo-data.ts`、`onsen-location-data.ts`、`onsen-url.ts`、`atlas/src/main.ts`、`atlas/src/startup-url.ts` 及相關測試。 | 首屏、搜尋、縣份篩選、足湯 tab、001–079 編號、空結果、詳細內容 retry 測試通過。公開 `?area=10:草津温泉` 保留 query 並顯示草津 detail；照片及 Wikimedia 出處連結正常。 |
| Mascot | 首頁不預載目錄附加模組；基本目錄資料留在 route chunk；點擊預覽才載入 preview／renderer。保留名稱、排序、來源、搜尋、篩選、分頁、query/hash、圖片 lazy/error handling 及 static-embed HTML。修改 `atlas/scripts/data-split-plugin.ts`、`atlas/src/mascot-boot-source.ts`、新增 `atlas/src/mascot-preview-source.ts`、`mascot-directory.ts`、`mascot-directory.css`、`mascot-previews.ts`、`atlas/tests/mascot-directory-pages.test.ts`、新增 `atlas/tests/mascot-preview-lazy.test.ts`。 | 首頁未請求 Mascot 資產；未篩選目錄顯示 1,949 筆、首頁 48 筆。公開 query/hash deep-link 正常。預覽按鈕點擊後才請求 preview chunk；キュンちゃん照片成功顯示，Kumamon 無圖案例顯示既有 fallback。 |

## Bundle 大小與首次 route requests

Raw 與 gzip 數字來自相同 Pages build 條件；gzip 使用 level 9。request 數來自瀏覽器 `performance` resource list，只計 JS/CSS。

| Bundle／route | 改造前 | 改造後首次 route | 延遲載入／對照 |
|---|---:|---:|---|
| MapLibre JS `maplibre-gl` | `803,423 B`；gzip-9 `216,550 B` | production runtime 未改，asset 大小不變；Leaflet-only route 的 MapLibre request 為 `0` | MapLibre CSS `65,465 B`、gzip-9 `9,200 B`；選 OpenFreeMap 後才請求 JS/CSS。未主張 bundle 大小下降。 |
| Onsen entry `onsen-map` | `552,606 B`；gzip-9 `136,710 B` | `122,921 B`；gzip-9 `34,706 B` | 詳細資料 chunk `465,557 B`；gzip-9 `113,734 B`，選取區域或帶 `?area` 時載入。Entry 初始大小下降 77.76% raw、74.61% gzip；這是延後載入，不是刪除資料。 |
| Mascot directory core | `mascot-directory-BOZb31yT.js` `1,170,460 B`；gzip-9 `193,959 B` | `mascot-directory-C0pF-g0q.js` `750,064 B`；gzip-9 `109,117 B` | `mascot-previews-BAuqOoJp.js` 延遲 chunk `421,502 B`；gzip-9 `84,772 B`。Core 初始大小下降 35.92% raw、43.74% gzip。Core 加 preview 合計 `1,171,566 B`／gzip-9 `193,889 B`；改善是載入時機，不是移除資料。 |

MapLibre 同時有 `65,465 B` CSS（gzip-9 `9,200 B`）。這些 asset 大小不是首次下載量或下載時間。Mascot core `750,064 B` 仍高於 warning-only `500 KiB` analyzer 門檻；本次沒有聲稱已降至門檻以下。Onsen build 的 directory projection 由 `566,214 B` source 生成 `34,484 B` summary JSON；這是生成資料大小，不與 JS bundle 大小混算。

Mascot `/mascots/` 前後公開 trace 分別為 11 與 7 個 JS/CSS requests。兩次都是未篩選 directory route。改造後首次資源清單含 directory core，沒有 `mascot-previews`、`article-photo-render` 或 `mascot-static-embed-render`。點擊預覽後 trace 為 12 個，新增 preview chunk 及 photo/static-embed renderer 資產。首頁改造前後皆為 16 個 JS/CSS requests，且沒有 Mascot／preview／static-embed 資產。

Onsen 的歷次 trace 不具可比性：記錄中有 default route 18 與 27 個 JS/CSS requests，也有一次 26 項的 route trace；resource filter 與執行條件未能證明相同。最終 `?area=10:草津温泉` trace 為 20 個 JS/CSS requests，並請求 detail chunk、沒有 MapLibre。這些數字只作各次觀測，不宣稱 Onsen 首載 request 數下降。MapLibre route request baseline 亦只用來驗證 Leaflet-only path 不下載 MapLibre；未以首載時間作改善主張。

## 公開 Pages 驗收

- 首頁：<https://cw91020251212.github.io/Japan-live-camera/atlas/>。改造後實際顯示標題 `日本在望｜日本街景地圖`；JS/CSS 資源 16 項，沒有 Mascot／preview／static-embed 資產。
- Mascot 未篩選 route：<https://cw91020251212.github.io/Japan-live-camera/atlas/mascots/>。直接開啟及重新載入後顯示 `1949 筆角色／組合 · 顯示 1–48`，初始 7 個 JS/CSS requests，沒有 preview 或 renderer request。點擊キュンちゃん「載入預覽」後，`mascot-previews-BAuqOoJp.js`、article-photo renderer 與 static-embed renderer 才出現在 resource list。授權照片載入完成，`naturalWidth=683`；攝影來源、CC BY-SA 2.0 與原文連結均顯示。
- Mascot deep-link：<https://cw91020251212.github.io/Japan-live-camera/atlas/mascots/?q=Kumamon&pref=43#keep>。頁面顯示 1 筆熊本熊結果；`q=Kumamon`、`pref=43`、`#keep` 在載入與點擊預覽後均保留。點擊後顯示既有文字 fallback `暫未有預覽圖，請睇角色原頁。`，並載入 preview chunk 及 renderer 資產。
- Onsen deep-link：<https://cw91020251212.github.io/Japan-live-camera/atlas/onsen/?area=10%3A%E8%8D%89%E6%B4%A5%E6%B8%A9%E6%B3%89>。頁面顯示草津 detail 並保留 `area`；首次 query route trace 為 20 個 JS/CSS requests，請求 detail asset，沒有 MapLibre。點足湯 tab 後狀態切換正常；搜尋「草津」將 79 筆縮為 1 筆；照片及 [Wikimedia Commons 出處](https://commons.wikimedia.org/wiki/File:251130_Yubatake,_Kusatsu_09.jpg)可開啟。
- MapLibre：直接開 Leaflet-only 的 Onsen route 時未請求 MapLibre；選 OpenFreeMap 後請求 MapLibre JS/CSS，頁面建立 `.maplibregl-map`。首頁首次載入亦未請求 MapLibre。

## 測試與建置結果

| 檢查 | 結果 |
|---|---|
| `npm test` | 7 files、45 tests passed。 |
| `npm --prefix atlas run test:core` | 13 files、199 tests passed（MapLibre PR 當時為 198 tests）。 |
| `npm --prefix atlas run test:pages` | 12 tests passed。 |
| `npx vitest run tests/onsen-map-interactions.test.ts tests/onsen-map-layout.test.ts`（於 `atlas/` 執行） | 2 files、34 tests passed；含穩定 001–079 編號、空搜尋結果、縣份選擇、足湯模式及地點連結檢查。 |
| Mascot targeted regression | 6 files、33 tests passed；含預覽 lazy load、query/hash、virtual payload、失敗重試及 Pages route 覆蓋。 |
| `npm run build` | 成功；含 TypeScript 檢查與 nested-base Pages production build。 |
| `npm run verify:pages -- --base /Japan-live-camera/atlas/ --dir ../dist/atlas` | 通過 65 routes、1,435 asset/link requests。 |
| `npx tsx scripts/check-bundle-budget.ts ../dist/atlas/assets`（於 `atlas/` 執行） | 分析 130 個 JS/CSS assets；2 項超過 500 KiB warning：MapLibre `784.6 KiB`、Mascot core `732.5 KiB`；Onsen details `454.6 KiB`、Mascot preview `411.6 KiB` 為 OK。 |
| `npm run test:content` | 1,986 passed、21 failed、1 skipped（2,008 tests）。GitHub `content-tests` job 因此為 failure，但 non-blocking。 |

完整 content suite 在 Phase 3 source 改動前的 baseline 是 1,974 passed、21 failed、1 skipped；最後一次 Mascot suite 是 1,986 passed、21 failed、1 skipped。失敗總數相同，但測試總數不同，未逐案核對兩次失敗完全重合。已知失敗落在 camera-basemap、canonical-camera-routes、deep-link、home-edition、map-overlay-layout、prefecture-map 等非 Mascot 測試；沒有刪除或弱化測試。Onsen PR #14 的 integration run 另有 117 tests 中 6 個 prefecture-map/map failures，亦未宣稱與完整 content baseline 逐案相同。

## 修改位置、風險與回復

MapLibre 只新增 `atlas/tests/maplibre-loading.test.ts`；production runtime 沒有改動。剩餘未在公開頁面逐項觸發的風險是快速切換 Leaflet／MapLibre 的 stale tile、第三方圖磚失敗提示及 retry、destroy／observer／animation cleanup，以及附件指定的 393×852 viewport。這些項目不應寫成已完成公開驗收。

Onsen 主要拆分在 `atlas/src/onsen-map.ts`、新 directory/details/data helpers 與其 tests；#14 修正在 `atlas/src/main.ts`、`atlas/src/startup-url.ts` 及 `atlas/tests/startup-url.test.ts`。如需回復，透過新 PR 先 revert #14 `1bffd961...`，再 revert #13 `56a2c05...`，避免保留指向已移除 details loader 的 `area` query 行為。

Mascot 主要改動在 `atlas/scripts/data-split-plugin.ts`、`atlas/src/mascot-directory.ts`、`mascot-preview-source.ts`、`mascot-previews.ts`、`mascot-directory.css` 及兩個 regression test。若 preview chunk 發生 regression，透過新 PR revert #15 `093305e...`；原 main 歷史不需改寫。MapLibre #12 是測試保護變更，回復只需 revert `548cdbd...`；既有 production lazy-loading 不受影響。
