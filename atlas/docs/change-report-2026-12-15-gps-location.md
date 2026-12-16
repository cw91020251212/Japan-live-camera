# GPS「定位我目前位置」變更報告

日期：2026-12-15
專案：Japan-live-camera

## 完成內容

六張地圖均加入地圖內的「定位我目前位置」小按鈕：名城、世界遺產、LIVE CAM、百名山、歷史疆界及都道府縣位置圖。按鈕使用瀏覽器 Geolocation API，成功取得位置後會將地圖中心移到目前 GPS 座標，並顯示藍色目前位置 marker；Leaflet 地圖另外顯示約略誤差圓點提示。

Leaflet 五個地圖頁共用 `bindLeafletUserLocation`。歷史疆界與都道府縣 SVG atlas 共用同一套 WGS84→atlas 投影轉換，再交給既有 `bindAtlasViewport`，沒有把經緯度直接錯當 SVG x/y，因此拖動、縮放及定位後仍使用同一個 viewport transform。

定位流程包含載入中 disabled 狀態、瀏覽器不支援、權限拒絕、暫時無法取得位置及 timeout 的友善訊息；頁面重建或移除時會清理 click listener、marker、tooltip 及狀態 timer。按鈕具有 `aria-label="定位我目前位置"`，手機尺寸為地圖內 34px 控制項，不放到地圖上方。

## 變更檔案

- `src/user-location.ts`：共用 Geolocation、Leaflet marker、SVG projection helper。
- `src/user-location.css`：GPS 控制項、載入動畫及位置 marker 樣式。
- `src/castle-map.ts`、`src/heritage-map.ts`、`src/map-page.ts`、`src/mountain-map.ts`：Leaflet 地圖按鈕及清理流程。
- `src/history-map.ts`、`src/prefecture-atlas.ts`：SVG atlas 按鈕、精確投影位置 marker 及 viewport 定位。
- `tests/user-location.test.ts`：投影、成功定位、權限拒絕及 button 狀態測試。

## 驗證

- GPS helper：3 tests passed。
- GPS 受影響回歸組：140 tests passed（map overlay、LIVE CAM、名城、百名山、歷史、都道府縣）。
- 原本指定的 65 個地圖回歸測試：65 tests passed。
- `npm run build`：passed；Vite 只保留既有的大 chunk warning，沒有 build error。
- `git diff --check`：passed。
- jsdom 測試中仍會顯示既有 `window.scrollTo` not implemented stderr，但不影響測試結果。

## 使用限制

瀏覽器只有在 HTTPS 或其他 secure context 通常才會提供定位權限；GitHub Pages 符合 HTTPS 條件。使用者第一次按掣時需要在瀏覽器允許定位。GPS 位置只在當次頁面執行期間使用，不會寫入網站資料或上傳伺服器。

## 2026-12-16 定位重繪及圖示修正

實測發現部分 Leaflet 地圖在 responsive layout 中雖然收到 GPS callback，地圖容器仍可能保留舊尺寸，導致新中心沒有即時重繪。`bindLeafletUserLocation` 現在會在定位前停止殘留動畫、先 `invalidateSize({pan:false})`，定位 marker 加入後置頂，並在下一個 animation frame 再刷新尺寸，確保名城、世界遺產、LIVE CAM、百名山的 Leaflet 地圖都會移到目前位置。

六張地圖的定位按鈕改用標準「目前位置／座標準心」圖示：外圈定位環、中央定位點及四方座標線，不再使用容易被誤認為太陽的八向放射圖案。底圖切換仍使用地圖圖層圖示，山峰選單仍使用山峰圖示，全螢幕仍使用展開圖示，三者用途保持分開。

## 2026-12-16 海外定位底圖及名城圖示修正

都道府縣色塊底圖只包含日本範圍；如果裝置 GPS 位於日本境外，繼續使用該底圖會令地圖移到沒有任何圖像的位置。Leaflet 定位流程現在會辨識座標是否在日本範圍內；日本境外定位時，名城、世界遺產、LIVE CAM 及百名山會先自動切換至可顯示全球位置的道路底圖，再移動到 GPS 中心。日本境內定位則保留使用者原本選擇的底圖。

名城地圖左上方的選擇按鈕原本誤用了山峰圖示，已改為城堡輪廓圖示；百名山仍使用山峰圖示，兩者用途明確分開。

## 2026-12-16 最終驗證

- 受影響的 8 個測試檔：144 tests passed。
- `npm run build`：passed，包含 `tsc --noEmit` 及 Vite production build；只保留既有的大 chunk warning，沒有 build error。
- `git diff --check`：passed。
- 修正 `map-overlay-layout.test.ts` 的 markup contract，使測試驗證新的城堡 SVG `viewBox="0 0 24 24"`，不再鎖定舊山峰圖示。
- 沒有跳過必要驗證；部署後仍需核對 GitHub Pages workflow 及公開六個地圖 route。

## 2026-12-16 日本天守圖示再修正

上一版城堡輪廓過於抽象，容易被看成普通建築或山形符號。名城選擇按鈕現改為更接近日本天守的 24×24 SVG：加入多層向外伸出的屋簷、中央逐層收窄的天守、最上方屋頂及小窗格；百名山的山峰圖示沒有改動。

## 2026-12-16 依參考圖重新繪製日本天守圖示

之前版本雖然有多層屋簷，但視覺上仍不夠接近參考圖。今次按使用者提供的日本天守外形重新安排 SVG：上方小天守、三層向外伸展的深色屋簷、逐層加闊的淺色塔身、中央窗格及底部石垣感基座，並保留 24×24 尺寸以適合手機地圖內的 44px 選擇按鈕。

## 2026-12-16 黑色日本城堡剪影再修正

依照最新參考圖，名城選擇按鈕改為單色黑色日本城堡剪影：加入兩側反角屋脊、三層逐級外伸的屋簷、白色窗格、中央三角裝飾及闊底座。移除上一版的金色填色及複雜彩色細節，讓圖示更接近使用者指定的參考形狀。

## 2026-12-16 參考圖比例逐層重建

今次不再用概略城堡符號，而是按最新 300×300 黑色剪影逐層重建 24×24 SVG：先畫雙側反角屋脊，再依序放置上層、中層及下層屋簷與塔身，最後加入原圖位置相近的白色窗格、中央三角裝飾及向下加闊的底座。

## 2026-12-16 上細下大比例修正

按最新要求重新調整黑色城堡剪影比例：最上層屋簷及塔身收窄，中層逐步加闊，下層再加闊，底部基座最大並向下展開；窗格亦按各層新寬度重新對齊。

## 2026-12-16 最底層加大

保持上層比例不變，將最底層屋簷由左右 3.5–20.5 擴至 2.4–21.6，底層塔身及最下方基座同步加闊，令城堡由上細下大更加明顯。

## 2026-12-16 最底層第二次加大

按要求再將最底層屋簷擴至接近整個 24×24 圖示寬度，底層塔身及基座再次向左右伸出；上層、小天守及窗格結構保持不變。


## 2026-12-16 彈出目錄按背景收起

六張地圖現在共用 `src/map-overlay-dismissal.ts`：當使用者在已開啟的原生 `<details>` 目錄／工具欄以外按下地圖背景、其他地圖區域或另一個控制項時，已開啟的目錄會立即收起並還原；點選單內容或該選單的 `summary` 不會被誤關。這涵蓋世界遺產篩選、百名山設定與來源、歷史資料來源、都道府縣地區目錄、LIVE CAM 工具／資料說明，以及名城頁的原生控制區；名城、都道府縣及百名山的自訂 picker 仍保留各自的 outside、Escape、focus restore 與選擇行為。原生 `<select>`、Leaflet marker popup、詳細資料 modal 及全螢幕流程沒有被攔截。

新增 `tests/map-overlay-dismissal.test.ts`，驗證點地圖背景會關閉目錄，以及點另一個目錄時只保留目前選取的目錄。

## 2026-12-16 彈出目錄修正驗證

