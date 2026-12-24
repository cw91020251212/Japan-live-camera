# 百名山研究相片：responsive variants

198 張研究照片的 WebP master 與原始作者、來源、授權及修改說明均保留。build 會由 master 重新產生 AVIF、WebP 和 JPEG variants；圖庫以 `<picture>` 按畫面尺寸選檔，點擊照片仍會開啟原有 WebP master 燈箱。

## 重建與檢查

在 Atlas 目錄先安裝固定版本，再執行生成器：

```sh
python3 -m pip install pillow==12.3.0
npm run photos:build
```

Pages build 會在 TypeScript 檢查及 Vite 複製 `public` 前自動重建，因此乾淨 checkout 不依賴預先提交的二進位縮圖。生成檔放在 `public/photos/mountains/research/variants/`，由 `.gitignore` 排除；原始 masters 不會覆寫。逐張輸出、編碼器版本、來源授權 metadata、尺寸、bytes 和 SHA-256 都記錄於 `variants/manifest.json`。`src/mountain-photo-variant-widths.json` 是 renderer 用的窄索引，只列每張照片實際存在的寬度，較小原圖不會被放大。

生成器先確認 metadata/master 一一對應，並對含透明度、嵌入 ICC、EXIF、XMP 或 IPTC 的 master 明確失敗。固定品質為 AVIF Q55／speed 6／4:2:0、WebP Q85／method 6、JPEG Q85／4:2:0；縮圖使用 Lanczos。正式參數以 20 張最大／一般照片的 Pillow 12.3.0 encoder 比較及山脊、林地、雪山細節抽查選定。

```sh
python3 -m unittest discover -s tests -p 'test_*.py'
npm run test:content
```

單元測試覆蓋同一 runner 重建 bytes/manifest 一致、來源及授權字串原樣保留、寬度索引不放大，以及透明度／profile／EXIF fail-fast。
