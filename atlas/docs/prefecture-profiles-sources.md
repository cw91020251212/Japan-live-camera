47 個都道府縣簡介均以同一 JNTO 官方 Japan Travel 都道府縣目錄列出的縣頁為來源。[48]

簡介由繁體中文重新撰寫，著重地形、街區、地方文化與季節景色。它們介紹當地可探索的內容，不聲稱本站鏡頭能看到所述地點。

## 官方頁面核對

先由官方目錄的導覽列取得完整縣頁清單，再用 4 個並行 HTTP GET 工作核對全部 47 頁。北海道與沖繩採用導覽列中的縣頁，不以區域首頁代替。每頁均檢查 HTTP 200、無轉址、HTML 內容類型，以及 title、h1 與縣名一致；另檢查共同版型的主文、標籤及標題。

本次核對日期：2026-12-09 UTC。英文縣頁保存為內部事實核對來源；公開 sourceUrl 採用同縣繁中頁，保留 `?language=tw` 避免轉到英文。繁中清單來自共用景點批次已列舉的官方頁，並再次檢查其路徑與英文目錄縣頁一致、HTTP 200、無轉址及繁中縣名標題。

`prefecture-profiles-sources.json` 保留各縣 URL、標題、頁面雜湊、HTTP 狀態和抓取時間。每縣只留最多 100 字的原文片段；matchedTerms 記錄批次已在同一縣頁主文、標籤或季節段落找到的地名與事實詞。中文句意另經編輯檢視，不由字詞命中自動證明。官網完整原文只保存在暫存 HTML，不加入正式工程資料。

## 重跑批次

需要 Python 3、requests 與 beautifulsoup4。從專案根目錄執行：

```sh
python3 -m pip install requests beautifulsoup4
python3 scripts/verify-prefecture-profiles.py --concurrency 4
npm test -- tests/prefecture-profiles.test.ts
```

批次只從同一官方目錄列舉縣頁，不逐縣搜尋。它把原始 HTML 存至 `/tmp/machi-jnto-cache/01.html` 至 `47.html`，並寫入 `directory.json`、`index.html` 及 `verification.json`，供景點資料流程共用。抓取成功後會自動重建 TypeScript 資料及本文件；已審閱的文字保存在 `data/prefecture-profiles.editorial.json`，不經自動翻譯或生成。

已有核對快取時，可執行 `python3 scripts/generate-prefecture-profiles.py` 離線重建；工具先檢查快取 SHA-256 與核對記錄相符。一般單元測試使用保存的核對結果。設定 `JNTO_LIVE=1` 可另外執行完整 HTTP 核對測試。

## 地方簡介與官方來源

### 01 北海道

北海道的夏季可看薰衣草花田與開闊原野，冬季則換成雪原和滑雪地形。函館的港城歷史街區與札幌的城市景觀各有不同。 [1]

### 02 青森縣

青森的蘋果園與山林隨季節變換色彩，弘前春天可看城郭周邊的櫻花。夏季的睡魔祭以大型燈籠花車呈現地方節慶文化。 [2]

### 03 岩手縣

岩手東側的三陸海岸可看岩石海岸地形，內陸則是奧羽山脈與溫泉山區。平泉保存佛教文化遺產，地方民俗也留下自然信仰的痕跡。 [3]

### 04 宮城縣

宮城可從仙台的城下町歷史看向松島灣的海景，再到內陸溫泉山區。秋季的鳴子峽以山谷紅葉呈現另一種地方景色。 [4]

### 05 秋田縣

秋田的角館保留武家屋敷街區，八幡平則適合看山地與秋色。冬季橫手的雪屋祭和夏季大曲的花火，呈現兩種不同的季節風景。 [5]

### 06 山形縣

山形西側有鶴岡與酒田的港城，內陸則以山地和溫泉聚落為主。冬季可看藏王被冰雪包覆的樹木，以及銀山溫泉的雪中街景。 [6]

### 07 福島縣