- 新增 dismissal 測試：2 tests passed。
- 既有 overlay layout、名城互動回歸：23 tests passed。
- `npm run build`：passed，包含 `tsc --noEmit` 及 Vite production build；只保留既有的大 chunk warning，沒有 build error。
- `git diff --check`：passed。
- 完整回歸共 1,861 tests passed、14 tests failed、1 skipped；失敗為既有資料／資產／CSS contract 及與已確認「LIVE CAM 工具預設關閉」相反的舊測試，不是本次 dismissal 專項測試失敗。


## 2026-12-16 名城自訂選單背景收起修正

上一版共用 `<details>` dismiss 已正確處理原生目錄，但名城選單是自訂 `.castle-picker-panel`，其 outside listener 錯誤使用整個名城頁 `host` 作為邊界，導致地圖背景也被判定為選單內。現已改用 `.castle-picker-slot` 作為唯一選單邊界；按地圖、定位按鈕、全螢幕按鈕或其他名城頁區域時，城堡選單會立即隱藏並將 `aria-expanded` 還原為 `false`。

新增名城背景點擊回歸測試；名城互動及共用 dismissal 測試合計 20 tests passed，`npm run build` 及 `git diff --check` 均通過。


## 2026-12-16 主選單及更多探索功能圖標

按要求為主選單及首頁「更多探索功能」加入一致風格的共用 SVG 線條圖標，沒有改變任何路由、文字、active、`aria-current` 或點擊行為。新增的語意圖標包括世界遺產 globe、歷史疆界 layers、百名山 mountain、日本名城 castle、吉祥物 grid、旅日一句通 book、行前資料 checklist 及日本公眾假期 calendar；名城動態插入的選單項目亦使用同一個 castle helper。所有 SVG 均標記 `aria-hidden="true"`，文字仍由原本可讀的 `<span>` 提供。

首頁五張探索卡片加入同一組圖標並固定 22px 圖標欄寬；主選單在手機版不再隱藏目的地圖標，圖標與文字使用固定間距及可換行的全寬 menu row，避免 320px–393px 手機版遮住或擠壓文字。分享首頁、行前資料及公眾假期也保留／加入相同的對齊規則。

驗證：`npm run build` 通過，包含 `tsc --noEmit` 及 Vite production build；只保留既有的大 chunk warning。受影響的 `tests/home-edition.test.ts`、`tests/site-edition.test.ts` 共 15 tests passed；新增 icon contract 驗證五張探索卡片各有 aria-hidden SVG、文字及路由不變，主要導覽各目的地均有 aria-hidden SVG 且可讀文字保留。`git diff --check` 通過。

完整 `npm test` 目前為 1,863 passed、14 failed、1 skipped；失敗集中於本分支原有的資產缺漏、攝影機地理資料、既有地圖 CSS／行為 contract 及 header 既有 button-count contract，與本次 icon 測試及 production build 無關；本次新增／受影響的測試均通過。

## 2026-12-16 搜尋、地圖及篩選入口圖示

按要求完成三項增量圖示改善：首頁搜尋框左側顯示放大鏡；首頁「從地圖選」入口加入地圖圖示；世界遺產「篩選與顯示」及百名山「搜尋、篩選與排序」入口加入篩選器圖示。所有新圖示均沿用共用 `icon()` SVG helper、標記 `aria-hidden="true"`，原有文字、路由、active／aria 行為不變。

修正手機窄版 responsive 規則中把 `.spot-search > svg` 隱藏的覆蓋問題，並為三個入口補上固定圖示寬度、間距及 flex 對齊，避免 320px–393px 版面擠壓文字或控制箭頭走位。百名山與世界遺產的原生 `<details>` 摘要仍保留原有向下／向上 disclosure arrow。

驗證：受影響的 6 個測試檔共 83 tests passed；`npm run build` 通過（包含 `tsc --noEmit` 及 Vite production build，只有既有大 chunk warning）；`git diff --check` 通過。沒有跳過必要驗證。

## 2026-12-16 都道府縣街道底圖保留道路資料

修正都道府縣 LIVE CAM 地圖在選用「道路地圖」時被行政區單色填色洗掉街道、地名及海岸資料的問題。`src/camera-basemap.ts` 現在只在「都道府縣色塊」模式使用漸變填色；「道路地圖」及 OpenFreeMap 道路／地名模式的行政區填色透明，仍保留原有深色行政邊界線及選取縣的較粗輪廓，因此可以直接閱讀底圖內的街道資料。

更新 camera basemap 測試，確認街道模式兩個行政區的 `fill-opacity` 為 `0`、邊界仍存在；切換至都道府縣色塊模式仍維持 `fill-opacity: 1`，且地圖中心及縮放不變。

驗證：直接受影響的 2 個 camera basemap 測試通過；`npm run build` 通過（只有既有大 chunk warning）；`git diff --check` 通過。整組相關測試另有 3 個既有 UI／漸變契約失敗，與本次街道透明填色修改無關，未修改其不相關行為。

## 2026-12-16 都道府縣詳細縣界填色修正

上一版只把 `camera-basemap` 的簡化行政區圖層改為街道透明，但都道府縣頁載入成功後，`src/live-boundary.ts` 另外建立的 `.ma-county-boundary` 詳細縣界仍固定使用 `fill-opacity: 1`，因此街道圖內仍被淺綠色蓋住。今次在底圖控制器加入 `ma-camera-street-mode` 狀態，並以 CSS 將詳細縣界在道路／地名模式設為 `fill: none`；切換回都道府縣色塊模式時則自動恢復填色。白色 halo 及深色縣界線保留不變。

驗證：街道／色塊切換的 2 個 camera basemap 測試通過；詳細福島縣界的 prefecture map 測試通過；`npm run build` 及 `git diff --check` 通過，只有既有大 chunk warning。沒有跳過本次修正必要驗證。

## 2026-12-16 原創達摩吉祥物 SVG 圖標

按要求參考達摩不倒翁的辨識元素重新繪製網站專用單色 SVG，沒有直接使用或描摹參考圖片資產。新 `daruma` 圖標以略扁圓外輪廓、兩隻圓眼、對稱捲鬍鬚笑臉及下方四條短線組成，沿用共用 `icon()` helper 的 `currentColor` 線條風格，適合 20px 主選單及 22px 首頁探索卡片。

吉祥物入口只替換圖標，保留「吉祥物目錄」／「日本吉祥物目錄」文字、路由、active、`aria-current` 及原有互動行為；`icon()` 仍輸出 `aria-hidden="true"` 的 SVG。舊 `grid` helper 保留供其他用途，不影響既有圖標。

驗證：將執行受影響首頁／主選單測試、`npm run build` 及 `git diff --check`；部署後再核對 GitHub Pages workflow、首頁及 `/mascots/` 公開頁面。

## 2026-12-16 熊本熊風格吉祥物圖標重繪

上一版達摩線稿與使用者提供的方向差距太大，今次按新參考圖改為原創圓臉熊頭 SVG：兩側獨立圓耳、寬圓臉、雙圓眼、橢圓口鼻區、鼻嘴線及兩側面頰。圖標仍使用網站共用 `currentColor` 單色 SVG helper，沒有直接拷貝熊本熊原圖、商標或圖片資產；主選單及首頁吉祥物入口均由 `daruma` 改為 `bear`，文字、路由及無障礙行為維持不變。

驗證：重新執行主選單／首頁測試、production build 及 `git diff --check`，確認後再推送並等待 GitHub Pages workflow 成功。

## 2026-12-16 採用 B 款熊頭吉祥物圖標

使用者確認採用 B 款。正式網站圖標改用 B 款黑色圓臉、圓耳、白色雙眼、黑色瞳孔及白色高光、白色口鼻區、中心鼻嘴和左右紅面頰；所有左右元素以對稱幾何配置，並在共用 `icon()` SVG helper 中明確取消不需要的 inherited stroke，避免白眼被黑色線條蓋住。主選單及首頁吉祥物入口沿用 `bear` key，文字、路由及無障礙行為不變。

驗證：將執行主選單／首頁測試、production build、`git diff --check`，再推送並核對 GitHub Pages workflow 及公開頁面。


## 2026-12-16 東京都首都核心、政府與交通資料

### 研究與資料範圍

