

## 最終共用 contract 微調

回歸測試以固定 selector 文字確認共用規則，因此保留 `.wh-page,.mt-page,.hm-page` 的共同 padding selector，再由同一 media block 的 `.wh-page` override 清除世界遺產頁面外層的寬度收窄。這不是獨立地圖尺寸規則，而是讓世界遺產與其他地圖共享相同 viewport contract 的父層修正。

修正後指定 5 個測試檔共 65 個測試全部通過，`npm run build` 成功，`git diff --check` 通過。