福島的果園與釀酒文化連結農村生活，會津地區則留下武家歷史。磐梯山區冬季有滑雪地形，秋季山路周邊換成紅葉景色。 [7]

### 08 茨城縣

茨城的海濱花園可看隨季節更替的花田，筑波山與奧久慈則有林間山路和溪谷。筑波科學城的太空與科學展示，讓地方探索不只限於自然風景。 [8]

### 09 栃木縣

栃木從關東平原延伸到山區，日光的寺社建築與中禪寺湖呈現不同景觀。鬼怒川一帶可看河谷與溫泉街，宇都宮則以餃子飲食文化見長。 [9]

### 10 群馬縣

群馬的山地與火山孕育多處溫泉，草津仍可看傳統湯揉表演。水上地區有河川與湖泊的戶外景觀，冬季則可探索滑雪山區。 [10]

### 11 埼玉縣

埼玉的川越保留倉庫街區，可看江戶時代留下的城鎮面貌。往秩父與狹山丘陵走，景色轉為山谷、季節花田和茶園。 [11]

### 12 千葉縣

千葉的房總海岸有綿延沙灘與衝浪風景，內陸則有鋸山等山地。九十九里海濱與東京灣側的都市設施，呈現不同的沿海生活。 [12]

### 13 東京都

東京可看新宿高樓與小巷並存的街景，也可在淺草找到寺院和傳統商店。澀谷與原宿的購物街區，則呈現當代都市生活。 [13]

### 14 神奈川縣

神奈川的橫濱保留國際港城背景，海灣高樓形成夜景。沿海的鎌倉可看寺院街區，往箱根則轉為山地、溫泉與富士山遠景。 [14]

### 15 新潟縣

新潟可看十日町一帶的梯田，以及日本海沿岸與佐渡島的鄉村景色。冬季越後湯澤換成滑雪地形，稻米與清酒則貫穿地方飲食。 [15]

### 16 富山縣

富山的立山山區在春季可看高聳雪牆，融雪後則呈現森林與溪谷。五箇山的合掌造聚落保留茅草屋頂，冬季雪景與山地生活相連。 [16]

### 17 石川縣

石川的金澤保留歷史街區，也延續金箔、漆器與陶瓷工藝。離開城市，可看能登半島海岸和加賀溫泉山區的景色。 [17]

### 18 福井縣

福井的海岸有東尋坊岩壁與若狹灣沙灘，內陸則保留禪寺和城郭歷史。越前陶器與恐龍展示，提供觀察工藝和地質的不同角度。 [18]

### 19 山梨縣

山梨可從富士五湖看山麓湖景，往內陸則是果園與葡萄園。秋季湖畔和溪谷轉成紅葉景色，冬季可看積雪的富士山。 [19]

### 20 長野縣

長野以日本阿爾卑斯山區和高原景色為特色，冬季可看滑雪地形，夏季則有山路與湖上活動。木曾谷的宿場聚落保留傳統街景，與山間溫泉村落相互呼應。 [20]

### 21 岐阜縣

岐阜的飛驒山區保留高山老街與白川鄉的合掌造聚落，冬季可看茅草屋頂覆雪。長良川仍有鵜飼捕魚文化，展現河川與城鎮生活的連結。 [21]

### 22 靜岡縣

靜岡的富士山麓與茶園形成山地景觀，伊豆半島則以沙灘和海濱溫泉見長。春季可看新綠茶田，冬季可看富士山積雪的輪廓。 [22]

### 23 愛知縣

愛知的汽車製造與陶瓷工藝呈現不同的地方產業，名古屋也保留德川時代的歷史。秋季小原的四季櫻與紅葉同時出現，是有別於春櫻的季節景色。 [23]

### 24 三重縣

三重的伊勢地區延續參拜文化，鳥羽與志摩則呈現沿海風景。往伊賀可看忍者歷史展示，熊野古道伊勢路則保留山間步行路線。 [24]

### 25 滋賀縣

滋賀的生活與琵琶湖相連，可看湖岸景色和夏季水上活動。近江的寺社、城郭與延續至今的祭典，留下商人和領主活動的歷史。 [25]