本次沒有只照搬使用者舉例，而是按「首都功能、中央／地方政府、都市交通樞紐、跨區通道、航空門戶及代表性地標」補充東京都頁面。資料保留於 `docs/research-tokyo-overview-2026-12-16.md`，並以官方來源為主：宮內廳皇居指南 `https://sankan.kunaicho.go.jp/english/guide/koukyo.html`、日本參議院／國會 `https://www.sangiin.go.jp/eng/index.htm`、東京都政府大樓 `https://www.english.metro.tokyo.lg.jp/w/000-101-000543`、Busta Shinjuku `https://shinjuku-busterminal.co.jp/en/`、富士急巴士 `https://bus.fujikyu.co.jp/en/highway/fujisan/shinjuku-kawaguchiko/`、ALPICO 長野巴士 `https://visit-nagano.alpico.co.jp/timetable/nagano-shinjuku` 及 GO TOKYO 機場交通 `https://www.gotokyo.org/en/plan/airport-access/index.html`。

皇居資料確認其為歷代天皇居所及履行公務、舉行儀式的地方，東御苑位於東側並對外開放。東京都廳資料確認西新宿地址及第一、第二本廳舍樓層。富士急只寫「約 1 小時 45 分鐘」並注明實際時間受班次及路況影響；長野巴士沒有寫死未確認的票價／班次。成田機場明確標示在千葉縣，僅描述為東京的重要國際航空門戶。

### 實作內容

`src/prefecture-page.ts` 只對東京都 code `13` 增加「東京核心：首都、政府與交通樞紐」區塊，列出皇居與皇居東御苑、國會與首都政府核心、東京都廳／西新宿、新宿站與 Busta Shinjuku、富士五湖與長野方向巴士、羽田與成田航空門戶六項資料及官方外部連結。`src/prefecture-page.css` 新增桌面雙欄及手機單欄 responsive 版面，沿用現有地方頁樣式。

`data/prefecture-profiles.editorial.json`、`src/prefecture-profiles.generated.ts` 及 `docs/prefecture-profiles-sources.json` 更新東京都 intro，保留原本新宿、淺草、澀谷、原宿內容，並加入東京站／丸之內、東京灣等同類型城市核心脈絡。文字特別區分東京都政府總部與日本中央政府／國會，不把東京都廳誤稱為日本政府總部。`tests/prefecture-page.test.ts`、`tests/local-guide-ui.test.ts` 新增東京核心、六個項目、皇居官方連結、成田所在地及內容順序回歸檢查。

### 驗證

受影響測試 `tests/prefecture-page.test.ts`、`tests/prefecture-profiles.test.ts`、`tests/local-guide-ui.test.ts` 共 **116 passed、1 skipped**。`npm run build` 通過，包含 `tsc --noEmit` 及 Vite production build；只有既有的大 chunk warning，沒有 build error。`git diff --check` 通過。

完整 `npm test`：1,863 passed、14 failed、1 skipped（共 1,878 tests）。14 個失敗集中於既有 map-corners／map-page／map-poster／map-readability、mountain picker、place-location-coverage 及 prefecture-map contract，內容涉及地圖工具預設開合、舊圖示／CSS selector、poster 建立時機及既有地址清理；今次東京都頁面受影響測試組獨立通過，未見與東京都核心區塊相關的失敗。依目前專案既有交接紀錄，這些全套失敗不是本次資料頁修改引入，今次沒有擴大修改不相關地圖行為。


## 2026-12-16 東京都第二輪：景點、大學、箱根驛傳及來源相片（進行中）

按新增要求，東京都核心資料由原有 6 項擴充為首都／政府、Busta Shinjuku 官方路線方向、東京鐵塔、晴空塔、淺草雷門、台場、彩虹橋、神奈川近郊區分、代表性大學及箱根驛傳等資料卡。文字明確保留：東京都廳是東京都政府總部，不是日本中央政府；成田機場位於千葉縣；橫濱與鎌倉屬神奈川縣；東京鐵塔仍有通信／觀光角色，晴空塔承擔主要地上數碼廣播傳送。

東京都官方 2025 學校基本統計 CSV 已下載並解析：大學本部所在地口徑共 143 所（國立 11、公立 2、私立 130）。另按箱根驛傳官方資料加入 1920 年起的東京讀賣新聞社前—箱根蘆之湖往返大學生接力賽，使用 10 區、217.1 公里的官方數字，沒有把賽事寫成單程或未核實的普通馬拉松。

本輪新增五張本地 WebP 縮圖，均附作者、Commons 來源、授權 URL 及尺寸欄位：皇居（Pierre Blaché，CC0 1.0）、東京都廳（Markus Leupold-Löwenthal，CC BY-SA 3.0）、新宿站南口（nesnad，CC BY 3.0）、Busta Shinjuku 四樓 C 區（MaedaAkihiko，CC BY-SA 4.0）、東京鐵塔（Akonnchiroll，CC BY-SA 4.0）。核心卡片使用對應縮圖，普通地方 gallery 排除已使用的五張，並保留圖片失敗時的文字卡片。

本節記錄截至目前的程式及資料修改；測試、commit、GitHub Pages workflow 及公開網址核對將在完成後補記，不把未部署狀態誤稱為已更新。


## 2026-12-16 東京城市史及地名沿革補充

應新增要求，東京核心開頭加入城市史資料卡：以 GO TOKYO 官方資料說明江戶、1603 年德川家康建立幕府及 1868 年改稱東京；明確更正東京舊名是江戶而不是近江。另加入新宿區官方核實的「內藤新宿」宿場名稱起源，以及豐島區官方核實的巢鴨監獄／巢鴨 Prison 舊址與池袋發展脈絡。三項內容均附官方外部來源，未把傳聞當成歷史事實。


## 2026-12-16 廣島縣大久野島與吳市海事歷史（進行中）

按新增要求，廣島縣頁面加入 code 34 專用歷史區，涵蓋竹原市大久野島（兔仔島）毒氣工廠、地圖消失、1945 年戰後破壞／消毒、1988 年毒氣資料館及瀨戶內海國立公園兔子現況；同時區分吳市這個廣島縣另一個港灣城市，補充吳軍港、吳海軍工廠、1941 年在吳建造的戰艦大和、吳海自史料館及展示潛水艦「秋潮」。文字特別避免把 1/10 大和模型寫成實艦，也避免把展示艦寫成現役潛艇。

本輪下載並轉換三張本地 WebP：`extra-34-okunoshima.webp`、`extra-34-yamato.webp` 及 `extra-34-akishio.webp`。三筆 provenance 已追加至 `data/extra-photos.json`，包含作者、Commons source URL、CC BY-SA 4.0 license URL、原始尺寸、`role: "photo"` 及 evidence。廣島核心卡使用三張縮圖，普通 gallery 排除重複；現有廣島地方相片仍保留。

程式改動限於 `src/prefecture-page.ts`、`src/prefecture-page.css` 及 `tests/prefecture-page.test.ts`，並新增 code 34 DOM、三張 credited thumbnails 及非廣島頁不出現專用區的測試。官方研究及全部圖片 provenance 追加於 `docs/research-tokyo-overview-2026-12-16.md`。截至本節寫入時，仍未完成完整測試、pages build／verify、commit、push、GitHub Pages workflow 或公開 URL 核對；不可視為已部署。


## 2026-12-16 公開版東京／廣島核心縮圖 base URL 修正

部署後以公開廣島頁 DOM 核對時發現：Tokyo／Hiroshima core item 的 `photo` 是 Vite build 會改寫成 `/Japan-live-camera/atlas/photos/...` 的 local literal，而 `extra-photos.json` record 保留 `/photos/...`；原本以字串直接比較，導致 core card 找不到相片，新增圖片被錯誤留在普通 gallery。這個問題在 root-base 的 jsdom 測試不會出現，但在 GitHub Pages nested base 會出現，屬於部署後才揭示的 integration bug。

`src/prefecture-page.ts` 現已加入共用 `matchesLocalPhotoUrl()`，同時接受原始 local photo URL 及 Vite nested base URL；Tokyo 五張核心相片及 Hiroshima 三張歷史相片都會按核心卡顯示，並從普通 gallery 排除重複。已重新通過地方頁／photo credit 受影響測試、production build、Pages build、Pages verify 及 diff check；修正尚待 commit、push、workflow 及公開 DOM 第二次核對，寫入本節時不可視為已部署。


