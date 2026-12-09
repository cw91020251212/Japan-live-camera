# 「日本在望」地方指南：如何更新縣頁

**編輯入口：** [`../data/local-guides.json`](../data/local-guides.json)。找兩位數縣代碼：`01` 北海道、`13` 東京、`47` 沖繩。每縣的 `items` 是有次序的；首三項直接顯示，其餘按主題收起。改次序就會改變手機讀者先看到的內容。這份檔案只放旅遊文字，不放鏡頭或照片。

## 加一項地方特色

1. 先開主辦方、景區管理機構、博物館、交通營運者、縣市觀光機構或日本政府觀光局的介紹內頁。確認寫的是同一地點，並檢查翻譯版有沒有遺漏日文版的停辦、維修或預約告示。
2. 用繁體中文寫一個具名標題 `title`，在 `text` 用一兩句交代「去邊、睇甚麼」。`sourceLabel` 寫機構或頁名，`url` 填直接支持該段的 HTTPS 內頁。來源只有某年一屆的日期，就不要寫成每年固定日程。不要把鄰近鏡頭寫成祭典直播。
3. `category` 只選一項：`festival` 祭典花火、`season` 四季自然、`food` 地方飲食、`craft` 特產工藝、`castle` 城郭古蹟、`history` 歷史傳說、`people` 人物作品、`athlete` 運動員、`mascot` 吉祥物、`walk` 散步行程。**不設每縣分類配額。** 寫城堡要分清原有天守、復建建築與城址；傳說交代是誰或何地相傳；人物以可到訪的館舍或作品為入口。
4. 對照 [`prefecture-sights.json`](../data/prefecture-sights.json) 內原有兩個景點。相同內容毋須再寫一項。首三項盡量有不同主題，方便讀者挑選。更新縣資料時一併修改該縣的 `checkedOn`；若同縣只複查一項，單獨更新該項日期，不要改整縣日期。

