# 地圖底圖與標誌對齊修正

日期：2026-12-15

## 問題

百名山頁面切換到 OpenFreeMap Positron 底圖後，Leaflet 上的山峰標誌與底圖位置不一致；放大或移動地圖後，偏移會更加明顯。

## 根因

Leaflet 的 EPSG:3857 地圖以 256px 世界寬度作為 zoom 0 基準，而 OpenFreeMap 的 MapLibre 向量圖磚以 512px tile world 作為基準。另一个問題是 MapLibre 畫布原本掛在 Leaflet 的 `.leaflet-map-pane` 內；Leaflet 拖動時會平移整個 map pane，如果同時同步 MapLibre camera，底圖就會發生雙重平移。

## 最終修改

- 在 `src/openfreemap-basemap.ts` 保留 `MAPLIBRE_ZOOM_OFFSET = -1`，讓 MapLibre 使用 `Leaflet zoom - 1`。
- 將 `openFreeMapBasemap` pane 從 Leaflet 的 `.leaflet-map-pane` 移到地圖容器的直接子層，讓底圖固定於 viewport，不會被 Leaflet 拖動 transform 一起平移。
- 因為底圖已不再跟隨 Leaflet pane 平移，恢復在 `move`／`zoom`／`resize` 事件同步 MapLibre 中心，確保拖動和縮放中的底圖與標誌保持同一個地理中心。
- 在百名山地圖停用 `zoomAnimation` 及 `markerZoomAnimation`，避免縮放期間兩套 transform 疊加。
- 回歸測試確認 pane 已移出 Leaflet mapPane，且同步事件沒有退回錯誤的延遲或雙重平移方案。

## 驗證

測試連結：

`https://3000-i3mtnss5mfyynykmw2uaz-ac31fce0.sg1.manus.computer/mountains/`

請切換「OpenFreeMap Positron（道路／地名）」後測試：橫向拖動、反向拖動、拖動後放大縮小，以及連續放大縮小。

以下命令已成功完成：

```sh
npm test -- --run tests/map-overlay-layout.test.ts tests/mountain-map-selection.test.ts tests/mountains-pages.test.ts
npm run build
```

結果：建置成功；3 個測試檔、37 個測試全部通過。

## 發布狀態

目前修正只存在本地工作副本，尚未 push 到 GitHub Pages；正式 GitHub push 仍因執行環境沒有 GitHub 登入認證而未完成。公開頁面因此仍可能載入舊版本，不能視為已發布。

## 手機版地圖控制項版面修正

本輪一併檢查百名山、名城／古城及世界遺產三種 Leaflet 地圖：

- 百名山的選擇器改為 44px 山形 SVG 圖示按鈕，底圖按鈕移入地圖左上角，兩者並排；選擇清單使用內容所需寬度，避免右側大片空白。
- 名城／古城的城名選擇器改為城山圖示按鈕，底圖控制項移入地圖 frame 並改為 icon-only，兩個控制項在左上角並排；全螢幕模式仍避開安全區及右上角全螢幕按鈕。
- 世界遺產的底圖控制項由地圖上方 toolbar 移入地圖 frame，啟用共用 `compact:true` icon-only 模式，並加入手機及全螢幕安全區定位。
- 歷史 SVG 地圖沒有同類底圖／地點浮動選擇器，因此保留年份時間軸與縮放工具；LIVE CAM 的底圖選擇仍是其既有 details 工具箱，不強行改成不相容的浮動按鈕。

新增版面回歸測試確認名城與世界遺產的控制項結構、icon-only 樣式及無障礙標籤；指定的 4 個測試檔共 54 個測試全部通過，`npm run build` 亦成功。

手機預覽：

- `https://3000-i3mtnss5mfyynykmw2uaz-ac31fce0.sg1.manus.computer/mountains/`
- `https://3000-i3mtnss5mfyynykmw2uaz-ac31fce0.sg1.manus.computer/castles/`
- `https://3000-i3mtnss5mfyynykmw2uaz-ac31fce0.sg1.manus.computer/heritage/`

## 世界遺產頁面手機版再修正

根據手機截圖再移除世界遺產頁面上方被圈掉的三組內容：標題下的說明文字、返回都道府縣連結，以及地圖上方可見的遺產數量狀態行。頁面只保留「篩選與顯示」details 面板；狀態資訊仍保留給螢幕閱讀器使用，不佔用視覺版面。