### 26 京都府

京都的町家與花街保留傳統街區面貌，寺社庭園在新綠和紅葉季節各有景色。府北的伊根舟屋與美山農村，則展現城市以外的沿海和山村生活。 [26]

### 27 大阪府

大阪的道頓堀與難波可看商店、餐飲和夜間街景，天神祭則呈現城市節慶文化。春季公園與河岸櫻花盛開，為密集都市加入季節色彩。 [27]

### 28 兵庫縣

兵庫可從神戶的港城夜景，轉到淡路島海岸和內陸山區。城崎與有馬保留溫泉街生活，丹波秋季則可看楓葉景色。 [28]

### 29 奈良縣

奈良的古寺與早期日本文化遺產集中在歷史城鎮，公園裡也可看自由活動的鹿。南部吉野山以春季櫻花和山間參拜路線呈現不同景色。 [29]

### 30 和歌山縣

和歌山的高野山與熊野古道保留山林中的參拜文化，沿海則有白沙海灘。秋冬的柑橘與山海溫泉，連結地方農產和聚落生活。 [30]

### 31 鳥取縣

鳥取的日本海岸有大面積沙丘與浦富岩岸，往內陸則轉為大山山地。秋季可看山谷紅葉，冬季大山變成雪地景觀。 [31]

### 32 島根縣

島根的城下町與石見神樂延續地方歷史和表演文化，山間也留下銀礦遺跡。外海的隱岐群島有清澈海水與山地，可看島嶼海岸景色。 [32]

### 33 岡山縣

岡山的倉敷保留運河與商業街區，兒島則以牛仔布產業見長。夏季的桃與葡萄果園，呈現另一種農村風景。 [33]

### 34 廣島縣

廣島的瀨戶內海島嶼與尾道、鞆之浦等港町，適合看海岸和城鎮景觀。內陸山谷秋季有紅葉，廣島市的和平紀念地則保存近代歷史。 [34]

### 35 山口縣

山口的萩保留城下町街景與地方陶藝，海岸則有沙灘和漁港生活。秋吉台一帶的石灰岩地形與地下洞穴，提供不同於海濱的自然景觀。 [35]

### 36 德島縣

德島夏季的阿波舞呈現地方民俗，沿海可看鳴門潮流形成的漩渦。往祖谷與大步危走，景色轉為河谷、森林和秋季紅葉。 [36]

### 37 香川縣

香川的高松面向瀨戶內海，直島等島嶼把當代藝術帶進海岸風景。小豆島以橄欖栽培見長，縣內的烏冬店則呈現日常飲食文化。 [37]

### 38 愛媛縣

愛媛的今治與島波海道可看跨島橋梁及瀨戶內海景色，松山則有溫泉城鎮文化。秋季柑橘上市，地方祭典把農產季節與街頭活動連在一起。 [38]

### 39 高知縣

高知面向太平洋，室戶海岸的岩石地形與衝浪海濱呈現海洋特色。四萬十川沿岸有河川與鄉村景色，城鎮裡則保留酒藏和傳統市集。 [39]

### 40 福岡縣

福岡的屋台呈現夜間飲食街景，糸島半島則有海灘和沿海風景。柳川保留水道遊船文化，冬季可看船上設置暖桌的季節做法。 [40]

### 41 佐賀縣

佐賀的有田、伊萬里與唐津延續陶瓷文化，唐津灣岸也有松林和海蝕洞穴。秋季熱氣球活動與唐津祭典，讓地方風景延伸到天空和街頭。 [41]

### 42 長崎縣

長崎的洋式住宅街區留下早期海外貿易的痕跡，地方節慶也帶有中外文化交流的特色。五島等離島有海灘與清澈海水，呈現港城以外的島嶼風景。 [42]

### 43 熊本縣

熊本的阿蘇火山地形包含廣闊破火山口，村落與農地分布其中。黑川等溫泉聚落保留山間街景，秋季可看紅葉與溫泉山區。 [43]

