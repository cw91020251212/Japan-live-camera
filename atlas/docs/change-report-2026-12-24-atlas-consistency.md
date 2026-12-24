# Atlas 一致性與歷史疆界修復報告

日期：2026-12-24（UTC+8）  
專案：`cw91020251212/Japan-live-camera`  
部署頁面：<https://cw91020251212.github.io/Japan-live-camera/atlas/>  
修改基線：`5db71bf`（main）

## 問題 → 根因 → 修改 → 驗證證據

### 地圖外框、比例與間距

**問題：** camera、世界遺產、百名山、城堡、歷史疆界及都道府縣地圖在不同頁面使用不同的外層 inset、高度和 box model。`history-map.css`、`mountain-map.css`、`heritage.css`、`castle-map.css` 又各自存在後段覆寫，導致結果依 CSS 載入順序和 `!important` 競爭而變化。

**根因：** 共用 `map-layout.css` 原本只涵蓋部分 mobile selector；camera 使用 stage margin，SVG 地圖使用 page padding，prefecture atlas 使用 `calc(100% - 38px)`，castle 又使用獨立 section padding。這些方式在相同 viewport 下不等價。

**修改：**

- `atlas/src/map-layout.css`
  - 建立 `--atlas-map-inset`、`--atlas-map-height`、`--atlas-map-frame-height` 等共用 token。
  - mobile 地圖 page 統一使用 19px page inset；prefecture atlas 改為 `width:100%` 加 `box-sizing:border-box`，避免同時使用 width subtraction 和外層 padding。
  - normal map surface 統一使用 `box-sizing:border-box`，desktop normal frame 統一為 `min(70vh,700px)`、最小 430px、最大 700px。
  - fullscreen／expanded selector 不套用 normal frame 高度，保留既有全螢幕功能。

**驗證：** `tests/map-standardization.test.ts` 11/11 通過；production build 通過。現有測試也確認 shared 70dvh mobile height、fullscreen 排除規則、Leaflet national overview 與控制項契約仍存在。

**尚未能在本環境完成：** 沒有啟用真實 Chrome/Safari 裝置矩陣，因此 375px、390px、768px、1440px 的實際 `getBoundingClientRect()` 數值仍應在部署後用 DevTools 量測。這是驗收補充，不是程式碼測試失敗。

### 圖示配色

**問題：** 需求要求避免把所有圖示染成單一純色，並找回原本主色。

**根因判定：** Git 歷史顯示 HEAD 的 `5db71bf` 只在 `atlas/src/onsen-icon.css:16-23` 為 7 個 SVG icon 加入 icon-only category accent；沒有把 label 或整個入口塗成同色。原始主色仍來自 `style.css` 的 `--red:#b44730`、`reading.css` 的 active/label 顏色，以及首頁既有的 edition accent。溫泉圖示是既有 JPEG 素材，不是可由 SVG 色碼推斷的圖示。

**修改：** 本次沒有擅自改色。保留已由 Git 歷史證實的原始主色和少量輔助色，避免猜測「原本顏色」造成二次誤染。

**驗證：** `tests/desktop-navigation-layout.test.ts` 4/4 通過；測試仍確認溫泉 JPEG 素材 magic bytes、heritage `#7b6a42`、mountains `#4f8066`、castles `#8b5c3d`，且 icon accent selector 只命中 `> svg`。本次沒有新增全域紅色或單色覆蓋。

### 日本多鏡頭 Live Camera 合集排序

**問題：** 部署首頁精選卡片把「日本多鏡頭 Live Camera 合集」固定追加在最後。

**根因：** `atlas/src/featured-covers.ts` 原本先渲染四張 featured location card，再建立 nationwide collection card。

**修改：**

- `atlas/src/featured-covers.ts`：先建立 nationwide collection card，再渲染東京、富士山、松山城和松本城四個 featured location card。
- `atlas/tests/featured-covers.test.ts`：驗證最終 DOM 順序為「日本多鏡頭 Live Camera 合集 → 東京彩虹大橋 → 富士山 → 松山城 → 松本城」，並保留 YouTube URL、thumbnail、Fuji album、無 iframe 等回歸檢查。

