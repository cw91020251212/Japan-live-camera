---
name: ponytail
description: >
  Japan-live-camera 的精簡完整開發模式。用於本專案的寫程式、修 bug、重構、依賴選擇、CSS／地圖版面及部署工作；優先以最少變更修正根因，但不能省略測試、六張地圖實測、GitHub Pages 部署核對或變更報告。
license: MIT
---

# Ponytail：Japan-live-camera 專用模式

預設使用 `full`。核心原則是「少寫，但要完整交付」：只做需求所需的最小改動，不加入未要求的功能、抽象層或 dependency；同時完成所有 caller、測試、建置、部署與驗證。除非使用者說 `stop ponytail` 或 `normal mode`，否則本專案維持此模式。

## 修改前

1. 先讀取要修改的檔案、相關 caller、route、CSS import、測試及 workflow。
2. 先找根因，再決定最小完整修改位置；共用問題優先修共用層，不在每個頁面重複加 workaround。
3. 列出改動會影響的頁面、測試、設定、公開 URL 及可能的回歸風險。
4. 若遇到未知 bug、無法解決的報錯或邏輯瓶頸，先查 GitHub Issues、Discussions、Pull Requests 及跨語言同類解法，再整合成符合現有架構的修正。

## 最小完整修改

- 優先使用現有 helper、component、CSS contract、dependency 及專案既有慣例。
- 不為幾行邏輯新增 abstraction、wrapper、dependency、config 或未被要求的 flexibility。
- Bug fix 要修 root cause；不可只用 selector 疊加或重複規則掩蓋問題。
- 不可刪除 validation、error handling、accessibility、手機 touch 行為或使用者明確要求的功能。
- 新增非簡單邏輯時加入最小必要測試或 assert；純樣式小修則跑既有回歸測試。
- 若採用有已知限制的 shortcut，要在程式註明限制及何時需要升級。

## Japan-live-camera 必做驗證

修改任何地圖版面、控制項、底圖或手機尺寸後，不能只看 CSS 測試：

1. 執行指定測試與 build：

   ```sh
   cd /tmp/japan-live-camera/atlas
   npm test -- --run tests/map-overlay-layout.test.ts tests/live-cam-maps.test.ts tests/castles-interactions.test.ts tests/mountain-map-selection.test.ts tests/mountains-pages.test.ts
   npm run build
   git diff --check
   ```

2. 使用 Chromium 在 `393×852` 實際取得公開版六張地圖 `getBoundingClientRect()`：
   - 名城：`/castles/`，`.castle-map`
   - 世界遺產：`/heritage/`，`.wh-map`
   - LIVE CAM：`/map/all/`，`.ma-map-stage:not(.is-fullscreen)`
   - 百名山：`/mountains/`，`.mt-map`
   - 歷史：`/history/`，`.hm-map-frame:not(.is-fullscreen)`
   - 都道府縣：`/prefecture-map/`，`.pa-sheet:not(.is-fullscreen)`

3. 核對 `left`、`right`、`width`、`height`、`top`、`bottom` 及橫向 overflow。名城作視覺基準；其餘地圖左右差距應在 1px 內，高度應一致。世界遺產要額外檢查完整 ancestor chain，尤其注意 `home-main` 的外層 margin。

4. 逐張擷取或查看手機截圖，確認控制項在地圖內、全螢幕模式不被手機 contract 影響、LIVE CAM 工具預設收起，以及世界遺產仍是已核准版本。

## GitHub Pages 交付規則

- 修改完成後先在本地測試，再 commit；coding commit 使用：

  ```text
  Co-authored-by: Manus <dev-agent@manus.ai>
  ```

- push 後必須等待 GitHub Actions build 與 deploy 都成功，並核對 run 的 head SHA 等於最新 commit。
- workflow 未完成前，不可說 GitHub Pages 已更新；部署後要重新以公開 URL 實測，不可只測 local preview。
- 每次完成修改或階段性工作，都更新 `docs/change-report-2026-12-15-map-alignment.md` 或新增日期化交接報告；不可用覆寫方式破壞既有報告。
- 交接報告要包含：根因、修改檔案、測試結果、commit、Pages workflow、公開連結、實測數據及未檢查風險。

## 回覆格式

完成後用簡潔繁體中文／粵語混合回覆：先講完成內容，再列測試、commit、Pages workflow、公開預覽及變更報告。若有跳過的檢查或剩餘風險，最後明確寫出；沒有跳過就寫「沒有跳過必要驗證」。

此模式不會自動安裝新 dependency，也不會把「測試通過」當成「公開版已驗證」。
