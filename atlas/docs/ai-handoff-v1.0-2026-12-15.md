# Japan-live-camera V1.0 更新交接報告

**記錄日期：** 2026-12-15  
**版本：** V1.0  由今日開始記錄  
**專案：** Japan-live-camera（Vite + TypeScript + Leaflet / SVG 地圖）  
**GitHub：** https://github.com/cw91020251212/Japan-live-camera  
**專案路徑：** `/tmp/japan-live-camera/atlas`

這份文件是畀下一位 AI／開發者直接接手用。請先讀本文件，再讀 `docs/change-report-2026-12-15-map-alignment.md`，不要要求使用者逐張地圖代為驗證；地圖版面應由接手者自行實測。

## V1.0 目前狀態

V1.0 目前已完成並部署到 GitHub Pages。六張手機地圖已用同一個 Chromium、同一個 `393×852` viewport，在公開 GitHub Pages URL 直接取得 DOM `getBoundingClientRect()` 實測，並逐張擷取截圖做視覺覆核。

最新程式 commit：

```text
8a98e1cdaf1034e9fbd17b2f5867409333418d8c
fix: remove heritage route mobile outer margin
```

最新 GitHub Pages workflow：

- Run ID：`49527337155`
- URL：https://github.com/cw91020251212/Japan-live-camera/actions/runs/49527337155
- build：成功
- deploy：成功

`origin/main` 已與本地 `main` 同步，工作樹在交接前為乾淨狀態。

## 本輪完成的重點

- 建立共用手機地圖尺寸 contract：`src/map-corners.css`。
- 所有非全螢幕手機地圖使用相同高度規則：`min(70dvh, 680px)`，最小高度 `420px`。
- LIVE CAM、世界遺產、百名山、歷史、都道府縣及名城均使用約 19px 左右 viewport 留白。
- 全螢幕模式保留各頁原有滿版規則，不套用手機留白。
- `src/main.ts` 全域載入 `map-corners.css`，修正先前只有部分路由真正載入共用 contract 的問題。
- 修正世界遺產 route 的 `<main class="home-main">` 會帶 `margin-inline:16px`、寬度 361px 的問題；共用手機 contract 內使用 `#main.home-main:has(.wh-page)` 清除只針對世界遺產的外層左右 margin。
- 世界遺產保留先前正確版本：標題、較細的「篩選與顯示 ▾」、地圖內左上底圖控制、右上全螢幕控制，以及正確的手機地圖高度。
- LIVE CAM 工具預設收起；移除上方橫向說明文字；保留圖內底圖及全螢幕控制。
- 名城底圖按鈕為 icon-only，不顯示多餘「底圖」文字。
- 都道府縣相關地圖使用左下深、右上淺的漸變色。
- LIVE CAM 彈出卡片縮圖重新排版：編號第一行，縮圖第二行左側，地點文字右側，關閉按鈕不遮住縮圖。
- 百名山 OpenFreeMap／Leaflet 底圖曾完成對齊修正：保持 `MAPLIBRE_ZOOM_OFFSET = -1`，MapLibre pane 移出 Leaflet map pane，並同步 move／zoom／resize，避免拖動或縮放後底圖走位。

## 最終公開版六圖實測

測試條件：公開 GitHub Pages、Chromium、關閉快取、viewport `393×852`。數值單位為 CSS px。

| 地圖 | Selector | left | right | width | height | top | bottom | 橫向溢出 |
|---|---|---:|---:|---:|---:|---:|---:|---|
| 名城（基準） | `.castle-map` | 20 | 373 | 353 | 596.4 | 145.1 | 741.5 | 無 |
| 世界遺產 | `.wh-map` | 19 | 374 | 355 | 596.4 | 217.2 | 813.6 | 無 |
| LIVE CAM | `.ma-map-stage:not(.is-fullscreen)` | 19 | 374 | 355 | 596.4 | 131.5 | 727.9 | 無 |
| 百名山 | `.mt-map` | 19 | 374 | 355 | 596.4 | 58.0 | 654.4 | 無 |
| 歷史疆界 | `.hm-map-frame:not(.is-fullscreen)` | 19 | 374 | 355 | 596.4 | 147.5 | 743.9 | 無 |
| 都道府縣 | `.pa-sheet:not(.is-fullscreen)` | 19 | 374 | 355 | 596.4 | 90.0 | 686.4 | 無 |

名城左右差 1px 是原有外框 border 造成，實際與其餘五張地圖一致；六張高度均為 `596.4px`。六頁截圖亦已檢查，控制項位置、世界遺產版本、LIVE CAM 收起狀態及地圖左右留白均正常。

## 測試與建置

最後一次本地驗證：