## 2026-12-16 公開版核對完成：核心縮圖已恢復

nested-base photo matching 修正已提交並推送至 `main`，commit `d34cd4eb3be91e3cd9f85ffcc85fd5d0197d9546`。GitHub Pages workflow `49712030053` 的 build 及 deploy jobs 均成功；workflow 同時完成專案頁面 URL 檢查。

公開 URL 核對結果：首頁、`/places/13/`、`/places/34/` 及東京五張與廣島三張本地 WebP 均 HTTP 200。以 cache-busting URL 讀取公開 DOM：東京 `.pf-tokyo-core-photo` 為 5，五張 `extra-13-*.webp` 均實際出現在核心卡片且沒有出現在普通 gallery；廣島 `.pf-hiroshima-history-photo .pf-extra-image` 為 3，三張 `extra-34-*.webp` 均實際出現在大久野島／吳市歷史核心卡片且沒有出現在普通 gallery。廣島公開 DOM 亦確認 6 個歷史 card、授權連結及大久野島、吳市軍港、戰艦大和、展示潛水艦文字存在。

最終本地核驗：受影響測試、`npm run build`、`npm run build:pages`、`npm run test:pages`（11 passed）、`npm run verify:pages`（64 route URLs、1356 asset/link requests）及 `git diff --check` 均通過。完整 `npm test` 仍有 inherited branch 的 15 個既有失敗，集中於地圖工具／舊 selector／YouTube poster／地址 contract 等，沒有廣島或本次 nested-base 相片核對失敗；本輪未擴大修改不相關功能。


## 2026-12-16 廣島同地點資料集中合併

按公開頁面檢查發現，原有地方故事中的「大久野島戰爭遺跡」與新增核心區的大久野島／毒氣資料館被拆成前後兩處；新增的吳市軍港、戰艦大和及展示潛水艦亦屬同一個吳市海事脈絡，過度分卡。這次沒有只修單一標題，而是按實際地點重排：廣島核心歷史區由原本 6 張卡合併為 2 張，分別集中為「大久野島（兔仔島）：毒氣工廠、戰爭遺跡與和平教育」及「吳市軍港、吳海軍工廠與海事歷史」。

大久野島卡合併舊文章的貯藏庫、砲台、發電所殘壁及建築內部禁止進入等資料，並保留毒氣資料館、官方戰爭遺構來源及原有 CC BY-SA 4.0 圖片。吳市卡集中軍港、吳海軍工廠、戰艦大和、1/10 模型、吳海自史料館及退役展示艦「秋潮」，並保留大和模型與秋潮兩張 CC BY-SA 4.0 圖片。舊地方故事資料及相片 attribution records 仍保留在資料目錄，但頁面不再於下方重複渲染已合併的大久野島文章。

新增核心卡片支援多張本地相片及相關官方來源連結；東京現有核心卡片行為不變。受影響測試 `tests/prefecture-page.test.ts` 及 `tests/photo-credit-editorial.test.ts` 共 **109 passed**。`npm run build`、`npm run build:pages`、`npm run test:pages`（11 passed）、`npm run verify:pages`（64 route URLs、1356 asset/link requests）及 `git diff --check` 均通過。截至本節寫入時尚未 commit、push、GitHub Pages workflow 或公開 DOM 核對，不可視為已部署。


## 2026-12-16 廣島集中合併公開核對完成

集中合併修正已提交並推送至 `main`，commit `f4a34663e5cef1ebc15dc96b58c56532215f56a8`。GitHub Pages workflow `49714993636` 的 build 及 deploy 均成功。

公開廣島頁 `/places/34/` 使用 cache-busting URL 核對結果：`.pf-hiroshima-history-item` 為 **2**，卡片分別為大久野島及吳市；三張圖片仍在核心卡片，且 `/photos/extra-34-okunoshima.webp`、`extra-34-yamato.webp`、`extra-34-akishio.webp` 均正常。舊的 `大久野島戰爭遺跡` 地方故事文章在公開 DOM 出現次數為 **0**；大久野島毒氣資料館、戰爭遺跡、貯藏庫／砲台／發電所、戰艦大和及展示潛水艦文字與 5 個相關官方來源連結均存在。

本次已完成「同一地點集中放置」而不是只調整大久野島單一標題：大久野島內容集中為一張卡，吳市軍港／海軍工廠／大和／海自史料館／秋潮集中為另一張卡。東京核心資料沒有發現同類型舊文章重複，保持原有 23 項及五張核心縮圖不變。

## 2026-12-16 地图全屏定位与全屏按钮对齐修正（进行中）

本轮针对移动设备进入全屏后右上角定位按钮高于全屏按钮的问题，确认根因是全屏按钮已经使用 `max(10px, env(safe-area-inset-top))`，而共用定位按钮仍固定为 `top:10px`；在有顶部安全区的全屏环境，两者因此产生垂直偏移。修正集中放在 `src/user-location.css`，没有改变普通模式的 `top:10px; right:52px` 对齐规则。

全屏及山岳 fallback expanded 状态现在统一让名城、世界遗产、历史疆界、LIVE CAM、百名山定位按钮使用与全屏按钮相同的 `safe-area-inset-top`，并以右侧安全区加 42px 保持与 34px 全屏按钮及 8px 间距一致：`.castle-map-frame.is-fullscreen`、`.wh-map-frame.is-fullscreen`、`.hm-map-frame.is-fullscreen`、`.ma-map-stage.is-fullscreen`、`.mt-map-frame:fullscreen` 及 `.mt-map-frame.mt-map-expanded` 均已覆盖。`tests/map-overlay-layout.test.ts` 新增跨地图 CSS contract，防止只修单一地图。

受影响回归测试已通过：地图布局测试 **7 passed**，其中新增的全屏定位对齐 contract 通过；`git diff --check` 在该测试阶段通过。完整 `npm test -- --run` 已启动但在本次会话长时间运行后被会话超时中止，取得的部分汇总显示当时已执行 863 个测试、11 个既有失败测试文件，失败集中于既有山岳选单、历史资料及其他交接中已知 contract，未完成全量统计，因此不把它记为完整通过。生产 build、Pages build、Pages test、Pages verify、commit、push、workflow 及公开页面核对将在本节后续追加，完成前不可视为已部署。

## 2026-12-16 全屏控件对齐修正已部署并公开核对完成

本轮修正已提交并推送至 `main`，commit `09e5782cb5db0e82ccaf2f4a9c7221568024efec`。GitHub Pages workflow `49742445691` 的 `build` 与 `deploy` jobs 均成功；workflow build 同时通过项目既有的 `npm test` 与 production build。GitHub Actions 仅提示现有 actions 的 Node.js 20 弃用迁移提醒，没有失败。

公开 URL `https://cw91020251212.github.io/Japan-live-camera/atlas/` 以 cache-busting 参数核对成功。公开 HTML 使用 `assets/user-location-CST9hga3.css`，其中实际包含 `.castle-map-frame.is-fullscreen .castle-user-location`、`.mt-map-frame:fullscreen .mt-user-location` 及 `top:max(10px,env(safe-area-inset-top,0px))`，确认本次规则已部署到公开 CSS，而不是只存在本地构建目录。

最终验证：地图布局 contract **7 passed**；production build、Pages build、`tests/github-pages.test.ts` **11 passed**、Pages verify **64 route URLs / 1356 asset-link requests**、`git diff --check` 及公开 CSS 核对均通过。完整本地 Vitest 在本次会话长时间运行后被超时中止，部分结果显示既有失败集中于山岳选单、历史资料及旧 contract；GitHub Actions 的完整 `npm test` build job 已成功，因此没有将本地中止误报为完整本地通过。

## 2026-12-16 首页 LIVE CAM 黄色强调与世界遗产标题间距压缩

按最新界面反馈，首页「LIVE CAM 全國鏡頭地圖」入口中的摄像机图标及 `LIVE CAM` 英文标签改为黄色 `#f4d35e`，按钮背景、全国镜头地图文字及入口功能保持不变；样式限定在首页 `.home-map-entry`，不会影响其他页面的 LIVE CAM 文字。