### 44 大分縣

大分的別府與由布院以溫泉聚落見長，可看熱泉景觀及不同的砂浴、泥浴文化。國東半島的山林寺社與內陸鄉村，呈現另一種地方面貌。 [44]

### 45 宮崎縣

宮崎的青島等海岸有衝浪風景，內陸高千穗則以峽谷與地方神話文化見長。秋冬可看山谷季節色彩，冬季神樂延續當地祭儀表演。 [45]

### 46 鹿兒島縣

鹿兒島的櫻島與霧島呈現火山地形，指宿則有利用地熱的砂浴文化。往屋久島與奄美群島走，可看古老森林和海島海岸。 [46]

### 47 沖繩縣

沖繩的島嶼有珊瑚礁、白沙海灘與紅樹林，琉球王國的歷史也留下城跡和文化。冬春季可看海上賞鯨，櫻花則比日本多數地區更早開放。 [47]

## 既有照片配對與授權

優先重用下列 10 張已保存且有出處的實景照片，只配給拍攝地所屬縣。長野縣另採 `src/nagano-photo.ts` 的松本城專用照片，其來源和 CC0 授權保存在該檔；其他沒有既有配對的縣由 `getPrefecturePhoto(code)` 提供另行核實的縣別照片。沒有照片時省略 photo。JNTO 僅用於地方簡介，未下載或重用其網頁圖片。

照片欄位保留原作題名、攝影者、來源及授權連結，也說明縮小與 WebP 轉檔。發布頁面應顯示 credit，並提供 creditUrl 與 licenseUrl；CC BY-SA 圖像衍生版本沿用原作的相同授權。既有公開照片署名頁為 `/photo-credits.html`。

### 01 北海道

`/photos/seasons/otaru.webp`。原作記錄小樽運河、2016-02-16，以及北海道雪景分類；小樽位於北海道。 [49]

Otaru Canal Night.jpg · Haha169 · CC BY-SA 4.0；已縮小及轉成 WebP，衍生圖沿用相同授權。授權連結：https://creativecommons.org/licenses/by-sa/4.0/。既有記錄：`docs/seasonal-gallery-sources.json#otaru`。

### 02 青森縣

`/photos/tohoku.webp`。既有原作記錄為弘前城，拍摄日期 2011-04-29；弘前位於青森縣。 [50]

Hirosaki castle.jpg · Angaurits · CC0 1.0；已縮小及轉成 WebP。授權連結：https://creativecommons.org/publicdomain/zero/1.0/。既有記錄：`docs/photo-credits.md#東北`。

### 04 宮城縣

`/photos/seasons/onsen-autumn.webp`。原作描述明列宮城県 秋の鳴子峡，拍攝日期 2015-10-24。 [51]

宮城県 秋の鳴子峡 · T-KIMURA · CC BY 4.0；已縮小及轉成 WebP。授權連結：https://creativecommons.org/licenses/by/4.0/。既有記錄：`docs/seasonal-gallery-sources.json#onsen-autumn`。

### 06 山形縣

`/photos/seasons/onsen.webp`。原作記錄山形縣尾花澤市銀山溫泉，拍攝日期 2022-01-22。 [52]

Evening twilight in Ginzan Onsen town January 2022 A.jpg · さかおり · CC BY-SA 4.0；已縮小及轉成 WebP，衍生圖沿用相同授權。授權連結：https://creativecommons.org/licenses/by-sa/4.0/。既有記錄：`docs/seasonal-gallery-sources.json#onsen`。

### 13 東京都

`/photos/kanto.webp`。原作記錄為東京都港區東京鐵塔，並非整個關東地區的代表縣照片。 [53]

Tokyo Tower, Minato City.jpg · David Kernan（Davekern）· CC BY 4.0；已縮小及轉成 WebP。授權連結：https://creativecommons.org/licenses/by/4.0/。既有記錄：`docs/photo-credits.md#關東`。

### 19 山梨縣