**驗證：** featured test 4/4 通過。此排序由同一個 `mountFeaturedCovers()` DOM 來源提供，桌面和手機只改 CSS layout，不另外產生第二份卡片排序，因此兩種響應式版本使用相同第一項。

### 日本歷史疆界 2019 卡頓

**問題：** 快速開啟 2019 後切換其他年份時，舊的 2019 fetch、GeoJSON path conversion、SVG batch insertion 和 labels 工作仍可能繼續，造成不必要的 CPU、DOM 更新和畫面競爭。

**根因：** `loadCurrent()` 原本使用與其他歷史資料共用的 `dataGeneration`。年份切換沒有專屬 render generation，也沒有在離開 2019 時 abort 當前 render。這使已離開畫面的 2019 長任務仍有機會繼續。

**修改：**

- `atlas/src/history-map.ts`
  - 增加 `currentRenderGeneration`，每次建立 2019 render task 都取得新世代。
  - 增加 `cancelCurrentRender()`，在離開 2019 時 abort 舊 `AbortController`、增加 generation 並清理尚未完成的 partial visual。
  - `loadCurrent()` 的 `active()` 改以 current render generation 判斷，舊 task 即使晚返回也不能再寫入 SVG。
  - 保留既有 `requestAnimationFrame` 分批讓出主執行緒策略。
  - refresh 成功後改為原頁面重建目前圖層，不再刪除全站 CacheStorage、設定 query 後 `window.location.replace()`。因此 refresh 不會額外造成整頁導航、重載入口和互動狀態抖動。

**驗證：** `tests/history-map.test.ts` 23/23 通過，包含首次 mount、2019 layer、各年份切換、五畿七道、重複 refresh、較舊 manifest、離線、timeout、失敗 rollback、route remount cleanup。歷史測試中刻意模擬的失敗案例會把錯誤寫入 stderr，但測試結果均為通過。

## 修改檔案清單

- `atlas/src/featured-covers.ts`：nationwide Live Camera card 移到第一個 DOM child。
- `atlas/src/history-map.ts`：2019 render cancellation/generation isolation；refresh 改為原地更新；移除全站 CacheStorage 清除和 clean reload。
- `atlas/src/map-layout.css`：加入統一 map frame token、box sizing、normal desktop frame 契約和 mobile inset 契約。
- `atlas/tests/featured-covers.test.ts`：更新並強化第一位排序驗收。
- `atlas/docs/change-report-2026-12-24-atlas-consistency.md`：本變更報告。

## 測試環境與步驟

環境：Ubuntu sandbox、Node/npm、Vite 6.4.1、TypeScript 5.8.3、Vitest 3.2.4、jsdom。

已執行：

```text
npm run test -- --run tests/featured-covers.test.ts tests/history-map.test.ts tests/map-standardization.test.ts tests/desktop-navigation-layout.test.ts
結果：4 test files、42 tests 全部通過

npm run build
結果：prepare:onsen-directory、tsc --noEmit、vite build 全部通過

git diff --check
結果：通過
```

Vite 仍報告既有大型 chunk 警告，例如 `maplibre-gl`、`mascot-directory`。本次沒有引入套件，也沒有把它當成 2019 卡頓根因處理。

## 仍需人工決策或補測項目

1. Git 歷史沒有顯示任何「整個 icon 改成紅色」的可靠原始版本。本次因此沒有猜色或改動現有 icon accent；若要改成另一組色碼，需提供指定 commit、素材或明確色票。
2. 本 sandbox 沒有真實手機和 Safari。部署後仍應用 Chrome DevTools 以 375×812、390×844、768×1024、1440×900 檢查各 map frame 的 computed style 和 `getBoundingClientRect()`，並在慢速網絡下重複點擊 2019、切換年份、開關面板。
3. 本次沒有把修改推送到 GitHub。repository 工作樹保留修改，推送或合併仍由專案擁有人決定。