同时压缩世界遗产地图移动版标题区域的垂直空白：页面顶部 padding 调整为 8px、标题下方保留 4px、标题区到筛选按钮的间距调整为 8px，地图本身高度及全屏功能不变。新增首页色彩 contract 及世界遗产标题间距 contract。

验证：`tests/home-edition.test.ts` **6 passed**；地图布局回归测试通过；`npm run build`、`npm run build:pages`、`npm run test:pages` **11 passed**、`npm run verify:pages` **64 route URLs / 1356 asset-link requests** 及 `git diff --check` 均通过。下一步完成 commit、push、GitHub Pages workflow 及公开 CSS 核对后再视为已部署。

## 2026-12-16 世界遗产地图左右页面滚动触摸轨道修正

公开移动版检查发现，世界遗产地图左右边缘只剩很窄的边线，无法像名城及 LIVE CAM 地图一样从地图两侧拖动页面去查看下方目录。根因是世界遗产地图没有左右 `scroll-rail`，而 Pages 共用布局又让地图框接近屏幕边缘。

`src/heritage-map.ts` 现在在地图框内加入左右两个 `.wh-map-scroll-rail`；`src/heritage.css` 在手机宽度为轨道提供 `clamp(36px,12vw,48px)` 的可触摸宽度及 `touch-action:pan-y`，允许手指上下拖动页面，同时不改变地图内部 Leaflet 拖动；进入全屏时轨道隐藏，避免遮挡全屏地图。新增 DOM 与 CSS contract，并同步更新旧 DOM contract。

验证：世界遗产互动、地图布局及首页相关测试 **49 passed**；`npm run build`、`npm run build:pages`、`npm run test:pages` **11 passed**、`npm run verify:pages` **64 route URLs / 1356 asset-link requests** 及 `git diff --check` 均通过。待本节追加 commit、push、workflow 及公开 CSS 核对完成后视为已部署。

## 2026-12-16 LIVE CAM 工具层级及全地图侧边触控轨道修正（待部署）

本轮确认 LIVE CAM 地图工具展开时的两个问题：移动版地图左右触控轨道可能覆盖地图边缘控件，造成点击命中错误并让画面像是离开当前页；同时工具展开期间底图按钮、放大／缩小、定位、全屏及 attribution 等地图覆盖控件仍留在下方，遮挡工具内容。`src/map-page.css` 现在以 `.ma-map-page:has(.ma-toolbox[open])` 精确隐藏这些覆盖控件，并停用 LIVE CAM 轨道的 pointer events；工具面板自身仍可正常点击，关闭工具后地图控件恢复。

用户进一步指出其他地图也存在两侧留白太窄、手指难以推动页面的问题。今次没有只修世界遗产或 LIVE CAM，而是把左右 `.atlas-map-scroll-rail` 统一加入 LIVE CAM、世界遗产、历史疆界、百名山、名城及都道府县位置图。移动端统一使用 `width: clamp(44px, 16vw, 72px)`、`touch-action: pan-y` 及独立 z-index；各地图进入全屏／expanded 状态时隐藏轨道，避免轨道遮挡全屏地图控制。地图内部 SVG／Leaflet 拖动仍保留在中间地图区域。

变更文件：`src/map-page.css`、`src/map-corners.css`、六张地图的 DOM 轨道插入及对应 `tests/live-cam-maps.test.ts`、`tests/map-overlay-layout.test.ts`。LIVE CAM 与地图布局回归测试 **19 passed**；`npm run build`（包含 `tsc --noEmit` 及 Vite production build）通过；`git diff --check` 通过。完整 `npm test -- --run` 为 **1866 passed、16 failed、1 skipped**；失败集中在交接记录中已经存在的工具默认开合、YouTube poster、山岳 picker、地方资料及旧地图 contract，未归因于本轮触控轨道或 LIVE CAM CSS；本轮没有把完整回归报告成全通过。

截至本节写入时尚未完成 commit、push、GitHub Pages workflow 及公开移动版核对；完成前不可视为已部署。

## 2026-12-16 LIVE CAM 工具及全地图触控轨道已部署并公开核对完成

修正已提交并推送至 `main`，commit `ad742f0`。GitHub Pages workflow `49747680088` 的 build 与 deploy jobs 均成功；workflow build 内的 `npm test`、production build 及 Pages URL 检查均通过。仅有 GitHub Actions 既有 Node.js 20 弃用提示，没有失败。

公开 URL `https://cw91020251212.github.io/Japan-live-camera/atlas/` 使用 cache-busting 参数核对：主 CSS 已包含 `.atlas-map-scroll-rail`、`width:clamp(44px,16vw,72px)` 及 `touch-action:pan-y`；动态 `map-page-Q--ehtFg.css` 已包含 `.ma-map-page:has(.ma-toolbox[open])`，并将 LIVE CAM 底图、全屏、定位、Leaflet 缩放、attribution 及移动触控轨道设为 `visibility:hidden;pointer-events:none`。`/map/all` 路由返回预期 301，`/heritage/` 重试后 HTTP 200。

公开版已确认本轮规则不是只存在本地；地图工具关闭时没有加入全局隐藏规则，全屏／expanded 状态仍按各地图 contract 隐藏轨道。完整本地 Vitest 的 16 个既有失败仍按上一节记录，没有把它们归因于本轮改动。


## 2026-12-16 日本百名山选择目录按钮层级修正（待部署）

用户反馈百名山地图左上角红圈内的山峰选择按钮完全没有反应，而右侧底图按钮仍可点击。根因是六张地图共用的移动端 `.atlas-map-scroll-rail` 位于地图框内，使用 `z-index:650`；百名山 `.mt-picker-slot` 与 `.mt-basemap-host` 原本只有 `z-index:600`，左侧触控轨道因此覆盖了 picker 的点击区域。右侧底图按钮位置避开了左轨道，所以没有出现同样现象。

本轮以最小改动将百名山 `.mt-picker-slot`、`.mt-basemap-host` 及 `.mt-fullscreen` 提升至 `z-index:700`，确保山峰目录、底图及全屏控件都高于触控轨道；触控轨道本身仍保留普通移动版边缘上下拖动功能，并继续在全屏／expanded 状态隐藏。同步把 picker 单元测试从旧的可见文字断言更新为现行的图标按钮契约：按钮保持无文字，使用 `aria-label/title` 暴露「选百名山」及当前选择，目录仍可通过点击展开、筛选、选择山峰并收合。

验证结果：百名山 picker、百名山地图选择及地图覆盖层测试 **32 passed**；`npm run build`、`npm run build:pages`、`npm run test:pages`（11 passed）、`npm run verify:pages`（64 route URLs、1356 asset/link requests）及 `git diff --check` 均通过。完整本地 `npm test -- --run` 为 **1867 passed、15 failed、1 skipped**；15 个失败属于交接中已有的 header、camera 聚合数量、地图 contract、YouTube poster、工具默认开合、官方资料／地方资料等问题，未将其归因于本轮百名山 z-index 修复，也未把完整回归报告成全通过。

截至本节写入时尚未完成 commit、push、GitHub Pages workflow 及公开百名山页面核对；完成前不可视为已部署。

## 2026-12-16 百名山选择目录层级修正已部署并公开核对完成

本轮修正已提交并推送至 `main`，功能 commit 为 `4cf2f12`。GitHub Pages workflow `49752131748` 的 build 与 deploy jobs 均成功；workflow build 内的完整 `npm test`、生产 build、Pages artifact 上传及 atlas URL 检查均通过。仅有 GitHub Actions 现有 Node.js 20 弃用提示，没有失败。

公开 URL `https://cw91020251212.github.io/Japan-live-camera/atlas/mountains/?v=20261216` 返回 HTTP 200。公开 HTML 引用的 CSS 实际包含 `.mt-fullscreen{...z-index:700`、`.mt-basemap-host{...z-index:700` 及 `.mt-picker-slot{...z-index:700`；共用 `.atlas-map-scroll-rail` 仍为 `z-index:650`、`touch-action:pan-y`，证明百名山目录按钮已经位于触控轨道之上。公开根路径及 `/heritage/` 也均返回 HTTP 200。

