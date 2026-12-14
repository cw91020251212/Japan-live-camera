# LIVE CAM 第十八批審查成果

本報告以 GitHub `main` 的 `6925a0a7e6534254a769e35d1dd9e1dea4254399` 為核對基線。八筆候選均逐筆審查；結論是 **2 筆只在橋梁／設施層級相符，6 筆證據不足**。本批沒有修改鏡頭資料、程式或網站部署。

> **去重限制：** 最早兩組交接資料只保留總數：16 筆指定項目及 17 筆 STV/HBC 項目，沒有逐筆 ID。舊交接文件及 PR #1–#8 的說明、留言、審查與差異也未能補回這 33 個 ID。以下 8 個候選 ID 沒有出現在目前可取得的交接文字或 PR 差異中；但因上述兩組缺少 ID，**不能宣稱已完成對 33 筆的完整去重**。

## 八筆候選判定

| 候選 ID | 審查判定與依據 |
| --- | --- |
| [`curated:youtube:i99I20Z0xGI`｜石鏡港](https://www.youtube.com/watch?v=i99I20Z0xGI) | **證據不足。** 靜態縮圖符合港口景象；[鳥羽市](https://www.city.toba.mie.jp/soshiki/suisan/gyomu/nogyo_ringyo_suisan/suisan/toba_gyoko/1936.html)及[三重縣資料](https://www.pref.mie.lg.jp/SUIKIBAN/HP/21090021436.htm)確認港口，但沒有確認相機安裝點或地圖 pin 的代表意義。 |
| [`curated:youtube:sofT3B4sn2E`｜濱名湖／舞阪漁港／濱名大橋](https://www.youtube.com/watch?v=sofT3B4sn2E) | **證據不足。** 發布者稱鏡頭設在魚料理店屋頂；[魚あら](https://www.uoara.com/)及[せなん直播鏡頭目錄](http://senaln.org/?page_id=105)可確認相關地點／鏡頭資訊，但未確認安裝座標或 pin 所代表的位置。 |
| [`curated:youtube:z6tIfP0qS94`｜關門橋](https://www.youtube.com/watch?v=z6tIfP0qS94) | **橋梁／區域層級相符。** 靜態縮圖呈現海峽與橋梁，[NEXCO 西日本資料](https://corp.w-nexco.co.jp/corporate/release/kyushu/h25/0722/)支持橋梁及區域識別；可視為橋梁代表點，但未確認相機精確位置。 |
| [`curated:youtube:yCIx_2o7mjs`｜JR 尾久站／尾久車輛中心](https://www.youtube.com/watch?v=yCIx_2o7mjs) | **證據不足。** 發布者表示固定拍攝車輛基地；[JR 東日本尾久站資料](https://www.jreast.co.jp/estation/stations/367.html)能確認車站，但沒有公開相機安裝座標或 pin 意義。 |
| [`curated:youtube:log3DCKyMwI`｜山形機場](https://www.youtube.com/watch?v=log3DCKyMwI) | **證據不足。** [山形機場](https://www.yamagata-airport.co.jp/)及[山形縣資料](https://www.pref.yamagata.jp/183003/yamagataairport/oishiiyamagata.html)確認機場相機與場址；現有 pin 雖在機場附近，仍不能證明它是安裝點或畫面觀景位置。 |
| [`curated:youtube:_EvfZr0EmjU`｜鳥取砂丘](https://www.youtube.com/watch?v=_EvfZr0EmjU) | **證據不足。** 影片說明描述由「馬の背」朝西側砂丘觀看；[鳥取砂丘觀光資料](https://tottorisakyunavi.sakura.ne.jp/)及[鳥取縣砂丘事務所](https://www.pref.tottori.lg.jp/sakyujimusho/)可核對景點，但沒有相機安裝座標或 pin 意義。 |
| [`curated:youtube:hvpzxZB1US8`｜筑波山](https://www.youtube.com/watch?v=hvpzxZB1US8) | **證據不足。** 靜態縮圖符合山景；[筑波山直播地圖](https://tsukuba.fureai.jp/)與[筑波大學觀測設施資料](https://www.ccs.tsukuba.ac.jp/research_project/mt_tkb/overview/)不能證明相機設於該觀測設施。約 287 公尺的距離不足以單獨確定安裝位置。 |
| [`curated:youtube:pmdZ-D1XOJA`｜軍艦島](https://www.youtube.com/watch?v=pmdZ-D1XOJA) | **設施／場址層級相符。** [長崎有線電視媒體](https://www.cncm.ne.jp/publics/index/242/detail=1/b_id=966/r_id=1857/)確認相機設於長崎恐龍博物館，pin 對應該博物館 POI；它代表場館位置，不是相機精確 GPS。可描述為博物館場址層級相符，不能延伸成軍艦島或設備精確位置。 |

八個 YouTube 頁面及其**靜態縮圖**均已檢視；沒有播放連續直播影像。縮圖不作為直播畫面證據。

## 已部署的 30 筆既有定位更正

以下座標更正來自五個既有提交；逐筆比較提交前後的公開鏡頭目錄後，共計 30 個目錄 ID。這些 ID 與新座標在目前 `main` 的 `public/catalog.json` 中仍一致。各提交連結可查閱來源及更正理由；本報告以目錄中的完整 ID 記錄。

<details>
<summary><a href="https://github.com/cw91020251212/Japan-live-camera/commit/c7193dc9bde1fc54a47bae6afed656303eff5412">c7193dc</a>：7 筆</summary>

- `33.238128,131.612605:JAL-天気情報（大分空港）` → **33.479444, 131.737222**
- `33.590787,130.414372:JAL-天気情報（福岡空港）` → **33.597935, 130.447682**
- `34.996608,139.870085:“渚の駅”たてやまからのライブ映像` → **34.98979, 139.854788**
- `35.008765,136.469361:ライブカメラ | 御在所ロープウエイ` → **35.0197182, 136.4244564**
- `36.67865,138.999055:ノルン水上スキー場ライブカメラ` → **36.7433184, 138.9421857**
- `42.984856,144.38167:JAL-天気情報（たんちょう釧路空港）` → **43.040833, 144.193056**
- `43.771404,142.365314:STV札幌テレビ(旭川)` → **43.7771, 142.354111**

</details>

<details>
<summary><a href="https://github.com/cw91020251212/Japan-live-camera/commit/07ad45cb34e705cc91790aefa2ae2ec39e790cb2">07ad45c</a>：13 筆</summary>

- `33.839157,132.765556:堀江マリンハウス　左海面2Kライブカメラ Live Camera - YouTube` → **33.90337, 132.74099**
- `34.976906,138.383023:【LIVE】静岡市さった峠　交通の要衝 - YouTube` → **35.07029, 138.54126**
- `34.976906,138.383023:【LIVE】静岡市さった峠　広重の富士山 / Mt. Fuji (World Heritage Site): Live Streaming in Shizuoka City - YouTube` → **35.07029, 138.54126**
- `35.689568,139.691717:【LIVE】東京・板橋仲宿交差点下り TOKYO LIVE CAMERA` → **35.753626, 139.708527**
- `36.06412,136.219452:国道８号線 大和田方面 ライブカメラ - YouTube` → **36.088821, 136.249237**
- `36.06412,136.219452:新九頭竜橋 ライブカメラ - YouTube` → **36.10922, 136.24478**
- `36.065244,136.221791:三国・サンセットビーチ ライブカメラ - YouTube` → **36.2209117, 136.1358355**
- `36.065244,136.221791:北陸自動車道南条ＳＡ付近 ライブカメラ - YouTube` → **35.825695, 136.202107**
- `36.065244,136.221791:河野・北前船主の館右近家 ライブカメラ - YouTube` → **35.8261347, 136.0682191**
- `37.230874,136.912479:【LIVE】能登鹿島駅周辺（能登さくら駅）石川県穴水町 - YouTube` → **37.18008, 136.898398**
- `43.076242,141.363662:札幌丘珠空港` → **43.1175, 141.3813889**
- `curated:youtube:HRPuSpah5Sw` → **34.490033, 136.844942**
- `curated:youtube:YonXVFE9C3g` → **34.481503908, 136.845761244**

</details>

<details>
<summary><a href="https://github.com/cw91020251212/Japan-live-camera/commit/58e7d686382d368d3b2d6c61fc1fba4f75c8c47f">58e7d68</a>：7 筆</summary>

- `35.021279,135.755635:🔴【生中継】京都タワー Kyoto Japan Live Camera 🌙京都ライブカメラ 🏢🗼🕯🎑　森信三郎商舗より生中継 🌕 即時影像 LiveCam　天気 京都観光 天体 - YouTube` → **34.990208, 135.760712**
- `35.663935,138.568379:富士山ライブカメラ/河口湖駅前 Live camera of Mt,Fuji - YouTube` → **35.4988736, 138.768518**
- `42.783915,141.695934:HBC情報カメラ・いまの新千歳空港` → **42.790486, 141.69934**
- `42.795439,140.934532:HBC情報カメラ・いまの日勝峠9合目` → **42.970038, 142.755004**
- `43.061972,141.354374:【LIVE】札幌藻岩山 山頂展望台ライブカメラ／Live camera of SAPPORO Mt.MOIWA summit observation deck - YouTube` → **43.0222338, 141.3222712**
- `43.847128,142.770459:HBC情報カメラ・いまの石北峠` → **43.65472, 143.16417**
- `curated:youtube:6yBclgTId0w` → **34.7751871, 138.0139371**

</details>

<details>
<summary><a href="https://github.com/cw91020251212/Japan-live-camera/commit/d3b5be708850678d5ad219fa086b48ed900fe4bc">d3b5be7</a>：1 筆</summary>

- `36.302669,136.314685:国土交通省　片山津海岸塩浜地区` → **36.3588889, 136.3341667**

</details>

<details>
<summary><a href="https://github.com/cw91020251212/Japan-live-camera/commit/ac27855b2a0a247b4c60131596a29f5ee088b951">ac27855</a>：2 筆</summary>

- `34.686394,135.519994:元祖 大阪空港ライブカメラ - YouTube` → **34.784444, 135.439167**
- `37.025265,138.253485:Madarao mountain resort ライブカメラ` → **36.8525311, 138.2895684**

</details>

## 目前部署核對

- `main` 與正式 Atlas Pages 均以 [`6925a0a7e6534254a769e35d1dd9e1dea4254399`](https://github.com/cw91020251212/Japan-live-camera/commit/6925a0a7e6534254a769e35d1dd9e1dea4254399) 為基線；最近一次 Pages 執行 [49337951943](https://github.com/cw91020251212/Japan-live-camera/actions/runs/49337951943) 成功。
- GitHub raw `atlas/public/catalog.json` 與正式頁面 [Atlas catalog](https://cw91020251212.github.io/Japan-live-camera/atlas/catalog.json) 的 SHA-256 相同（`2b7656b5471d192207a2ae3f33d7f93f38390fa3a0c1f4057019cd50b8910ac3`）；兩者均有 666 支鏡頭及 5 個門項。
- 相較舊本機基線 `04ccff2`，新增的 77 筆定位覆寫已逐筆按 `pageUrl` 核對；根目錄與 Atlas 兩份公開目錄都是 **77/77 座標相符**。
- 本報告只記錄審查與既有部署狀態；八筆新候選均未因此新增或改動座標。
