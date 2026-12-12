# 2026 年 12 月 12 日工作報告：富士山影片專輯

## 今次完成的內容

今次更新將 spotnow 的富士山公開直播整理到首頁的現有「富士山」精選卡片內，沒有放進 47 個都道府縣選擇區。首頁不再另外顯示第二張富士山封面，減少重複內容。

紅圈位置的「富士山」卡片改用網站現有的 `/photos/seasons/fuji-summer.webp` 作為專輯封面。封面文字為「山中湖夏季富士山倒影」。

直播內容收納在富士山卡片本身的可展開內容。首頁預設只顯示一張富士山卡片，使用者直接按下富士山卡片後，才會看到完整直播列表。頁面不再另外放置第二個富士山標題或封面。

直播入口按香港繁體中文的觀景地區整理，共 14 個：

- 河口湖
- 新倉山・富士吉田
- 山中湖・忍野
- 精進湖・本栖湖
- 富士宮・富士市
- 遠眺富士山

每張直播卡片包括觀景地區、影片名稱、官方 YouTube 預覽縮圖，以及 `spotnow 直播` 外部連結。點擊後會在新分頁開啟 spotnow 公開頁面。網站沒有直接嵌入直播 iframe。

專輯內的 spotnow 直播頁及富士山主題頁都改用 Google 翻譯代理連結，預設參數為日文轉香港繁體中文（`ja` → `zh-TW`）。使用者按入後會直接看到繁體中文頁面，不需要再自行設定翻譯。

專輯亦保留「查看 spotnow 全部富士山直播」連結，指向：

<https://spotnow.net/theme/fuji>

## 縮圖資料處理

我逐一讀取 14 個 spotnow 直播頁，核對頁面的 `og:image`。這些預覽圖均指向官方 YouTube 圖片網域 `i.ytimg.com`，所以每張卡片在未播放前都可以先看到影片內容預覽。

縮圖採用延遲載入，並加入香港繁體中文替代文字。桌面版使用雙欄卡片排版，手機版會縮窄縮圖並保留影片名稱及地區資訊。

本次沒有把 spotnow 的 affiliate 或廣告連結加入網站。網站只保留直播頁及富士山主題頁入口。

## 香港繁體中文調整

spotnow 原頁面是日文。網站內的專輯標題、說明、地區名稱、影片名稱、按鈕及替代文字均改為香港繁體中文。

例如：

- 「富士山影片專輯」
- 「按觀景地區整理 spotnow 的公開富士山直播」
- 「查看 spotnow 全部富士山直播」
- 「箱根大觀山・蘆之湖富士山直播」

日本地名則保留正式地名寫法，例如河口湖、忍野八海、新倉山及富士吉田。

## Pages 路由修正

正式 Pages artifact 曾經驗證到 `/mountains` 回應 404。檢查後確認程式本身已有 mountains 路由，問題是當時使用的 Pages 建置產物未重新生成最新路由目錄。

重新使用根目錄的正式 Pages 建置流程後，已生成：

`dist/atlas/mountains/index.html`

重新驗證後，`/mountains` 已與其他 Pages 路由一樣正常回應 200。這次沒有移除或覆蓋日本百名山功能。

## 修改的程式檔案

- `atlas/src/fuji-video-album.ts`
  - 新增 14 個富士山直播資料。
  - 為每個直播加入官方 YouTube 預覽縮圖。
- `atlas/src/fuji-video-album.css`
  - 新增富士山專輯封面、直播卡片及縮圖排版。
  - 加入手機版響應式樣式。
- `atlas/src/featured-covers.ts`
  - 將富士山影片專輯嵌入現有富士山精選卡片。
  - 讓富士山卡片本身作為可展開入口，收納直播列表並移除重複的獨立封面。
  - 產生預設香港繁體中文的 spotnow 翻譯連結。
  - 產生縮圖、替代文字、外部新分頁連結及直播來源標籤。
- `atlas/tests/featured-covers.test.ts`
  - 驗證專輯嵌入富士山卡片、14 個直播入口、14 張縮圖及繁體中文連結。
- `atlas/tests/home-edition.test.ts`
  - 配合首頁現有專區數量更新測試預期。

## 驗證結果

- Atlas 全套測試：115 個測試檔，1,730 passed、1 skipped
- GitHub Pages 專項測試：11/11 passed
- 根目錄測試：24/24 passed
- Pages artifact 驗證：61 條路由及 1,248 個資源請求通過
- spotnow 繁體中文直播頁實測回應：HTTP 200
- `git diff --check`：通過
- GitHub Actions `Deploy site`：成功

## GitHub 提交及部署

- Commit：`b9c9b00 Add thumbnails to Fuji live video album`
- GitHub Actions：<https://github.com/cw91020251212/Japan-live-camera/actions/runs/48927365059>
- 網站：<https://cw91020251212.github.io/Japan-live-camera/atlas/>

這份報告供網站維護者、其他人工智能及日後的程式維護工作參考。之後如要更新富士山直播，只需在 `atlas/src/fuji-video-album.ts` 更新相應直播資料及縮圖，並重新執行 Atlas 測試和 Pages 驗證。
