# 2026-12-21 知名直播鏡頭核實紀錄

來源列表頁：https://its-i.com/camera/%E8%A6%B3%E5%85%89%E5%9C%B0

候選詳情頁及頁面內嵌 YouTube：

| 地點 | Share-Ju 頁面 | YouTube video ID | 座標來源 | 狀態 |
|---|---|---|---|---|
| 東京塔 | https://its-i.com/camera/camera210 | `nu6NE55_X7A` | OSM Nominatim 東京タワー：35.6584491, 139.7455360 | Embed HTTP 200；現有 catalog 0 筆 |
| 兼六園 | https://its-i.com/camera/camera347 | `ZpzNv_hNxPE` | OSM Nominatim Kenrokuen Garden：36.5643513, 136.6620537 | Embed HTTP 200；現有 catalog 0 筆 |
| 高尾山口站 | https://its-i.com/camera/camera212 | `cukpuzpYfEE` | OSM Nominatim Takaosanguchi：35.6325002, 139.2699078 | Embed HTTP 200；現有 catalog 0 筆 |
| 雲場池 | https://its-i.com/camera/camera391 | `0Hjtz4Kw62s` | 來源頁面地點為長野縣輕井澤町；待以官方／地理來源補足精確景點座標 | Embed HTTP 200；現有 catalog 0 筆 |
| 猿島 | https://its-i.com/camera/camera257 | `9B0cqPu27Cc` | 來源頁面地點為神奈川縣橫須賀市；待以官方／地理來源補足精確島嶼座標 | Embed HTTP 200；現有 catalog 0 筆 |
| 松本城與北阿爾卑斯 | https://its-i.com/camera/camera403 | `SOt3wKdf7KM` | OSM 松本城代表座標：36.23864, 137.96887 | Embed HTTP 200；現有 catalog 0 筆 |
| 那霸國際通 | https://its-i.com/camera/camera28 | `Nrz-uQdijNo` | OSM／現有國際通附近資料：26.218591, 127.695213 | Embed HTTP 200；現有 catalog 0 筆 |

備註：YouTube `watch` GET 可能受 bot protection 影響；本次以 Embed HTTP 200、來源頁面內嵌 ID 及 catalog ID 去重作為可用性核實。


## 本輪追加核驗（2026-12-21；基線 `main` 91b5a42）

完整生成目錄原有1141條鏡頭。先前核驗的祇園花見小路、渡月橋北詰、函館山、松山城、大阪城、日光神橋、御台場彩虹橋七條均已在目錄，故本輪不重複新增。確認新增以下三條：

| 地點 | 公開播放器 | 位置及穩定性 | 專案處理 |
|---|---|---|---|
| 宮島嚴島神社入口 | 宮島觀光協會官方YouTube `Pk8Q-69MWSU`；協會原頁標題「嚴島神社前」。監測頁稱2023-05-22起播、近30日30/30。 | ITLibra點位34.296,132.320；OSM反查為神社前的揚水橋一帶。既有HOME廣島新聞宮島流的目錄點在34.272605,132.309988，兩點相距約2.76公里，故分別標記，不屬同一落點。 | 以YouTube影片嵌入，地名標作「嚴島神社前（公開地圖代表點）」。來源：[宮島觀光協會](https://www.miyajima.or.jp/live/itukushima.html)、[官方影片](https://www.youtube.com/watch?v=Pk8Q-69MWSU)、[監測詳情](https://livecam.itlibra.com/camera/hiroshima-sightseeing-rd39kw)、[OSM點位](https://nominatim.openstreetmap.org/reverse?lat=34.296&lon=132.320&format=jsonv2)。 |
| 角館武家屋敷通 | 仙北市官方頁使用官方YouTube頻道直播播放器；已由原頁HTML確認channel ID `UCUzqB5WDHeRPblNo1bV3LFA`。監測頁稱2026-08-24起播、當前直播、近30日30/30。 | 監測點39.598,140.564；OSM反查為角館町。官方頁標示設置地在仙北市角館，故採武家屋敷通街區代表點，不宣稱為精確裝機點。 | 使用官方原頁並直接嵌入該頁本身使用的YouTube live-stream播放器。來源：[仙北市官方頁](https://bukeyashiki.pixif.jp/)、[監測詳情](https://livecam.itlibra.com/camera/akita-sightseeing-e2brce)、[OSM點位](https://nominatim.openstreetmap.org/reverse?lat=39.598&lon=140.564&format=jsonv2)。 |
| 姬路城 | 姬路城官方播放器頁，載入後標示「Stream Type LIVE」。監測頁近30日頁面可用29/30日。 | 監測點34.839,134.694，位於姬路城地標範圍；以姬路城官方地圖點顯示。 | 官方不允許第三方嵌入，採外連型 `link`，打開姬路城官方播放器，不自行繞過限制。來源：[姬路城官方播放器](https://www.himejicastle.jp/player/)、[監測詳情](https://livecam.itlibra.com/camera/castle-himeji)。 |

白川鄉荻町城跡展望台鏡頭未加入。白川村官方確認該源為每分鐘更新的靜態圖，19:00至翌日05:00停止更新；官方另提示積雪等狀況可能令直播暫停多日。因此不將其標成連續影片直播。來源：[白川村官方頁](https://www.vill.shirakawa.lg.jp/livecam/)、[監測詳情](https://livecam.itlibra.com/camera/gifu-sightseeing-114jzo)。

本輪唯一新增數為3；其餘七條已收錄候選只核實、不重複新增。大山觀光局頁標示測試配信而排除；弘前城及太宰府來源含多個機位，無法用單一標記對應，亦排除；大內宿官方頁仍顯示暫停維護，排除。