本节记录时公开部署已完成；随后仅会为本变更报告的最终追加内容触发一次新的 Pages workflow，不改变功能代码。

## 2026-12-16 百名山目录改为按编号排序（待部署）

用户确认百名山弹出目录不应按日文山名或日文发音排序，而应与地图上的百名山编号一致。`src/mountain-map-picker.ts` 现改为按内部编号 `m001` 至 `m100` 的数字部分升序排列；目录的 listbox 无障碍标签同步改为「按编号排序」。山名、搜索功能、当前选择、键盘操作和目录展开行为保持不变。

回归测试新增第一项为 `m001`、最后一项为 `m100` 的顺序断言，并确认 listbox 排序标签。百名山 picker、百名山地图选择及地图覆盖层测试 **32 passed**；`npm run build` 和 `git diff --check` 已通过。Pages build、Pages test、Pages verify、commit、push、workflow 及公开页面核对将在本节后续追加。

## 2026-12-16 百名山目录编号排序已部署并公开核对完成

编号排序修正已提交至 `main`，功能 commit 为 `87595c6`。GitHub Pages workflow `49755210278` 的 build 与 deploy jobs 均成功；workflow 内完整 `npm test`、production build、Pages artifact 上传和 atlas URL 检查均通过。仅有 GitHub Actions 现有 Node.js 20 弃用提示，没有失败。

公开百名山页面 `https://cw91020251212.github.io/Japan-live-camera/atlas/mountains/?v=20261216` 返回 HTTP 200，公开根路径也返回 HTTP 200。线上版本已更新为按 `m001` 至 `m100` 数字升序生成目录，目录标签改为「按编号排序」。本次公开核对没有修改任何代码。

## 2026-12-16 百名山缩放时底图变浅修正（待部署）

用户反馈百名山地图缩小时会突然变成非常浅的标准图，放大后又恢复深色地形图，导致无法稳定停在中间缩放级别。根因是 GSI 标准图层原本覆盖 `zoom 4–5`，彩色地形图从 `zoom 5` 才开始；地图使用 `0.25` 缩放步长，因此 `4.25、4.5、4.75` 会处于两套底图交界，出现明显颜色跳变。

本轮将标准图层限制为最低 `zoom 4`，并让彩色地形图从 `zoom 4` 开始覆盖至 `zoom 17`；阴影起伏图继续从 `zoom 4` 显示。这样最低倍率和所有中间倍率都保持深色地形底图，近距离的淡色等高线图仍从 `zoom 9` 加入。同步更新页面资料说明和底图测试 contract，没有改变道路图、定位、全屏或山峰 marker。

受影响的百名山底图、picker、地图选择及覆盖层测试 **32 passed**；`npm run build` 和 `git diff --check` 已通过。Pages build、Pages test、Pages verify、commit、push、workflow 及公开页面核对将在本节后续追加。

## 2026-12-16 百名山远景仍为浅色的根因修正（待部署）

公开复核后确认上一轮只把彩色 relief 图层的 `minZoom` 提前到 `4`，但 GSI 的 `relief/4/{x}/{y}.png` 实际返回 HTTP 404；因此远景没有可显示的深色 relief 图块，Leaflet 仍显示下方的浅色标准图。`relief` 在 zoom 5 的相同区域图块返回 HTTP 200。

本轮在百名山 relief 图层加入 `minNativeZoom:5`，同时保留 `minZoom:4`。地图处于 zoom 4 或中间缩放级别时，Leaflet 会使用可用的 zoom 5 relief 图块进行缩放显示，不再因 zoom 4 图块缺失而退回浅色标准图。同步更新底图 contract 测试，标准图、阴影图、道路图和其他地图功能不变。

本地验证：百名山受影响测试通过；`npm run build`、`npm run build:pages`、`npm run test:pages`（11 passed）、`npm run verify:pages`（64 route URLs / 1356 asset-link requests）及 `git diff --check` 均通过。当前尚未完成 commit、push、GitHub Pages workflow 和公开页面核对；完成前不视为已部署。

## 2026-12-16 百名山远景深色底图修正已部署并公开核对完成

本轮修正已提交并推送至 `main`，commit `7f75b22`。GitHub Pages workflow `49766137793` 的 build 与 deploy jobs 均成功。

公开百名山页面 `https://cw91020251212.github.io/Japan-live-camera/atlas/mountains/?v=20261216-2` 返回 HTTP 200，公开根页面也返回 HTTP 200。线上懒加载文件 `assets/mountain-map-Q6q4R-Q0.js` 已核对包含 `minZoom:4,minNativeZoom:5,maxZoom:17,maxNativeZoom:15`。GSI 实际图块核对显示 relief zoom 4 返回 404，zoom 5 返回 200，因此线上现在会在远景复用 zoom 5 的深色 relief 图块，不会再因为缺少 zoom 4 图块而显示浅色标准图。

本次公开核对确认修复已经进入 GitHub Pages；没有把只存在本地的修改当成已部署版本。

## 2026-12-16 全站卡顿与断续流畅度综合性能优化（待部署）

针对用户反馈全站执行明显卡顿、断断续续的问题，本轮在 `393×852` 移动视口（2x DPR、4x CPU 限速）下对全站主要页面进行 CDP CPU 剖析与逐帧拖动实测，并从共同瓶颈与单页热点统一落地以下最小根因优化，保留所有既有功能与视觉效果（含百名山深色远景底图、编号排序、渐变色、GPS 定位、全屏及移动版左右触控轨道）：

1. **OpenFreeMap 拖动零重建（`src/openfreemap-basemap.ts`）**：`sync()` 原本在每帧 `move`/`zoom` 都无条件写 `pane.style.width/height` 并调用 `map.resize()`，导致每帧强制回流并重建 WebGL framebuffer。现缓存容器宽高，仅在尺寸变化或首次 `load` 时写样式并调 `map.resize()`。实测 `/heritage/` 切换 `minimal` 底图拖动最大单帧耗时从 **567ms 降至 17ms（60 FPS）**。
2. **LIVE CAM 底图与弹窗懒构建（`src/camera-basemap.ts`、`src/map-page.ts`、`src/youtube-poster.ts`）**：
   - `camera-basemap.ts` `refreshLabels()` 移除 300+ 次 `getComputedStyle(icon)`，先以纯数学筛选可放下县名，对标准 Leaflet 标记优先通过 `_leaflet_pos` + `layerPointToContainerPoint` + 尺寸样式直接算出包围盒（435/435 镜头全走零回流路径），所有 DOM 写入延后至测量完毕。
   - `youtube-poster.ts` 导出纯 URL 计算函数 `youtubePosterUrl()`，替代 `cameraPopupThumbnail()` 每次创建临时 DOM 与图片对象；`map-page.ts` 将 350+ 镜头弹窗改为 `popupopen` 按需构建，tooltip 改为纯文本字符串，`refreshPlaceLabels()` 改做视口裁剪与读写分离，`removalObserver` 改为仅观察 `root` 直接祖先链（取消 `document.body` 全子树监听）。实测 `/map/all` 首屏 LongTask 总耗时由 **2464ms 降至 1759ms（-28.6%）**，最大单次阻塞由 **2210ms 降至 1552ms（-29.8%）**，拖动期间 `camera-basemap` JS 采样归零。
3. **百名山 SVG 共享渐变、去百重滤镜与底图按需加载（`src/mountain-map.ts`、`src/mountain-map.css`、`src/mountain-map-labels.ts`、`src/shared-basemap-control.ts`）**：
   - 将 100 个山峰标记各自内联的 200 个 `<linearGradient>` 抽为 `.mt-map-frame` 内 2 个共享 `<linearGradient>`，移除 100 个 SVG `filter:drop-shadow(...)` 实时离屏滤镜（保留底部径向阴影与白描边），为 4 层 GSI 瓦片加上 `updateWhenZooming:false, keepBuffer:1`，优化 `refreshMountainLabels()` 视口裁剪与 `visibleMountainLabels()` 内层循环零重复数组分配，详情图增加 `loading="lazy" decoding="async"`。
   - `shared-basemap-control.ts` 将 264 KB 的 `camera-land.json` 改为切到 `prefectures` 模式时才动态按需 `import()`，为 `/mountains/` 与 `/heritage/` 各立省 **264 KB** 初始 JS 解析。实测 `/mountains/` JS 由 **1035 KB 降至 772 KB**、DOM 由 **2453 降至 1711**、渐变节点由 **200 降至 2**、filter 元素由 **100 降至 0**、拖动最大帧耗时由 **167ms 降至 83ms（-50%）**。