```sh
cd /tmp/japan-live-camera/atlas
npm test -- --run \
  tests/map-overlay-layout.test.ts \
  tests/live-cam-maps.test.ts \
  tests/castles-interactions.test.ts \
  tests/mountain-map-selection.test.ts \
  tests/mountains-pages.test.ts
npm run build
git diff --check
```

結果：5 個測試檔、65 個測試全部通過；build 成功；`git diff --check` 通過。GitHub Actions 最新部署亦重新執行完整 `npm test`、`npm run build` 及 Pages URL 檢查並成功。

## 公開連結

- 首頁：https://cw91020251212.github.io/Japan-live-camera/atlas/
- 名城：https://cw91020251212.github.io/Japan-live-camera/atlas/castles/
- 世界遺產：https://cw91020251212.github.io/Japan-live-camera/atlas/heritage/
- LIVE CAM：https://cw91020251212.github.io/Japan-live-camera/atlas/map/all/
- 百名山：https://cw91020251212.github.io/Japan-live-camera/atlas/mountains/
- 歷史疆界：https://cw91020251212.github.io/Japan-live-camera/atlas/history/
- 都道府縣：https://cw91020251212.github.io/Japan-live-camera/atlas/prefecture-map/

Sandbox 預覽 base：

```text
https://3000-i3mtnss5mfyynykmw2uaz-ac31fce0.sg1.manus.computer/
```

例如：

- https://3000-i3mtnss5mfyynykmw2uaz-ac31fce0.sg1.manus.computer/heritage/
- https://3000-i3mtnss5mfyynykmw2uaz-ac31fce0.sg1.manus.computer/map/all/

## 重要檔案

- `src/map-corners.css`：所有地圖手機尺寸、左右留白、全螢幕例外的共用 contract。
- `src/main.ts`：全域 CSS import 及 route host；世界遺產 route 的 main class 目前仍是 `home-main`，不要移除相關 contract 修正前先重新實測。
- `src/map-page.css`：LIVE CAM stage、工具列、控制項及全螢幕樣式。
- `src/heritage.css`：世界遺產頁面與 popup；不要另加一套獨立手機地圖寬高規則。
- `src/castle-map.css`：名城地圖，作為手機視覺基準。
- `src/mountain-map.css`：百名山地圖及 OpenFreeMap 控制項。
- `src/history-map.css`：歷史 SVG 地圖及時間軸。
- `src/prefecture-atlas.css`：都道府縣 SVG atlas。
- `tests/map-overlay-layout.test.ts`：共用布局及控制項 contract 回歸測試。
- `tests/live-cam-maps.test.ts`：LIVE CAM 互動及 cue 文字回歸測試。
- `docs/change-report-2026-12-15-map-alignment.md`：完整歷史變更報告；其中較早段落的「尚未部署」文字屬於當時歷史狀態，最新部署狀態以本 V1.0 文件及 GitHub Actions 為準。
- `docs/ponytail-japan-live-camera-v1.0.md`：已調整為可跨專案使用的通用 Ponytail 工作模式，並保留 Japan-live-camera 的條件式附加規則；本機目前使用的 skill 位置是 `/home/ubuntu/skills/ponytail/SKILL.md`。

## 接手時的規則

1. 修改地圖手機寬高或左右留白前，先以 Chromium DOM 實測全部六張地圖，不能只跑 CSS 文字測試。
2. 共用尺寸要集中在 `src/map-corners.css`，避免再於六個頁面各自加入互相覆蓋的尺寸規則。
3. 改完後必須重新跑上述 65 個測試、build、diff check。
4. push 後要等 GitHub Pages build/deploy 成功，再用公開 URL 重跑六圖 rect 實測；commit 未部署前不可稱為公開版已更新。
5. 世界遺產尤其要檢查完整 ancestor chain，因為其 route 使用 `home-main`，容易把 16px 外距與頁面 padding 疊加。
6. 如果需要再次新增報告，請保留此 V1.0 文件作為交接基準，新增日期與 commit，不要覆寫既有報告。

## 通用 Ponytail 工作模式

已將外部 Ponytail 原則改寫成可跨專案使用的通用 coding skill：任何合適的程式、網站、腳本、修 bug、重構、測試及部署工作都可使用。它保留最小完整修改、先查根因、優先使用現有架構等原則；遇到特定 repository 時，先讀該專案自己的測試、workflow 及交接規則，不會把 Japan-live-camera 的命令或 selector 硬套到其他專案。預設使用 `full`；使用者說 `stop ponytail` 或 `normal mode` 時停止。

**V1.0 交接結論：** 目前六張手機地圖已完成統一尺寸、左右留白及公開版實測，GitHub Pages 已成功部署；後續 AI 可由最新 `origin/main` 及本文件繼續開發。
