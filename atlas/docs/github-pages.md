# 手動部署至 GitHub Pages

這個版本可部署在 `https://帳號.github.io/儲存庫/`、使用者網站根目錄 `/`，也可放在既有 Pages 網站的子目錄，例如 `/Japan-live-camera/atlas/`。網站是靜態 Vite SPA；正式版不需要 Manus、API 金鑰或常駐 Node.js 伺服器。

## 在 GitHub 執行部署

1. 將程式碼與 `.github/workflows/github-pages.yml` 放進你要發布的儲存庫。工作流程檔案須先存在於預設分支，才能從 Actions 使用手動觸發。
2. 打開儲存庫的 **Settings → Pages**。在 **Build and deployment → Source** 選 **GitHub Actions**。不要選「Deploy from a branch」。這是 GitHub 官方自訂工作流程的設定方式。[1]
3. 打開 **Actions → Deploy GitHub Pages (manual) → Run workflow**，選擇要部署的分支。
4. 一般部署將 `base_path` 留白。工作流程會從 Pages 設定取得基底，例如 `/machiatlas/`；使用者或組織網站及設定在根目錄的自訂網域會使用 `/`。若要部署在子目錄，可填 `/Japan-live-camera/atlas/`。基底必須是設定中 Pages 網站的根路徑或其子路徑，並以 `/` 開頭及結尾。
5. 按 **Run workflow**。等待 `build` 與 `deploy` 完成，再開啟部署工作顯示的網站 URL。子目錄部署需要在網站 URL 後加上子目錄，例如 `atlas/`。

此工作流程只有 `workflow_dispatch`。提交、推送及 pull request 不會自動部署。發布採用官方的 `configure-pages@v5`、`upload-pages-artifact@v4` 與 `deploy-pages@v4`；部署工作依賴建置完成，並使用 `github-pages` 環境及 `pages: write`、`id-token: write` 權限。[2] [3] 若環境有審核或分支保護規則，須先獲准才能完成部署。

**注意：工作流程發布的是整個 Pages 站點產物，不會保留既有站點的其他檔案。** 如果既有網站仍要保留，請把下節的建置產物放進既有發布來源的 `atlas/`，或在既有工作流程中先組合完整站點，再上傳一份共同 artifact。不要直接用本工作流程取代既有網站。

## 本機建置與驗證

首次使用先執行 `npm ci`。以下命令只做本機建置與測試，不會提交、推送或發布。

專案網站，例如 `/machiatlas/`：

```bash
npm run test:pages
npm run build:pages -- --base /machiatlas/
npm run verify:pages -- --base /machiatlas/ --dir dist-pages
```

使用者網站或網域根目錄：

```bash
npm run build:pages -- --base / --outDir /tmp/machiatlas-pages-root
npm run verify:pages -- --base / --dir /tmp/machiatlas-pages-root
```

既有 `/Japan-live-camera/` 網站的 `atlas/` 子目錄：

```bash
npm run build:pages -- --base /Japan-live-camera/atlas/ --outDir /tmp/machiatlas-pages-atlas
npm run verify:pages -- --base /Japan-live-camera/atlas/ --dir /tmp/machiatlas-pages-atlas
```

第三種建置的輸出內容必須放在既有 Pages 發布來源的 `atlas/`，不是放在發布來源的根目錄。若用獨立 Actions artifact，結構應是 `atlas/index.html`、`atlas/assets/` 和 `atlas/photos/`。已提供的工作流程會自動依 Pages 根路徑與 `base_path` 的差值建立這個目錄。

`build:pages` 預設輸出至 `dist-pages/`，也接受 `PAGES_BASE_PATH` 環境變數；`--base` 的優先順序較高。指定輸出目錄會清除該目錄中的舊產物，請勿使用需要保留內容的既有站點目錄作為 `--outDir`。

`verify:pages` 啟動暫時的 localhost HTTP 伺服器，驗證首頁、所有既有路由、照片授權頁、目錄 JSON、字型、照片、SVG、行政邊界及 CSS／HTML 引用，再關閉伺服器。輸出的 localhost URL 是該次驗證的位置，腳本結束後不再提供服務。它不使用瀏覽器或 Playwright，不測試外部直播是否在線。