北海道是例外。縣頁不用一般的「首三項＋主題」列表，而是按[北海道官方旅遊分區](https://www.visit-hokkaido.jp/access/in_hokkaido.html)顯示四個可收合的入口：道央 `central`、道南 `south`、道北 `north`、道東 `east`。每則 `items` 除了主題 `category`，也要填 `area`，並只在其實際所在地列出一次。`areas` 存各區的路線提示、代表地名和官方連結。搜尋會展開正確地區並定位到文章；不要為了改分區而改現有文章標題或另造一個縣代碼。

新增可遊覽的地方時可設 `destination: true`，在「景點與旅遊」產生通往同頁內文的入口。運動員寫清地方關係和運動項目；吉祥物以 `detail` 標明管理機構和角色層級，不把市町或專案角色當成全縣角色。跨全北海道的角色用 `area: "statewide"`，不歸入任何旅遊分區。可透過 `extraSource`（`sourceLabel`、`url`）補充第二個官方來源。

`access` 是實用交通，交代具名機場、車站或港口與目的地；機場在鄰縣便寫清楚。除非有持續維護安排，避免刊登可能調整的班次、車費和臨時路線。

## 人口、讀音和縣廳所在地

人口統一由 [`../data/prefecture-population.json`](../data/prefecture-population.json) 供應。這一版採 [總務省統計局《2025 年國勢調查》結果概要，表Ⅰ－２－１](https://www.stat.go.jp/data/kokusei/2025/kekka/pdf/outline_01.pdf)。取 2025 年 10 月 1 日常住總人口，以「人」為單位，包括外國居民。47 縣總和是 **122,972,528 人**。換統計表時須一次更新所有縣的 `values`、調查日期、來源、方法及測試的全國對照值；不能以單一城市人口或不同年份的縣估計替換。

日文讀音依[總務省全國地方公共團體代碼](https://www.soumu.go.jp/denshijiti/code.html)表內縣名假名轉寫為平假名。行政所在地採 [J-LIS 都道府縣廳地址表](https://www.j-lis.go.jp/spd/code-address/todouhuken/cms_16914188.html)的市或區，顯示繁體中文名稱。例如東京都都廳在新宿區；埼玉縣廳所在地的日文市名為「さいたま市」。

## 新增或更換日語音檔

縣頁的喇叭播放同站 `public/audio/ja/` 裡的 MP3，不會開啟咪高峰，也不依賴訪客的日語語音包。縣名用 `pref-01` 至 `pref-47`，讀完整行政名稱，例如「京都府」，不要換成只有「京都」的錄音。第一版以東京日語教學聲線合成；名稱來源連結是文字資料，不是錄音供應者。

地方名物可按需要加入。先在 [`pronunciation-terms.json`](../data/pronunciation-terms.json) 填縣代碼、對應的中文條目標題、日文原名、平假名、固定的 `term-…` 識別碼及名稱來源。音檔只讀所標示的日文；例如「月島文字燒街」條目介紹的「もんじゃ焼き」是菜名，不是街名。

把 MP3 存成 `<識別碼>.mp3`，核對詞首詞尾及檔名，再在 [`pronunciation-sources.json`](../data/pronunciation-sources.json) 記錄聲音類型與出處。使用真人錄音前須核實完整詞語、再發佈權、原檔網址、作者和授權條款；若有剪接或其他改動，須在出處頁交代。執行 `node scripts/build-pronunciation-credits.mjs` 重新產生公開出處頁，連同音檔及資料表一併提交。若改用真人錄音，亦須更新縣頁的語音提示。

## 首頁如何找到內文

首頁同時搜尋鏡頭與各縣站內旅遊文字，兩類結果分開。讀者可以用 `?q=洞爺湖#home-search-results` 分享搜尋；「北海道」下的「有珠山纜車」是內文命中，點選會展開並定位到該篇。縣名目錄和鏡頭地圖仍各自只列縣名或鏡頭，找不到時可以帶同原關鍵字改搜全站旅遊內文。

編輯時請把具體地名寫進有來源的段落，不需要另設關鍵字清單。景點、圖說和地方故事的段落識別碼由類型及標題產生；調換排序不影響連結，改標題則要檢查舊連結。外部官網的全文及未在本站展示的素材不作為旅遊文字結果。

## 連結地方照片與對應文章

照片仍放在 [`extra-photos.json`](../data/extra-photos.json)，不放進指南文字檔。可選填 `guideTitle`，內容須與同縣有效文章的 `title` 完全相同；前後空白會移除。同一文章可連結多張照片，每張有「看實景相片（圖說）」同頁連結。照片圖說另有返回文章的連結，沿用現有連結樣式。

所有照片都保留原來的主圖補位及「地方風景」位置，按資料順序顯示一次。即使文章分類收起，照片也預設可見，完整畫面、圖說、作者、來源及授權樣式不變。沒有原有主圖時，第一張新增照片仍作主圖。與原有主圖相同的素材不重複顯示，文章連結指向原有主圖的圖說。

沒有 `guideTitle`、空白或非字串的值、找不到同縣有效文章的照片，照常顯示，只不加文章連結。照片搜尋及舊連結仍使用原有 `caption` 產生的 `travel-photo-…` 識別碼，原有主圖保留 `travel-photo-main`。返回文章會展開該文章所在分類或北海道分區，並把鍵盤焦點移到文章。載入失敗只移除圖片，圖說、出處、返回連結及同一識別碼留在原有文字備援位置。

更改文章標題時須同步修改 `guideTitle`；更改圖說時須檢查舊照片連結。每縣圖說應保持唯一，以免多張照片共用片段識別碼。

「攝影出處」的縣頁清單由 `getExtraPhotos` 自動列出所有照片，不受文章綁定影響。若新增素材另有靜態出處登記，也須由素材編輯者同步更新。可用合成資料檢查整合：`npx vitest run tests/guide-photos.test.ts tests/extra-photos.test.ts tests/travel-target.test.ts tests/local-guide-ui.test.ts`。

## 檢查及發佈

在 GitHub 儲存庫的 `atlas/` 執行 `npm ci`、`npm test`，再執行下列巢狀路徑檢查：

```sh
npm run build:pages -- --base /Japan-live-camera/atlas/ --outDir /tmp/atlas-guides-build
npm run verify:pages -- --base /Japan-live-camera/atlas/ --dir /tmp/atlas-guides-build
```

在 `main` 更新 `atlas/`，由根目錄 `.github/workflows/deploy-pages.yml` 一起建置舊站和新站。不要單獨上傳 `atlas/` 的產物取代整個 Pages 網站。Actions 的 `deploy` 成功後，開正式站的 `/Japan-live-camera/atlas/places/13/` 或本次改動的縣頁，確認相片、地方內容、人口日期與唯一的 LIVE CAM 入口。其他部署注意事項見[原有 GitHub Pages 說明](github-pages.md)。