世界遺產地圖原本在手機 CSS 使用 `height:52vh; max-height:480px`，因此比都道府縣及百名山地圖短。現已改為與都道府縣地圖相同的 `clamp(210px, calc(100dvh - 101px), 900px)` 可視高度規則，並移除 480px 上限。

本次追加回歸測試後，指定的 4 個測試檔共 54 個測試全部通過，`npm run build` 成功。

## 都道府縣底圖漸變與篩選按鈕

- 世界遺產頁面的「篩選與顯示」改為較小的內容寬度按鈕，加入明確的向下三角箭頭；展開後箭頭會轉為向上，保留原有 details 大型參數視窗。
- 共用 Leaflet「都道府縣色塊」底圖改用 SVG `linearGradient`。每個有色區域均採左下較深、右上較淺的方向，四組底色全部套用，世界遺產、名城等使用共用底圖的頁面會同步受益。
- 都道府縣 SVG 主地圖原本已使用同方向漸變，本次補齊共用 Leaflet 底圖漏掉的純色區域。

本次指定測試 54 個全部通過，`npm run build` 成功。

## LIVE CAM 與名城地圖控制項統一

- LIVE CAM 地圖現在在地圖內左上顯示 icon-only 底圖選擇按鈕，右上顯示 44px 全螢幕按鈕，與其他 Atlas 地圖一致；兩個按鈕均保留 aria-label、原生選單及鍵盤操作。
- LIVE CAM 的「地圖工具」改為預設收起，使用者按下工具列才會展開底圖、鏡頭篩選及地圖顯示條件。
- 名城地圖移除底圖圖示旁多餘的「底圖」文字，城名山形按鈕及底圖圖示按鈕統一為 44px 並排尺寸。
- 共用 camera-basemap 的都道府縣區域全部加入左下深、右上淺的 SVG 漸變；這次補上 LIVE CAM 及名城頁面使用的另一套底圖繪製邏輯，不再只修改共用 GeoJSON 圖層。

本次指定測試 54 個全部通過，`npm run build` 成功。

## LIVE CAM 彈出縮圖與手機地圖邊緣觸控區

- LIVE CAM 圖釘摘要卡會優先顯示已核准的實景參考相片；沒有實景相片時，對 YouTube 鏡頭使用影片封面，圖片鏡頭則使用來源圖片。所有縮圖均標示為非即時畫面，載入失敗會自動移除，不留下空白框。
- LIVE CAM 地圖手機版左右各保留與其他地圖相同級別的 `clamp(36px, 12vw, 48px)` 觸控留白，使用 `touch-action: pan-y`，方便手指從邊緣上下拖動整頁；進入全螢幕時隱藏這兩條滑動區。

## LIVE CAM 彈出卡片縮圖重新排版

- 修正手機版鏡頭彈出卡片的縮圖位置：編號獨立在第一行，縮圖移到下一行左側，鏡頭地點文字放在縮圖右側。
- 關閉按鈕維持彈出卡片右上角，不再與 YouTube 或相片縮圖重疊。
- 實際預覽已點選 #185 琵琶湖確認：縮圖可見，關閉按鈕與縮圖分離。

## 本輪手機地圖邊距與公開版本核對

- 移除 LIVE CAM 標題旁的橫向說明文字，只保留影片圖示與「LIVE CAM」標題；`aria-describedby` 仍指向簡潔的 LIVE CAM cue，供輔助技術辨識地圖。
- LIVE CAM、世界遺產、百名山、歷史及都道府縣地圖在手機版加入小幅側邊留白，參考名城地圖的視覺比例；各地圖全螢幕模式維持滿版，不受手機留白規則影響。
- 世界遺產手機頁面把 page padding 收窄至 8px，地圖 frame 使用 4px 內縮，避免先前截圖中兩側空位過大；原先已完成的 `100dvh - 101px` 地圖高度規則保留。
- 已確認目前本地 `main` 包含世界遺產修正版，並將在本輪測試及提交後重新觸發手動 GitHub Pages workflow；在 workflow 完成前，公開頁面不宣稱已更新。

## 所有手機地圖統一尺寸契約

