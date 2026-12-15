# 地圖底圖與標誌對齊修正

日期：2026-12-15

## 問題

百名山頁面切換到 OpenFreeMap Positron 底圖後，Leaflet 上的山峰標誌與底圖位置不一致；放大或移動地圖後，偏移會更加明顯。

## 根因

Leaflet 的 EPSG:3857 地圖以 256px 世界寬度作為 zoom 0 基準，而 OpenFreeMap 的 MapLibre 向量圖磚以 512px tile world 作為基準。原程式將兩者使用相同的數字 zoom 傳入，導致 MapLibre 底圖相對於 Leaflet 標誌使用了不同的比例尺。

## 修改

- 在 `src/openfreemap-basemap.ts` 新增 `MAPLIBRE_ZOOM_OFFSET = -1`。
- MapLibre 初始化與每次 Leaflet `move`／`zoom`／`resize` 同步時，都使用 `Leaflet zoom - 1`。
- 新增版面回歸測試，確保縮放偏移不可被移除或誤改。

## 驗證

以下命令已成功完成：

```sh
npm run build
npx vitest run tests/map-overlay-layout.test.ts tests/mountain-map-selection.test.ts tests/mountains-pages.test.ts
```

結果：建置成功；3 個測試檔、37 個測試全部通過。

## 發布狀態

修正已建立本地提交 `5911978`（`fix: align OpenFreeMap with mountain markers`）。目前尚未 push 到 GitHub Pages，原因是此執行環境沒有 GitHub 登入認證；GitHub 拒絕了 HTTPS push。線上頁面因此仍會載入舊版本。
