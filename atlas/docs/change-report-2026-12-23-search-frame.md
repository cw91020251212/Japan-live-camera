# 2026-12-23 搜尋框邊框與對齊修改

## 修改內容

- 移除首頁搜尋區外層 `.home-camera-search` 的框線及白色卡片背景。
- 保留內層 `.spot-search` 搜尋輸入框原有的細框線。
- 在手機版移除搜尋區外層內距，使內層搜尋框與上方「LIVE CAM 全國鏡頭地圖」按鈕共用相同左右邊界。

## 修改原因

使用者指出搜尋區同時出現外框及內框，只需要保留內層細框，並要求內層搜尋框左右邊位與上方按鈕對齊。

## 驗證

- `npm test` 通過。
- `npm run build` 通過，成功產生 `dist/atlas` Pages 建置輸出。

## 追加修改：翻頁按鈕

- 將「上一篇／下一篇」按鈕由透明背景改為淺色底，避免與網格背景混在一起。
- 啟用中的按鈕滑鼠移入時使用白色底；停用中的「上一篇」使用較淡底色並提高可讀性。

## 追加修改：地圖全屏詳細資料遮罩

- 修正共用 `atlas-fullscreen` 控制器：在地圖彈窗按下詳細資料按鈕時，先同步退出全屏浮動視窗。
- 同步解除 `inert`、`aria-hidden`、固定定位及頁面滾動鎖定，避免詳細資料已開啟卻被舊地圖視窗遮住。
- 適用於名城、世界遺產、名山、溫泉及 LIVE CAM 地圖的詳細資料按鈕。
- 新增全屏回歸測試，驗證詳細資料操作會先關閉共用浮動遮罩。

## 驗證

- `npx vitest run tests/atlas-fullscreen.test.ts` 通過。
- `npm run build` 通過。
- 專案完整測試仍有與本次改動無關的既有測試／資料環境失敗，未將那些失敗歸因於本次修正。

## 追加修正：sheet 外部浮動視窗

- 進一步發現部分 Leaflet 浮動視窗會渲染在全屏 sheet 外，原本只掛在 sheet 的捕獲事件無法攔截其詳細資料按鈕。
- 將詳細資料捕獲事件提升到 document 層級，確保先退出全屏，再由原地圖流程開啟詳細頁。
- 新增 sheet 外部彈窗回歸測試。

## 追加修正：百名山全屏詳細資料

- 實際瀏覽器測試發現百名山使用自己的 `mt-map-expanded` 全屏流程，未經共用 `atlas-fullscreen` 控制器。
- 修正百名山彈窗的「查看完整山峰資料」流程：開啟詳細對話框前先同步收起地圖全屏；若使用原生 Fullscreen API，也一併退出原生全屏。
- 測試順序：百名山 → 展開地圖 → 開啟山峰彈窗 → 查看完整山峰資料。

## 百名山第二次修正：Leaflet popup 位於 mapFrame 外

- 公開黑盒測試再次確認百名山 popup 並不在 `mapFrame` 內，導致原有 click handler 完全收不到詳細資料按鈕。
- 將百名山 popup 詳細資料事件改為 document capture，並在 detail handler 執行前收起 `mt-map-expanded`。

## 追加修正：全屏控制列對齊及更新 reset

- 百名山全屏控制列統一 refresh、山名選擇、底圖三個按鈕的 top/left/safe-area 座標，避免手機全屏時 refresh 垂直錯位。
- 更新按鈕不再只依賴頁面 reload：百名山會關閉 popup／詳細對話框、清除已選山峰與搜尋／篩選狀態，重新渲染全部百名山並 fit 回日本全圖。
- 共用更新控制器在 reset callback 完成後恢復按鈕可用狀態。
- 回歸測試：`atlas-map-refresh.test.ts`、`atlas-fullscreen.test.ts` 通過；正式 build 通過。
