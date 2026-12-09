# 長野縣松本城示範照片

採用 Wikimedia Commons 的「松本城天守２.jpg」，補充長野縣 `/places/20` 的典型地標照片。檔案描述的完整題名為「快晴の日の松本城天守２（2024年9月1日）」。拍攝日期為 2024 年 9 月 1 日，來源欄為作者自攝的 Own work。[1]

## 作者、原作與授權

檔案摘要的作者欄是 **Hiroaki Kikuchi**，本專案署名採用此姓名。上傳者為 **Torajiro**，Commons 結構化資料的作者字串也列為 Torajiro；兩種欄位在此分別記錄，不將上傳帳號替代摘要作者。[1]

[原作檔案頁](https://commons.wikimedia.org/wiki/File:%E6%9D%BE%E6%9C%AC%E5%9F%8E%E5%A4%A9%E5%AE%88%EF%BC%92.jpg)的 Licensing 區塊明確將這張照片公開為 **CC0 1.0 Universal Public Domain Dedication**。這是照片本身的標示，不是頁尾對 Commons 結構化資料的通用 CC0 聲明。[1] [Creative Commons 官方授權頁](https://creativecommons.org/publicdomain/zero/1.0/)允許複製、修改、分發與商業使用，無須另行請求許可；使用時不應暗示作者背書。[2]

核對日期為 2026 年 12 月 9 日。核對的[檔案頁固定版本](https://commons.wikimedia.org/w/index.php?title=File:%E6%9D%BE%E6%9C%AC%E5%9F%8E%E5%A4%A9%E5%AE%88%EF%BC%92.jpg&oldid=1030177321)為 `oldid=1030177321`。檔案歷史顯示原圖版本於 2024 年 9 月 5 日 01:07 上傳，尺寸為 1,024×768，標示大小 298 KB。原圖未下載。[1]

## 地點與畫面

照片是日本長野縣松本市的松本城天守及朱紅色埋橋。Commons 將其分類為從西北方望向天守與埋橋的景觀，另列於「September 2024 in Nagano prefecture」。[1] 松本城官方交通頁列所在地為松本市丸之內 4-1，並標示 Matsumoto-shi, Nagano, Japan。[3] 轉檔後已目視檢查，畫面保留天守、紅橋及護城河。

## 縮圖與轉檔

只下載檔案頁提供的 [Wikimedia 960px JPEG thumbnail](https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4e/%E6%9D%BE%E6%9C%AC%E5%9F%8E%E5%A4%A9%E5%AE%88%EF%BC%92.jpg/960px-%E6%9D%BE%E6%9C%AC%E5%9F%8E%E5%A4%A9%E5%AE%88%EF%BC%92.jpg)，實際收到 960×720、196,346 bytes 的 JPEG。未下載大原圖，未使用 JNTO 或松本城官網照片。

使用 Pillow 進行 EXIF 方向校正、RGB 轉換與 LANCZOS 等比例縮小。輸出為 `public/photos/prefectures/nagano-landmark.webp`，尺寸 **800×600**，保留 4:3 完整畫面，不裁切、不加字、不作生成式修改。WebP 使用有損 quality 70、method 6，檔案為 **73,758 bytes**，低於 80,000 bytes。

`src/nagano-photo.ts` 匯出 `NAGANO_PHOTO`，包含網站圖片路徑、中文替代文字、简短署名、Commons 原作頁連結與 CC0 1.0 授權連結。此照片是補充指定示範，不改動既有圖庫或人物資料。

## References

[1]: https://commons.wikimedia.org/wiki/File:%E6%9D%BE%E6%9C%AC%E5%9F%8E%E5%A4%A9%E5%AE%88%EF%BC%92.jpg "Wikimedia Commons：松本城天守２.jpg，作者與照片 CC0 1.0 授權"
[2]: https://creativecommons.org/publicdomain/zero/1.0/deed.en "Creative Commons：CC0 1.0 Universal 官方說明"
[3]: https://www.matsumoto-castle.jp/eng/access "國寶松本城官方交通頁：松本市丸之內 4-1，長野縣"