4. **纯 SVG 地图移除无用 Leaflet 依赖（`src/user-location-core.ts`、`src/user-location.ts`、`src/prefecture-atlas.ts`、`src/history-map.ts`）**：抽离零 Leaflet 依赖的 `user-location-core.ts` 并由 `user-location.ts` 统一 re-export，使纯 SVG 的都道府县位置图与历史疆界地图不再打包 149 KB Leaflet。实测 `/prefecture-map/` JS 由 **492 KB 降至 345 KB（-30%）**，LongTask 总耗时由 **413ms 降至 218ms（-47%）**，拖动稳定 **17ms（60 FPS）**。
5. **名城、世界遗产、历史疆界与首页轮播运行时解卡（`src/castle-map.ts`、`src/heritage-map.ts`、`src/history-map.ts`、`src/street-gallery.ts`）**：
   - `castle-map.ts` `refreshLabels()` 消除循环内反复改 class + 读 `getBoundingClientRect()` 的 4× 强制回流抖动，改为一次读取后纯数学计算四方位避让再批量写入，实测 `/castles/` 拖动最大帧耗时由 **50ms 降至 33ms（-34%）**。
   - `heritage-map.ts` `refreshPlaceLabels()` 改为视口裁剪、读写分离与 `Map` 查找；`/heritage/` JS 由 **839 KB 降至 575 KB（-31.5%）**。
   - `history-map.ts` 缓存 2019 几何投影路径消除 3× 重复计算、各切片改用 `DocumentFragment` 批量挂载、`updateLabels()` 缓存坐标并在缩放比例不变的平移帧跳过重写 350 个标签字号与描边，拖动最大帧耗时由 **83ms 降至 67ms**。
   - `street-gallery.ts` 已挂载时收窄 `MutationObserver` 为祖先链 `{childList:true}`，避免监听全页 `subtree`。
6. **超大非 intact 图片安全压缩（`public/photos/` 及 `data/article-photos.json`、`data/extra-photos.json`、`data/history-articles.json`、`data/world-heritage.json`）**：严格跳过 `data/article-intact-photo-approvals.json`（11 张完整原图）与 `data/article-photo-origins.json`（上游 SHA-256 校验原图），其余 79 张大于 400 KB 的仓库跟踪大图按原格式等比缩放至最长边 ≤ 1600px 并同步更新 JSON 宽高，总计由 **72.70 MB 降至 28.16 MB（节省 44.54 MB / -61.3%）**；实测广岛页 `/places/34/` 图片下载体积由 **3786 KB 降至 711 KB（-81.2%）**。

验证结果：受影响的 13 个核心测试文件 **251 passed (13/13)**（含 `map-overlay-layout`、`mountain-map-selection`、`castles-interactions`、`heritage-map`、`history-map`、`street-gallery`、`prefecture-atlas`、`user-location`、`article-intact-photos`、`article-intact-normalization`、`article-photos-data`、`extra-photos-data`、`github-pages`）；`npm run build`、`npm run build:pages`（含 `prepare-article-photos.mjs` SHA-256 校验）、`npm run test:pages`（11 passed）、`npm run verify:pages`（64 route URLs / 1356 asset-link requests）及 `git diff --check` 全部通过。当前尚未完成 commit、push、GitHub Pages workflow 与线上公开核对；完成前不视为已部署。

## 2026-12-16 全站卡顿与流畅度性能优化已部署并公开核对完成

本轮全站性能优化已提交并推送至 `main`，功能 commit 为 `05b08ad`。GitHub Pages workflow `49776271092` 的 `build` 与 `deploy` jobs 均成功（55 秒完成），workflow 内完整 `npm test`、生产 build、Pages artifact 上传与 atlas URL 校验均通过。

公开页面以 cache-busting 参数 `?v=20261216-perf` 核对结果如下：
- 公开路由 `/`、`/mountains/`、`/heritage/`、`/castles/`、`/prefecture-map/`、`/history/`、`/map/all/`、`/places/34/` 均返回 **HTTP 200**。
- 线上 `assets/mountain-map-DCZhtNUY.js` 已确认包含 `mt-shared-defs` 共享渐变、`minNativeZoom:5` 与 `updateWhenZooming:!1`。
- 线上 `assets/map-page-C3UgHqe2.js` 与对应 `camera-basemap-*.js` 已确认包含 `popupopen` 按需弹窗构建、`_leaflet_pos` 零回流标记包围盒路径，并已移除 `getComputedStyle` 与 `document.body` 全子树 `MutationObserver`。
- 线上 `assets/prefecture-atlas-BVcptEhT.js` 已确认移除 Leaflet 依赖。
- 线上压缩图片字节核对：`/photos/extra-34-okunoshima.webp` 为 **390.8 KB**（原 2,488 KB），`/photos/article-42-mascot-3b6f5dd61019.jpg` 为 **286.3 KB**（原 10,692 KB）。

本次优化已在 GitHub Pages 公开环境真实生效；没有跳过必要验证。


## 2026-12-17 第二轮极致开机加速（本地验证完成，待部署）

本轮继续以 `393×852`、2x DPR、4x CPU、4G（40ms / 12Mbps）为统一基准，在不改变原有视觉风格、地图交互、GPS、全屏、筛选、搜索、照片、吉祥物与历史资料功能的前提下，完成第二轮首屏与运行时减负。核心改造包括：

1. `scripts/data-split-plugin.ts` 接入 Vite：发音、山岳／名城／世界遗产坐标及 47 个都道府县资料改为虚拟按域／按县拆包；生产构建移除 `prefecture-slot-fallback`，压缩吉祥物 boot source，去重 `terms`、`searchText`、`linkPreviews`，并在构建期拦截 `evidence`／`checkedOn` 字段进入前端资产。
2. `src/prefecture-slot.ts`、`prefecture-bundle-loader.ts`、`mascot-boot-source.ts` 及各纯渲染桥接模块完成调用方迁移；`place` 路由并行加载对应县分片，首页壳与 `home-hydrate` 解耦。已删除无引用的冗余 `src/home-shell.ts`。
3. `scripts/pages-plugin.ts` 为每条路由静态注入专属 stylesheet、modulepreload、首页 Hero WebP、catalog、历史首屏 GeoJSON 及瓦片 preconnect，并去重 preload 请求。
4. `photo-lightbox.ts`、`camera-basemap.ts`、`map-page.ts` 完成读写分离和条件布局读取：图片 lightbox 不再对已知 figure 重复读取尺寸；相机底图只在无标点／回退标点时读取容器几何；地图 `sizePage()` 集中读取 3 个矩形并仅在值改变时写 CSS 变量，消除强制同步回流。

最终本地启动基准（与第二轮前基线对比）：首页 JS **406→253KB**、CSS **142→108KB**；`/mountains/` JS **772→350KB**；`/heritage/` **575→349KB**；`/castles/` **831→557KB**；`/prefecture-map/` 保持约 **345KB**；`/history/` JSON **14,577→2,503KB**；`/places/34/` JS **3,308→402KB**；`/mascots/` JS **2,370→1,198KB**。最终实测为：`home` ready 1406ms / LCP 1112ms，`map/all` ready 2841ms / LCP 2700ms / LongTask 1686ms（最大 809ms），`mountains` LCP 1724ms，`heritage` LCP 1264ms，`castles` LCP 1720ms，`prefecture-map` LCP 704ms，`history` LCP 1676ms，`places/34` LCP 1624ms，`mascots` LCP 1488ms；9 页面均无重复网络请求。`map/all` 的 `sizePage()` 修正后，原先 558 次布局热点已消除，最大长任务较第二轮前约 1590ms 明显下降。

