# 47 縣景點資料

`getPrefectureSights(code)` 使用 JIS 兩位數縣碼，回傳每縣兩項具名景點。每項只有名稱、一句原創繁中特色、官方連結及來源名稱。資料共 47 縣、94 項；長野固定為善光寺與松本城。

## 重現匯入

在專案根目錄執行 `python3 scripts/import-prefecture-sights.py`。需要 Python 3、`requests` 與 `beautifulsoup4`。程式從 JNTO 繁中目的地入口的實際連結發現 47 縣頁，以同一 `.mod-image-gallery` 景點卡結構擷取候選。HTTP 抓取最多並行 5 件，包含三次重試及 SHA-256 URL 快取；整頁 HTML 只保存在 `/tmp/machi-jnto-sights-cache/`。

JNTO 在此抓取環境會將不帶參數的 `/tw/` URL 轉向英文。已實測 `?language=tw` 保留繁中，因此所有使用者可點擊連結均採用回應的繁中 URL。程式不猜測景點 slug 或編號。

`data/prefecture-sights-editorial.json` 是人工選取及原創短句的固定輸入；每項保留實際頁標題名稱與少量支持摘錄。更新時，程式重新核對 URL 確曾出現在縣頁或已記錄的延伸頁、HTTP 成功、標題及內容匹配。縣歸屬以景點頁的縣級麵包屑及縣頁卡片關係驗證，未使用網站偶有錯置的市級麵包屑。正式來源檔不收錄整篇官方文案。

## 已選資料與例外

[精簡縣頁與選取連結](./prefecture-sights-inventory.json) 記錄每縣的目的地標題、官方 URL 及兩項已選連結。[逐項來源證據](./prefecture-sights-sources.json) 記錄 HTTP 狀態、實際抓取 URL、頁標題及少量原文摘錄。[應用資料](../data/prefecture-sights.json) 不含官方摘錄，只含精短原創特色。

善光寺使用縣頁景點卡直接連結的 [JNTO 善光寺細頁](https://www.japan.travel/tw/spot/1338/?language=tw)，短句說明山門二樓觀景。松本城由 [JNTO 松本地區頁](https://www.japan.travel/tw/destinations/hokuriku-shinetsu/nagano/matsumoto-and-around/?language=tw) 的實際連結取得 [JNTO 松本城細頁](https://www.japan.travel/tw/spot/1356/?language=tw)，短句說明黑色五重六層天守與北阿爾卑斯山背景。[1] [2]

大洲城為唯一非專屬景點標題的例外：使用 [JNTO 大洲市景點頁](https://www.japan.travel/tw/spot/242/?language=tw) 中「巧致城堡，驚人景色」及木造重建介紹。該頁原本連到城堡住宿頁的 href 含空白，實際回傳 HTTP 404；沒有自行刪除空白或拼猜替代網址。原本候選內子座的官方頁標示耐震工程暫停開放至 2029 年，因此改採大洲城的可證實介紹。[3]

檢查可執行 `npx vitest run tests/prefecture-sights.test.ts`。離線測試檢查 47 縣與兩處景點、資料欄位、繁中網址、來源與選取清單匹配、長野兩項獨立細頁及回傳資料不可變；重跑匯入則重新查核網站內容。快取存在時重跑不會發出相同 HTTP 請求；刪除快取可強制更新。

## References

[1]: https://www.japan.travel/tw/spot/1338/?language=tw "JNTO 善光寺"
[2]: https://www.japan.travel/tw/spot/1356/?language=tw "JNTO 松本城"
[3]: https://www.japan.travel/tw/spot/242/?language=tw "JNTO 大洲市與大洲城介紹"