`/photos/chubu.webp`。原作記錄為從河口湖望向富士山，拍攝日期 2014-01-19；河口湖位於山梨縣，未配給靜岡縣。 [54]

Fuji Kawaguchi 357.JPG · Marion & Christoph Aistleitner（Mediocrity）· CC0 1.0；已縮小及轉成 WebP。授權連結：https://creativecommons.org/publicdomain/zero/1.0/。既有記錄：`docs/photo-credits.md#中部`。

### 26 京都府

`/photos/kansai.webp`。原作明列京都市東山街景，既有來源文件識別為二年坂；未配給其他關西縣。 [55]

Pedestrian road with pavements and paper umbrellas, Higashiyama-ku, Kyoto, Japan, early morning.jpg · Basile Morin · CC BY-SA 4.0；已縮小及轉成 WebP，衍生圖沿用相同授權。授權連結：https://creativecommons.org/licenses/by-sa/4.0/。既有記錄：`docs/photo-credits.md#關西`。

### 34 廣島縣

`/photos/chugoku.webp`。既有原作及 Flickr 記錄宮島嚴島神社，位於廣島縣。 [56]

Itsukushima Shrine Torii Gate · redlegsfan21 · CC BY-SA 2.0；已縮小及轉成 WebP，衍生圖沿用相同授權。授權連結：https://creativecommons.org/licenses/by-sa/2.0/。既有記錄：`docs/photo-credits.md#中國地方`。

### 36 德島縣

`/photos/shikoku.webp`。既有原作及 Flickr 記錄德島縣祖谷溪，拍攝日期 2009-08-16；未配給其他四國縣。 [57]

Iya Valley 01.jpg · na0905 · CC BY 2.0；已縮小及轉成 WebP。授權連結：https://creativecommons.org/licenses/by/2.0/。既有記錄：`docs/photo-credits.md#四國`。

### 43 熊本縣

`/photos/kyushu.webp`。原作描述為阿蘇草千里東側山丘望向中岳，拍攝日期 2014-02-23，位於熊本縣。 [58]

Mount Nakadake from East Hill of Kusasenrigahama.JPG · そらみみ · CC BY-SA 3.0；已縮小及轉成 WebP，衍生圖沿用相同授權。授權連結：https://creativecommons.org/licenses/by-sa/3.0/。既有記錄：`docs/photo-credits.md#九州`。

## References