回归与安全验证：`npm run build`、`npm run build:pages`、`npm run test:pages` **11 passed**、`npm run verify:pages` **64 route URLs / 1364 asset-link requests**、`git diff --check` 均通过；完整本地 Vitest 为 **1868 passed、14 failed、1 skipped**。14 个失败属于交接记录中已存在的旧 contract／旧资料差异（地图工具旧默认展开断言、渐变填充旧断言、地图 corner selector、聚合数量、YouTube poster、官方媒体超时、广岛旧条目数量、地址文字及 prefecture-map 旧开合断言），没有回退本轮已确认的工具默认收起、渐变、资料集中合并或按需加载行为。构建资产及 public 未发现真实 `"evidence":`／`"checkedOn":` 数据字段；产物中的同名字符串仅为运行时字段白名单／校验代码，不含审计资料值。

移动视口关键页面已用 Chromium 做 DOM readiness 与截图抽检：首页、`/map/all/`、`/places/34/`、`/mascots/` 均挂载各自关键节点并生成 `/tmp/*-final.png` 截图；其中 `/places/34/` DOM 847 节点、`/mascots/` DOM 1016 节点，页面标题及核心内容正常。当前仍未 commit、push、GitHub Pages workflow 或公开 URL 核对；在后续部署完成前，本节不可视为线上已生效。


## 2026-12-17 第二轮极致开机加速已部署并公开核对完成

性能优化提交 `c5adb7b` 已推送至 `main`。仓库实际生效的 Pages workflow 为根目录 `.github/workflows/deploy-pages.yml`，手动触发 run **49849213399**；其 `build`（含完整 `npm test`、production build、Pages artifact、atlas URL 检查）及 `deploy` 均成功。仅有既有 actions 使用 Node.js 20 的弃用提示，没有失败。

公开 URL `https://cw91020251212.github.io/Japan-live-camera/atlas/` 及 cache-busting `?v=20261217-final` 核对结果：根页、`/map/all/`、`/mountains/`、`/heritage/`、`/castles/`、`/prefecture-map/`、`/history/`、`/places/34/`、`/mascots/` 全部 HTTP **200**；9 页对应关键 DOM 均正常挂载，标题与移动版 DOM 抽检通过：DOM 数量分别约为 601、2643、1735、779、1909、620、1851、864、1033。六张地图的标记／SVG／历史疆界选择器均可在公开页面找到，说明并非只构建了本地版本。

本节完成后，第二轮性能优化、GitHub 推送、Pages 构建部署及公开核对全部完成。


## 2026-12-17 历史地图移动端首尾按钮遮挡修复

移动端历史地图的 `.atlas-map-scroll-rail` 原本直接覆盖在 `.hm-map-frame` 全高区域，因 `z-index:650` 截获时间轴最左侧「幕末」和最右侧「五畿七道」按钮的触控。现在新增 `.hm-map-surface`，仅将左右滚动护栏、定位按钮及 SVG 地图放入画布层；时间轴和道路图例留在画布层外，避免触控层重叠。

回归断言验证两个护栏位于 surface 内、时间轴位于 surface 外，并保留年份及道路视图交互。受影响的 `history-map.test.ts` **12/12 passed**；独立 Chromium 在 **393×852** 移动视口中确认两个按钮的文字命中区域位于按钮内部，点击后分别切换至「幕末六十八國」及「五畿七道」，道路滑杆正确 disabled。完整 atlas 回归为 **1868 passed、14 failed、1 skipped**；14 个失败为本轮前已记录的旧 contract／资料差异，与本修复无关。

## 2026-12-17 历史地图时间轴触控迟滞优化

补充为历史地图年份及「五畿七道」时间轴按钮加入 `touch-action: manipulation`，让移动浏览器立即将触控识别为按钮操作，减少手势判定造成的点击迟滞；事件处理及地图资料逻辑保持不变。

`history-map.test.ts` **12/12 passed**，atlas production build passed。

## 2026-12-17 照片视窗关闭按钮触控迟滞修复

部分景物照片使用 `<dialog>` 全屏视窗时，遮罩点击可以较快关闭，但右上角关闭按钮缺少 `touch-action: manipulation`，移动浏览器可能延迟派发点击。现为 `.photo-lightbox-close` 加入即时触控声明；关闭逻辑、Escape 及焦点恢复保持不变。

照片视窗行为及样式测试 **10/10 passed**。


## 2026-12-17 山峰资料视窗 Back 返回位置修复

修复日本百名山页面从山峰资料视窗进入「在本页地图定位」后按浏览器 Back 会跳出当前页面、回到默认地图或错误位置的问题。根因是详情关闭时虽然保存了 `dialogSnapshot`，却仍以所选山峰坐标覆盖原地图中心；同时资料视窗与定位后的地图状态没有写入浏览器历史。

本次调整包括：
- `closeDetailDialog()` 改为使用 `snapshot.center` 与 `snapshot.zoom` 恢复打开资料前的地图中心和缩放，并继续恢复移动端地图框位置、桌面页面滚动位置、焦点及选中状态。
- 资料视窗打开时记录 `mountainDialog` 历史状态；从资料视窗点击「在本页地图定位」后记录 `mountainMap` 状态。
- 新增 `popstate` 恢复逻辑：定位后按 Back 会重新打开刚才的山峰资料视窗；直接关闭、Escape 或遮罩关闭则保持即时关闭，不污染后续历史。
- `mountain-map-selection.test.ts` 新增 Back 回归测试，详情关闭及定位恢复断言改为验证原始中心；详情 contract 测试同步锁定 `snapshot.center` 恢复行为。

验证：山峰选择与资料行为测试 **22/22 passed**；山峰详情 contract 测试 **4/4 passed**；`git diff --check` 已通过。待完成 atlas build、Pages 构建／部署及公开线上核对。

## 2026-12-17 山峰资料视窗 Back 返回位置修复

修复日本百名山页面从山峰资料视窗进入「在本页地图定位」后按浏览器 Back 会跳出当前页面、回到默认地图或错误位置的问题。根因是详情关闭时虽然保存了 `dialogSnapshot`，却仍以所选山峰坐标覆盖原地图中心；同时资料视窗与定位后的地图状态没有写入浏览器历史。

本次调整包括：
- `closeDetailDialog()` 改为使用 `snapshot.center` 与 `snapshot.zoom` 恢复打开资料前的地图中心和缩放，并继续恢复移动端地图框位置、桌面页面滚动位置、焦点及选中状态。
- 资料视窗打开时记录 `mountainDialog` 历史状态；从资料视窗点击「在本页地图定位」后记录 `mountainMap` 状态。
- 新增 `popstate` 恢复逻辑：定位后按 Back 会重新打开刚才的山峰资料视窗；直接关闭、Escape 或遮罩关闭则保持即时关闭，不污染后续历史。
- `mountain-map-selection.test.ts` 新增 Back 回归测试，详情关闭及定位恢复断言改为验证原始中心；详情 contract 测试同步锁定 `snapshot.center` 恢复行为。

验证：山峰选择与资料行为测试 **22/22 passed**；山峰详情 contract 测试 **4/4 passed**；`git diff --check` 已通过。

## 2026-12-17 其他资料视窗主动审查与世界遗产返回修复

针对“山峰视窗只是一个例子”的反馈，主动扫描了地图详情、资料卡、照片灯箱、地图聚合面板、阅读设置及历史文章相关视窗。确认世界遗产 `.wh-detail-dialog` 存在同类问题：关闭时会将地图强制定位到选中遗产点，且详情视窗与定位后的地图没有浏览器历史状态。

本次补充修复 `src/heritage-map.ts`：
- 世界遗产详情打开时保存地图中心、缩放及页面滚动位置，并写入 `heritageDialog` history 状态。
- 详情关闭、Escape、关闭键和遮罩关闭恢复原地图视图；详情内“返回地图／地图定位”仍按用户主动选择定位到目标点，并写入 `heritageMap` 状态。
- 从主动定位后的地图按 Back 可重新打开原世界遗产详情；卸载页面时清理 `popstate` 监听。
- 名城目前是页面资料卡而非同类全屏详情视窗；照片灯箱仅负责照片关闭和焦点恢复，没有地图位置返回语义，已确认不应套用地图视窗逻辑。

世界遗产交互测试 **37/37 passed**；山峰与详情测试、照片灯箱测试 **73/73 passed**；atlas production build 已通过。
