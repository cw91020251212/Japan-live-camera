# 人物肖像與運動員照片授權

新增地方風景及其他非人物照片仍只接受 CC0 或公有領域；原有照片及授權不變。新增人物肖像與運動員照片另可使用已核實的 CC BY 或 CC BY-SA。不得使用 NC、ND、只有 GFDL 的素材或合理使用圖片。標示人物姓名不代表照片已獲授權；必須核對原作頁的作者、授權及實際拍攝對象。

## 照片資料欄位

照片仍加入 `data/extra-photos.json`，不改用另一種輸出格式。除原有的縣代碼、站內 WebP 路徑、圖說、替代文字和尺寸外，人物肖像須填 `role: "portrait"`、`guideTitle` 及 `attributionNote`。`guideTitle` 去除前後空白後，須完全匹配 `data/local-guides.json` 同縣現有 `people` 或 `athlete` 分類的標題。城堡、吉祥物、歷史或其他分類不適用這項新增授權政策；人物相關的館舍照片也不能當作人物肖像。

以下只示範欄位，檔名與來源須換成已核實的實際素材：

```json
{
  "code": "13",
  "url": "/photos/extra-13-person-portrait.webp",
  "caption": "人物姓名與拍攝場合",
  "alt": "人物姿態與照片內容",
  "role": "portrait",
  "guideTitle": "池江璃花子：江戶川出身的泳手",
  "author": "原作頁指定的作者署名",
  "sourceUrl": "https://commons.wikimedia.org/wiki/File:Example.jpg",
  "license": "CC BY-SA 4.0",
  "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
  "attributionNote": "保留全幅；縮小並轉為 WebP，未裁切。",
  "width": 800,
  "height": 1200
}
```

`author` 使用素材中實際提供的署名，包括原作要求的 attribution；不要自行換成上傳者、人物姓名或「Wikimedia」。`sourceUrl` 填原作介紹頁，`licenseUrl` 填該作品實際適用的 Creative Commons canonical deed，兩者均須是無帳密的 HTTPS 連結。

## 授權名稱與轉檔

`license` 接受 `CC BY` 或 `CC BY-SA`，版本為 `1.0`、`2.0`、`2.5`、`3.0` 或 `4.0`。授權網址的 `by`／`by-sa` 與版本必須逐一相同。經核實的地區移植版可保留 `/jp/` 等原有地區尾段，亦可使用 canonical deed 的語言尾段，例如 `deed.en`。4.0 使用國際版，不填地區移植尾段。程式檢查網址格式及對應關係；素材編輯者須確認該地區版本確實存在，而且是原作頁指定的授權。

保留照片全幅，不裁切。縮小並轉檔時，`attributionNote` 填「保留全幅；縮小並轉為 WebP，未裁切。」；沒有縮小、只轉檔時，填「轉為 WebP，未裁切。」。兩者皆須如實記錄，不能留空。

CC BY-SA 照片的 WebP 版本繼續採用同一授權，不可換成 CC BY 或 CC0。照片卡片、行內閱讀副本和公開「攝影出處」目錄都保留作者、原作連結、精確授權名稱及轉檔說明。若另有靜態出處登記，由素材編輯者同步更新。

## 驗證

執行 `npx vitest run tests/extra-photos.test.ts tests/extra-photos-data.test.ts tests/portrait-photo-validation.test.ts`。原有無人物角色的 CC BY 測例仍須被拒絕；新測例檢查同縣分類綁定、完整欄位、轉檔說明、安全網址及授權代碼／版本一致。
