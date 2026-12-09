# 日本公開鏡頭與日本在望

[日本在望：風景相、景點與 LIVE CAM](https://cw91020251212.github.io/Japan-live-camera/atlas/) 涵蓋 47 個都道府縣。點選地方可找旅遊官網、查看實景相片，或開啟該縣的鏡頭地圖。[原有鏡頭首頁](https://cw91020251212.github.io/Japan-live-camera/) 和舊的鏡頭書籤繼續使用。

新版網站完整原始碼在 [`atlas/`](atlas/)，風景相保存在 [`atlas/public/photos/`](atlas/public/photos/)。新增作品的作者、授權及原作網址收錄在[照片清單](atlas/data/extra-photos.json)；舊相片按各自原有授權使用。即時鏡頭仍由提供者播放，沒有將直播影像存放在 GitHub。

## 如何更新

根目錄與 `atlas/` 是兩個獨立的前端專案。使用 Node.js 22，在儲存庫根目錄執行 `npm ci` 及 `npm run build`。此命令會把兩站建置至 `dist/`（舊站）和 `dist/atlas/`（新站）；要在其他儲存庫部署，請更改 `package.json` 的 `--base` 路徑。

`.github/workflows/deploy-pages.yml` 沿用原有 GitHub Pages 部署。推送到 `main` 後，GitHub Actions 會測試、建置並發佈兩站。原有鏡頭目錄定時更新工作不變；新站自己的鏡頭資料及更新方式見 [`atlas/README.md`](atlas/README.md)。
