# 「日本在望」地方指南：如何更新縣頁

**編輯入口：** [`../data/local-guides.json`](../data/local-guides.json)。找兩位數縣代碼：`01` 北海道、`13` 東京、`47` 沖繩。每縣的 `items` 是有次序的；首三項直接顯示，其餘按主題收起。改次序就會改變手機讀者先看到的內容。這份檔案只放旅遊文字，不放鏡頭或照片。

## 加一項地方特色

1. 先開主辦方、景區管理機構、博物館、交通營運者、縣市觀光機構或日本政府觀光局的介紹內頁。確認寫的是同一地點，並檢查翻譯版有沒有遺漏日文版的停辦、維修或預約告示。
2. 用繁體中文寫一個具名標題 `title`，在 `text` 用一兩句交代「去邊、睇甚麼」。`sourceLabel` 寫機構或頁名，`url` 填直接支持該段的 HTTPS 內頁。來源只有某年一屆的日期，就不要寫成每年固定日程。不要把鄰近鏡頭寫成祭典直播。
3. `category` 只選一項：`festival` 祭典花火、`season` 四季自然、`food` 地方飲食、`craft` 特產工藝、`castle` 城郭古蹟、`history` 歷史傳說、`people` 人物作品、`walk` 散步行程。**不設每縣分類配額。** 寫城堡要分清原有天守、復建建築與城址；傳說交代是誰或何地相傳；人物以可到訪的館舍或作品為入口。
4. 對照 [`prefecture-sights.json`](../data/prefecture-sights.json) 內原有兩個景點。相同內容毋須再寫一項。首三項盡量有不同主題，方便讀者挑選。更新縣資料時一併修改該縣的 `checkedOn`；若同縣只複查一項，單獨更新該項日期，不要改整縣日期。

`access` 是實用交通，交代具名機場、車站或港口與目的地；機場在鄰縣便寫清楚。除非有持續維護安排，避免刊登可能調整的班次、車費和臨時路線。

## 人口、讀音和縣廳所在地

人口統一由 [`../data/prefecture-population.json`](../data/prefecture-population.json) 供應。這一版採 [總務省統計局《2025 年國勢調查》結果概要，表Ⅰ－２－１](https://www.stat.go.jp/data/kokusei/2025/kekka/pdf/outline_01.pdf)。取 2025 年 10 月 1 日常住總人口，以「人」為單位，包括外國居民。47 縣總和是 **122,972,528 人**。換統計表時須一次更新所有縣的 `values`、調查日期、來源、方法及測試的全國對照值；不能以單一城市人口或不同年份的縣估計替換。

日文讀音依[總務省全國地方公共團體代碼](https://www.soumu.go.jp/denshijiti/code.html)表內縣名假名轉寫為平假名。行政所在地採 [J-LIS 都道府縣廳地址表](https://www.j-lis.go.jp/spd/code-address/todouhuken/cms_16914188.html)的市或區，顯示繁體中文名稱。例如東京都都廳在新宿區；埼玉縣廳所在地的日文市名為「さいたま市」。

## 檢查及發佈

在 GitHub 儲存庫的 `atlas/` 執行 `npm ci`、`npm test`，再執行下列巢狀路徑檢查：

```sh
npm run build:pages -- --base /Japan-live-camera/atlas/ --outDir /tmp/atlas-guides-build
npm run verify:pages -- --base /Japan-live-camera/atlas/ --dir /tmp/atlas-guides-build
```

在 `main` 更新 `atlas/`，由根目錄 `.github/workflows/deploy-pages.yml` 一起建置舊站和新站。不要單獨上傳 `atlas/` 的產物取代整個 Pages 網站。Actions 的 `deploy` 成功後，開正式站的 `/Japan-live-camera/atlas/places/13/` 或本次改動的縣頁，確認相片、地方內容、人口日期與唯一的 LIVE CAM 入口。其他部署注意事項見[原有 GitHub Pages 說明](github-pages.md)。