- 以名城地圖為唯一基準：手機非全螢幕地圖視窗左右距離螢幕邊緣 19px，高度使用 `min(70dvh, 680px)`，最小高度 420px。
- 將 LIVE CAM、世界遺產、百名山、歷史、都道府縣及名城的共同尺寸規則集中到 `src/map-corners.css`；各頁面 CSS 不再各自維護另一套手機地圖寬高。
- 全螢幕狀態仍由各地圖原有的滿版規則接管，不套用 19px 邊距。
- 追加修正：原先把 19px 加在各頁面既有 padding 之後，造成世界遺產等頁面實際邊距被重複計算；現改由共用契約統一頁面內縮為 19px，地圖 frame 不再額外加內縮，確保最終螢幕外緣與名城相同。


## 共用 contract 未載入的根因修正

本輪以 Chromium 在同一 `393×852` 手機 viewport 直接量度 GitHub Pages 公開版六張地圖，發現上一版的共用 CSS 規則雖然存在於 `src/map-corners.css`，但只由 LIVE CAM 與都道府縣模組 import；世界遺產、百名山及歷史路由沒有載入它，故仍使用各頁舊有 padding、margin 與高度。

部署前公開版實測如下：

| 地圖 | selector | left | right | width | height |
|---|---|---:|---:|---:|---:|
| 名城 | `.castle-map` | 20 | 373 | 353 | 596.4 |
| 世界遺產 | `.wh-map` | 35 | 358 | 323 | 443.0 |
| LIVE CAM | `.ma-map-stage:not(.is-fullscreen)` | 19 | 374 | 355 | 596.4 |
| 百名山 | `.mt-map` | 10 | 383 | 373 | 734.0 |
| 歷史 | `.hm-map-frame:not(.is-fullscreen)` | 23 | 370 | 347 | 613.4 |
| 都道府縣 | `.pa-sheet:not(.is-fullscreen)` | 19 | 374 | 355 | 596.4 |

已在 `src/main.ts` 加入全域 `import './map-corners.css'`，令六個路由實際載入同一套手機尺寸 contract；沒有新增各頁重複尺寸規則。修正後重新完成指定 5 個測試檔共 65 個測試、`npm run build` 及 `git diff --check`。

下一步會在新部署完成後，再以同一 Chromium viewport 重新量度公開版六張地圖，並只以實測結果確認是否全部與名城一致。

## 公開版第二輪實測與世界遺產父層修正

新 commit 部署後，公開版實測確認共用高度已套用；LIVE CAM、百名山、歷史及都道府縣亦已與名城一致為 596.4px 高、19px 左右留白。世界遺產仍為 `left 35 / width 323`，進一步檢查 DOM 發現不是地圖 frame margin，而是 `.wh-page` 被全站 section 版面規則收窄至 `left 16 / width 361`。

已在同一個 `src/map-corners.css` 手機共用 contract 補上 `.wh-page` 的 `width:100%`、`max-width:none`、`margin-inline:0` 及 `box-sizing:border-box`，令其內容區與其他地圖一樣由 viewport 只保留 19px 兩側留白。這次仍沒有新增世界遺產專屬地圖寬高規則。

## 最終共用 contract 微調

回歸測試以固定 selector 文字確認共用規則，因此保留 `.wh-page,.mt-page,.hm-page` 的共同 padding selector，再由同一 media block 的 `.wh-page` override 清除世界遺產頁面外層的寬度收窄。這不是獨立地圖尺寸規則，而是讓世界遺產與其他地圖共享相同 viewport contract 的父層修正。

修正後指定 5 個測試檔共 65 個測試全部通過，`npm run build` 成功，`git diff --check` 通過。

## 最後發現的 route 父層外縮

公開版最後一次量度仍顯示世界遺產為 `left 35 / width 323`。追查完整 DOM ancestor 後確認，世界遺產 route 的 `<main>` class 是 `home-main`，帶有 `margin-inline:16px`、width `361px`；因此 `.wh-page` 即使設為 `width:100%`，仍只能填滿 361px。

已在共用手機 contract 加入 `#main.home-main:has(.wh-page)` 的滿 viewport 規則，只針對包含世界遺產頁面的 main 清除外層左右 margin，其他首頁 `home-main` 不受影響。之後將重新跑測試、部署及公開版六圖量度。