若要自行開啟產物，請在父目錄建立與 URL 相同的資料夾後使用靜態伺服器。以巢狀路徑為例：

```bash
mkdir -p /tmp/machiatlas-pages-host/Japan-live-camera/atlas
cp -a /tmp/machiatlas-pages-atlas/. /tmp/machiatlas-pages-host/Japan-live-camera/atlas/
python3 -m http.server 4173 --directory /tmp/machiatlas-pages-host
```

首頁為 `http://localhost:4173/Japan-live-camera/atlas/`。可直接打開 `http://localhost:4173/Japan-live-camera/atlas/map/all?pref=13&camera=demo#main`，或 `http://localhost:4173/Japan-live-camera/atlas/places/13/?area=kanto#main`。一般靜態伺服器會為資料夾路徑補上尾端 `/`；查詢仍保留，fragment 由瀏覽器處理。

## 路由與本地檔案如何處理

Pages 建置會依既有資料產生 `prefecture-map/index.html`、各區域的 `map/區域/index.html`、`map/all/index.html` 與 47 個 `places/代碼/index.html`。它們載入同一個 SPA。路由解析只移除部署基底，不會把查詢或 fragment 塞進其他參數，也不使用 hash router。因此既有 `pref`、`camera`、`area`、`find` 與 `#regions` 深層連結仍使用原本形式。

`src/pages-path.ts` 在執行時處理路由基底。`scripts/pages-plugin.ts` 只在建置時改寫 `src/` 中的本地 URL 字串、動態 template 前段、HTML 屬性及 JS 內的 CSS URL，不修改元件來源檔案，也不攔截瀏覽器全域 API。CSS 的字型與照片 URL 由 Vite 處理；CSS 中的本地 `href` 選擇器也會跟隨部署路徑。一般 `npm run dev` 和根目錄 `npm run build` 保持原本行為。

新增 `/photos/extra-FOO.webp` 或 `/images/...` 的字串與動態 URL 會跟隨基底；`public/` 的其他根目錄項目也會自動加入本地 URL 清單。外部 `https:` 網址、`//` CDN URL、原站 `/watch` 等路徑檢查，以及字串 `split`／`join` 與 `startsWith` 等驗證呼叫不會加上基底。

`data/extra-photos.json` 的 `/photos/...` 是原始驗證資料，不由插件改寫；照片元件必須在設定 `image.src` 時使用 `import.meta.env.BASE_URL + photo.url.slice(1)`。專用 jsdom 測試以巢狀正式版等效設定驗證這個行為，並拒絕含 `../` 的照片路徑。

## 限制與排查

每個 Pages artifact 對應一個已知基底；若搬到另一個路徑，需要重新建置。新增應用路由時，也要更新 `pagesRoutes()`，才能在靜態主機直接開啟該路由。新增全新本地根路徑時，放進 `public/` 或加入插件的本地清單。

建置只提供客戶端畫面，不是伺服器端預先渲染。未知路由的 `404.html` 載入 SPA 的「找不到這個地方」畫面，但 HTTP 狀態仍為 404。子目錄合併至既有網站時，GitHub Pages 使用站點根目錄的 `404.html`；可自行決定是否以本應用的版本取代既有 404。已產生的有效路由不依賴 404 fallback。

從 API 或第三方 JSON 新取得的本地 URL 不會自動改寫；應在使用它的 URL 邊界加上基底，保持原始資料驗證不變。不要對已包含基底的 URL 再拼接 `BASE_URL`。

若首頁出現，但圖片或 `catalog.json` 為 404，先核對建置 `--base` 與實際發布目錄一致；巢狀部署尤其要確認 `atlas/` 內有完整產物。若部署工作未開始，檢查 Actions 的錯誤訊息、Pages 的 Source 設定及 `github-pages` 環境保護規則。

直播、影片封面與外部地圖服務仍依賴其提供者及網路。登入、CORS、地區限制或來源停機，不由 GitHub Pages 解決。

## References

