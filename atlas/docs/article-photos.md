# 地方文章及景點的內文圖片

地方文章對應 `data/local-guides.json` 內同縣的完整標題。景點對應 `data/prefecture-sights.json` 的同縣景點名。`data/sight-photos.json` 重用原站已有的圖片；`data/article-photos.json` 收錄其餘新圖及每件作品的使用依據。人物肖像沿用 `data/extra-photos.json` 和 `data/person-portraits.json`。館舍、紀念物及純文字的外部照片連結均不計為本人肖像。

新加入的文章圖片放在 `public/photos/`。每筆記錄保留原作者、作品頁、使用條款、圖說、替代文字和實際圖像尺寸。逐案核准的官方素材僅可依原條款使用，沒有因本網站公開原始碼而授權第三方複製。`rights.evidence` 是供編輯查閱的依據，不顯示在讀者頁面。需要在圖片旁保留的字樣放入 `rights.creditLine`；其餘出處可由圖說展開。

北海道觀光機構提供的圖片僅限本旅遊網站作為頁面的一部分展示，不作可下載、複製或轉發的素材。埼玉縣的指定吉祥物插圖以免費非營利網頁用途原樣展示，保留規定署名。若網站用途改變，須重新檢查角色授權。其他角色不能以攝影者同意取代角色權利人的同意。

人物與運動員的 CC BY／CC BY-SA 肖像按原作署名並連到相應版本的條款。地方文章的其他新圖分別記錄公有領域、CC0 或權利人明文給予的網站刊載許可。資料格式支援署名授權，並不代表每件候選作品都已獲本站選用。

`tests/article-photos-data.test.ts` 逐件核對正式資料和本地圖片檔，需要 Python 3 及 Pillow。單元測試不能取代上線驗收：在正式子目錄開啟文章，展開分類後才檢查縮放、實際解碼、圖說及圖片出處。

北海道、宮崎及京都部分原圖只供網站內文展示，並未隨 Git 原始碼分發。可用 `node scripts/prepare-article-photos.mjs` 取得 `data/article-photo-origins.json` 指定的原作，核對位元組後才執行測試；Pages 建置會執行同一步驟。
