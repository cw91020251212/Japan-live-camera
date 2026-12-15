
## 公開版第二輪實測與世界遺產父層修正

新 commit 部署後，公開版實測確認共用高度已套用；LIVE CAM、百名山、歷史及都道府縣亦已與名城一致為 596.4px 高、19px 左右留白。世界遺產仍為 `left 35 / width 323`，進一步檢查 DOM 發現不是地圖 frame margin，而是 `.wh-page` 被全站 section 版面規則收窄至 `left 16 / width 361`。

已在同一個 `src/map-corners.css` 手機共用 contract 補上 `.wh-page` 的 `width:100%`、`max-width:none`、`margin-inline:0` 及 `box-sizing:border-box`，令其內容區與其他地圖一樣由 viewport 只保留 19px 兩側留白。這次仍沒有新增世界遺產專屬地圖寬高規則。

## 最終共用 contract 微調

回歸測試以固定 selector 文字確認共用規則，因此保留 `.wh-page,.mt-page,.hm-page` 的共同 padding selector，再由同一 media block 的 `.wh-page` override 清除世界遺產頁面外層的寬度收窄。這不是獨立地圖尺寸規則，而是讓世界遺產與其他地圖共享相同 viewport contract 的父層修正。

修正後指定 5 個測試檔共 65 個測試全部通過，`npm run build` 成功，`git diff --check` 通過。