[1]: https://www.japan.travel/tw/destinations/hokkaido/hokkaido/?language=tw "日本政府觀光局 JNTO 北海道官方縣頁"
[2]: https://www.japan.travel/tw/destinations/tohoku/aomori/?language=tw "日本政府觀光局 JNTO 青森縣官方縣頁"
[3]: https://www.japan.travel/tw/destinations/tohoku/iwate/?language=tw "日本政府觀光局 JNTO 岩手縣官方縣頁"
[4]: https://www.japan.travel/tw/destinations/tohoku/miyagi/?language=tw "日本政府觀光局 JNTO 宮城縣官方縣頁"
[5]: https://www.japan.travel/tw/destinations/tohoku/akita/?language=tw "日本政府觀光局 JNTO 秋田縣官方縣頁"
[6]: https://www.japan.travel/tw/destinations/tohoku/yamagata/?language=tw "日本政府觀光局 JNTO 山形縣官方縣頁"
[7]: https://www.japan.travel/tw/destinations/tohoku/fukushima/?language=tw "日本政府觀光局 JNTO 福島縣官方縣頁"
[8]: https://www.japan.travel/tw/destinations/kanto/ibaraki/?language=tw "日本政府觀光局 JNTO 茨城縣官方縣頁"
[9]: https://www.japan.travel/tw/destinations/kanto/tochigi/?language=tw "日本政府觀光局 JNTO 栃木縣官方縣頁"
[10]: https://www.japan.travel/tw/destinations/kanto/gunma/?language=tw "日本政府觀光局 JNTO 群馬縣官方縣頁"
[11]: https://www.japan.travel/tw/destinations/kanto/saitama/?language=tw "日本政府觀光局 JNTO 埼玉縣官方縣頁"
[12]: https://www.japan.travel/tw/destinations/kanto/chiba/?language=tw "日本政府觀光局 JNTO 千葉縣官方縣頁"
[13]: https://www.japan.travel/tw/destinations/kanto/tokyo/?language=tw "日本政府觀光局 JNTO 東京都官方縣頁"
[14]: https://www.japan.travel/tw/destinations/kanto/kanagawa/?language=tw "日本政府觀光局 JNTO 神奈川縣官方縣頁"
[15]: https://www.japan.travel/tw/destinations/hokuriku-shinetsu/niigata/?language=tw "日本政府觀光局 JNTO 新潟縣官方縣頁"
[16]: https://www.japan.travel/tw/destinations/hokuriku-shinetsu/toyama/?language=tw "日本政府觀光局 JNTO 富山縣官方縣頁"
[17]: https://www.japan.travel/tw/destinations/hokuriku-shinetsu/ishikawa/?language=tw "日本政府觀光局 JNTO 石川縣官方縣頁"
[18]: https://www.japan.travel/tw/destinations/hokuriku-shinetsu/fukui/?language=tw "日本政府觀光局 JNTO 福井縣官方縣頁"
[19]: https://www.japan.travel/tw/destinations/tokai/yamanashi/?language=tw "日本政府觀光局 JNTO 山梨縣官方縣頁"
[20]: https://www.japan.travel/tw/destinations/hokuriku-shinetsu/nagano/?language=tw "日本政府觀光局 JNTO 長野縣官方縣頁"
[21]: https://www.japan.travel/tw/destinations/tokai/gifu/?language=tw "日本政府觀光局 JNTO 岐阜縣官方縣頁"
[22]: https://www.japan.travel/tw/destinations/tokai/shizuoka/?language=tw "日本政府觀光局 JNTO 靜岡縣官方縣頁"
[23]: https://www.japan.travel/tw/destinations/tokai/aichi/?language=tw "日本政府觀光局 JNTO 愛知縣官方縣頁"
[24]: https://www.japan.travel/tw/destinations/tokai/mie/?language=tw "日本政府觀光局 JNTO 三重縣官方縣頁"
[25]: https://www.japan.travel/tw/destinations/kansai/shiga/?language=tw "日本政府觀光局 JNTO 滋賀縣官方縣頁"
[26]: https://www.japan.travel/tw/destinations/kansai/kyoto/?language=tw "日本政府觀光局 JNTO 京都府官方縣頁"
[27]: https://www.japan.travel/tw/destinations/kansai/osaka/?language=tw "日本政府觀光局 JNTO 大阪府官方縣頁"
[28]: https://www.japan.travel/tw/destinations/kansai/hyogo/?language=tw "日本政府觀光局 JNTO 兵庫縣官方縣頁"
[29]: https://www.japan.travel/tw/destinations/kansai/nara/?language=tw "日本政府觀光局 JNTO 奈良縣官方縣頁"
[30]: https://www.japan.travel/tw/destinations/kansai/wakayama/?language=tw "日本政府觀光局 JNTO 和歌山縣官方縣頁"
[31]: https://www.japan.travel/tw/destinations/chugoku/tottori/?language=tw "日本政府觀光局 JNTO 鳥取縣官方縣頁"
[32]: https://www.japan.travel/tw/destinations/chugoku/shimane/?language=tw "日本政府觀光局 JNTO 島根縣官方縣頁"
[33]: https://www.japan.travel/tw/destinations/chugoku/okayama/?language=tw "日本政府觀光局 JNTO 岡山縣官方縣頁"
[34]: https://www.japan.travel/tw/destinations/chugoku/hiroshima/?language=tw "日本政府觀光局 JNTO 廣島縣官方縣頁"
[35]: https://www.japan.travel/tw/destinations/chugoku/yamaguchi/?language=tw "日本政府觀光局 JNTO 山口縣官方縣頁"
[36]: https://www.japan.travel/tw/destinations/shikoku/tokushima/?language=tw "日本政府觀光局 JNTO 德島縣官方縣頁"
[37]: https://www.japan.travel/tw/destinations/shikoku/kagawa/?language=tw "日本政府觀光局 JNTO 香川縣官方縣頁"
[38]: https://www.japan.travel/tw/destinations/shikoku/ehime/?language=tw "日本政府觀光局 JNTO 愛媛縣官方縣頁"
[39]: https://www.japan.travel/tw/destinations/shikoku/kochi/?language=tw "日本政府觀光局 JNTO 高知縣官方縣頁"
[40]: https://www.japan.travel/tw/destinations/kyushu/fukuoka/?language=tw "日本政府觀光局 JNTO 福岡縣官方縣頁"
[41]: https://www.japan.travel/tw/destinations/kyushu/saga/?language=tw "日本政府觀光局 JNTO 佐賀縣官方縣頁"
[42]: https://www.japan.travel/tw/destinations/kyushu/nagasaki/?language=tw "日本政府觀光局 JNTO 長崎縣官方縣頁"
[43]: https://www.japan.travel/tw/destinations/kyushu/kumamoto/?language=tw "日本政府觀光局 JNTO 熊本縣官方縣頁"
[44]: https://www.japan.travel/tw/destinations/kyushu/oita/?language=tw "日本政府觀光局 JNTO 大分縣官方縣頁"
[45]: https://www.japan.travel/tw/destinations/kyushu/miyazaki/?language=tw "日本政府觀光局 JNTO 宮崎縣官方縣頁"
[46]: https://www.japan.travel/tw/destinations/kyushu/kagoshima/?language=tw "日本政府觀光局 JNTO 鹿兒島縣官方縣頁"
[47]: https://www.japan.travel/tw/destinations/okinawa/okinawa/?language=tw "日本政府觀光局 JNTO 沖繩縣官方縣頁"
[48]: https://www.japan.travel/en/destinations/ "JNTO 官方都道府縣目錄"
[49]: https://commons.wikimedia.org/wiki/File:Otaru_Canal_Night.jpg "北海道小樽運河的冬季夜景，沿岸積雪與倉庫建築原作及授權"
[50]: https://commons.wikimedia.org/wiki/File:Hirosaki_castle.jpg "青森縣弘前城與春季盛開的櫻花原作及授權"
[51]: https://commons.wikimedia.org/wiki/File:Miyagi_Naruko-kyo_in_autumn_xl.jpg "宮城縣鳴子峽的秋季紅葉與峽谷拱橋原作及授權"
[52]: https://commons.wikimedia.org/wiki/File:Evening_twilight_in_Ginzan_Onsen_town_January_2022_A.jpg "山形縣銀山溫泉的冬季雪夜與木造旅館街景原作及授權"
[53]: https://commons.wikimedia.org/wiki/File:Tokyo_Tower,_Minato_City.jpg "東京都港區夜景，東京鐵塔與周邊城市燈光原作及授權"
[54]: https://commons.wikimedia.org/wiki/File:Fuji_Kawaguchi_357.JPG "山梨縣河口湖冬季湖景與積雪的富士山原作及授權"
[55]: https://commons.wikimedia.org/wiki/File:Pedestrian_road_with_pavements_and_paper_umbrellas,_Higashiyama-ku,_Kyoto,_Japan,_early_morning.jpg "京都府京都市東山二年坂的清晨街景與紙傘原作及授權"
[56]: https://commons.wikimedia.org/wiki/File:Itsukushima_Shrine_Torii_Gate_%2813890465459%29.jpg "廣島縣宮島嚴島神社立於海中的大鳥居原作及授權"
[57]: https://commons.wikimedia.org/wiki/File:Iya_Valley_01.jpg "德島縣祖谷溪的夏季河谷與綠色山林原作及授權"
[58]: https://commons.wikimedia.org/wiki/File:Mount_Nakadake_from_East_Hill_of_Kusasenrigahama.JPG "熊本縣阿蘇草千里東側山丘所見的中岳火山原作及授權"