[1]: https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site "GitHub Docs — Configuring a publishing source for your GitHub Pages site"
[2]: https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages "GitHub Docs — Using custom workflows with GitHub Pages"
[3]: https://docs.github.com/zh/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages "GitHub Docs — 將自訂工作流程與 GitHub Pages 配合使用"

## 分享與書籤圖示

正式站網址定義於 `src/public-site.ts`。發佈至其他網域時，請先更新該地址（頁首分享掣亦使用它），並在建置環境設定 `PAGES_PUBLIC_ORIGIN=https://你的網域`；路徑仍由 `--base` 指定。`scripts/social-preview.ts` 會把各路徑的絕對分享網址、網站名稱及富士山 JPEG 寫入首個 HTML 回應，毋須執行 JavaScript。未宣告公開網址的其他測試路徑不會產生指向正式站的分享標籤。

官網原圖 `public/share/fuji-v1.jpg`、圖示 `public/icons/` 和 `public/site.webmanifest` 一併由 GitHub Pages 提供。更換圖像內容建議改檔名並同步修改標籤和測試，以免沿用社交服務的舊快取。請用公開網址而非儲存庫或預覽網址測試；在 WhatsApp 把連結貼到訊息欄，等候預覽，不必送出。

技術對照：[Meta：WhatsApp 連結預覽](https://developers.facebook.com/documentation/business-messaging/whatsapp/link-previews)、[Apple：主畫面書籤圖示](https://developer.apple.com/library/archive/documentation/AppleApplications/Reference/SafariWebContent/ConfiguringWebApplications/ConfiguringWebApplications.html)。

### YouTube 封面在預覽正常、正式站卻顯示「暫無封面」

建置器只可為本地網址的**開頭**加上 Pages 子目錄。不要把模板字串插值後的 `/` 認作新網址：`https://i.ytimg.com/vi/${id}/${size}.jpg` 兩個參數之間永遠只有 `/`。舊版曾在這裏插入 `/Japan-live-camera/atlas/`，令可用封面回傳 404。這也會令手機相簿的 `01/14` 混入目錄名。

除了 `verify:pages` 檢查本地檔案，部署後請開正式首頁，捲到「幾個街頭片刻」。在瀏覽器 Network 看三張封面的實際網址，再點其中一張進入鏡頭詳情；確認縮圖及詳情圖均能解碼（`naturalWidth > 120`），不要只檢查檔案存在。若某張影片的兩種官方封面本身都無法取得，應保留「暫無封面」，不要用其他景點的相冒充該鏡頭。

公開儲存庫的 `Deploy site` 把上傳和部署拆為 `build` 及 `deploy`（`needs: build`）；主分支、手動發佈和鏡頭刷新後的觸發規則不變。`build` 上傳合併產物後，會執行 `atlas` 的 `test:pages`。若只有 `deploy` 報找不到已上傳的 `github-pages`，先核對同次 run 的產物、名稱和到期狀態。保留成功的 `build`，只重跑失敗的 `deploy`，不重複上傳。見 [GitHub 官方工作流程](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)及[上傳後暫時讀不到產物的案例](https://github.com/actions/deploy-pages/issues/451)。

### Android Chrome 安裝與捷徑

`public/site.webmanifest` 的 `display` 應為 `standalone`。先前的 `browser` 只指定分頁顯示，不符合 Chrome 的 PWA 安裝推廣條件。`start_url`、`scope` 保持 `./`，讓 App 從本站子目錄開啟。略去 `id`，讓瀏覽器以完整起始網址識別本站。不可將 `id` 設為 `./`：它相對於網域根目錄解析，會和同一帳戶其他站點共用身份（[manifest ID 規則](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Manifest/Reference/id)）。原 192 及 512 像素富士山圖示保留。此改動不提供離線直播，也不需要攔截或快取影片。部署後用瀏覽器的安裝診斷查正式網址，另由用戶在 Android Chrome 選單驗證實機安裝。參考：[Chrome 安裝條件](https://web.dev/articles/install-criteria)、[Chrome 選單安裝與 service worker](https://developer.chrome.com/blog/update-install-criteria)。
