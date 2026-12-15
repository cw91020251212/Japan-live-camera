# 地圖底圖與標誌對齊修正

日期：2026-12-15

## 問題

百名山頁面切換到 OpenFreeMap Positron 底圖後，Leaflet 上的山峰標誌與底圖位置不一致；放大或移動地圖後，偏移會更加明顯。

## 根因

Leaflet 的 EPSG:3857 地圖以 256px 世界寬度作為 zoom 0 基準，而 OpenFreeMap 的 MapLibre 向量圖磚以 512px tile world 作為基準。除此之外，MapLibre 畫布掛在 Leaflet pane 內；Leaflet 的 zoom 動畫會對整個 map pane 做 CSS transform，同一時間 MapLibre 又更新自己的 camera，兩套縮放變換會疊加，導致放大後底圖與標誌相對走位。

## 修改

- 在 `src/openfreemap-basemap.ts` 新增 `MAPLIBRE_ZOOM_OFFSET = -1`，讓 MapLibre 使用 `Leaflet zoom - 1`。
- 保留 Leaflet `move`／`zoom`／`resize` 與 MapLibre 的中心、zoom 同步。
- 在百名山地圖停用 `zoomAnimation` 及 `markerZoomAnimation`，避免 Leaflet pane transform 與 MapLibre canvas camera 同時變換；拖動仍維持同步。
- 新增回歸測試，確保 OpenFreeMap 的 zoom offset 與百名山頁面的動畫設定不可被誤改。

## 驗證

已在正確的本地預覽頁測試：

`https://3000-i3mtnss5mfyynykmw2uaz-ac31fce0.sg1.manus.computer/mountains/`

切換「OpenFreeMap Positron（道路／地名）」後，直接連續放大三次；檢查到 Leaflet map pane 的 transform 保持 `translate3d(0px, 0px, 0px)`，沒有再出現縮放動畫期間的額外 pane transform。

以下命令已成功完成：

```sh
npm test -- --run tests/map-overlay-layout.test.ts tests/mountain-map-selection.test.ts tests/mountains-pages.test.ts
npm run build
```

結果：建置成功；3 個測試檔、37 個測試全部通過。

## 發布狀態

目前修正只存在本地工作副本，尚未 push 到 GitHub Pages；正式 GitHub push 仍因執行環境沒有 GitHub 登入認證而未完成。公開頁面因此仍可能載入舊版本，不能視為已發布。
