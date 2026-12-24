# Atlas 網站效能診斷與修補交接文件

- 專案：`cw91020251212/Japan-live-camera`
- 網站：https://cw91020251212.github.io/Japan-live-camera/atlas/
- 百名山頁面：https://cw91020251212.github.io/Japan-live-camera/atlas/mountains/
- 分支：`main`
- 完成 commit：`136bbd377ec8b65c86a959769dc7e751ef1fffd3`
- 日期：2026-12-24
- 文件用途：讓後續人工智能可以直接理解問題成因、已做修改、測試證據、部署狀態及未完成工作。

## 先讀這一節

本次已完成並上線的是低風險效能 patch。不要先假設需要重寫網站，也不要移除百名山內容或研究圖片。

已處理三個主要問題：

1. 約 680 KB 的百名山研究 JSON 不再於百名山頁面初始載入。
2. 非首屏的百名山 YouTube 封面改為接近視窗時才載入。
3. LIVE CAM 圖片輪詢加入 in-flight gate，避免慢網絡時重疊請求。

主圖索引 `mountain-photos.json` 約 48 KB 仍然同步載入。這是刻意保留的折衷，因為 popup、選峰後主圖及現有測試都需要立即取得主圖資料。

## 原因定位

### 百名山研究內容造成初始 JavaScript 負擔

`atlas/src/mountain-map.ts` 原本 eager import 以下資料：

- `mountain-enrichment.json`，約 680,010 bytes
- `mountain-enrichment-view.ts`
- `mountain-photos.json`

其中研究資料包含 100 座山的介紹、路線、山屋、來源及 198 張研究相片 metadata。原本所有資料會跟隨百名山地圖程式進入初始載入流程。

前次公開網站基準：

- 百名山初始 transfer／encoded 約 512,895 bytes
- 初始 DOM nodes 約 1,740
- 初始圖片元素 7 個，實際有 src 的 6 個
- `mountain-data` chunk transfer 約 182,202 bytes
- 建置後百名山相關大型 chunk 約 658,599 bytes

程式碼審查及建置結果顯示，198 張研究相片並非初始全部下載。主要問題是研究 JSON 及 renderer 的初始 JavaScript／JSON 負擔，而不是把全部相片一次插入 DOM。

### YouTube 封面過早載入

前次百名山頁面初始會請求 4 張 YouTube 封面，影片 ID 包括：

- `wlvH7Y_-ETU`
- `QiIlCIpYHcw`
- `WhUFqOpC1mE`
- `FR5Bdz647NA`

實測合計約 150 KB。這些影片封面位於首屏以外，沒有必要在頁面初始階段全部請求。

### LIVE CAM 圖片可能重疊更新

`atlas/src/map-page.ts` 約 1168–1265 行負責相機圖片建立、輪詢及 visibility cleanup。原本 interval 到期後會清除 src 再重新設定圖片 URL，但沒有記錄上一個圖片請求是否仍在進行。

在慢網絡或來源站長時間沒有回應時，interval 可能再次觸發，造成多個圖片請求及解碼工作重疊。這會增加網絡、記憶體及主執行緒負擔，也可能令畫面看似停止。

## 已修改檔案

### `atlas/src/mountain-map.ts`

已移除 eager import：

```ts
import mountainEnrichmentData from './mountain-enrichment.json';
import {
  renderMountainEnrichmentMarkup,
  renderMountainPhotoGallery,
  type MountainEnrichment,
  type MountainGalleryPhoto,
} from './mountain-enrichment-view';
```

改為快取一次的 dynamic import：

```ts
let mountainDetailDataPromise: Promise<{
  enrichment: Record<string, unknown>;
  render: typeof import('./mountain-enrichment-view');
}> | undefined;
```

只有選取山峰後，才載入：

- `mountain-enrichment.json`
- `mountain-enrichment-view`

詳細資料在等待時顯示：

```text
正在載入山岳資料與實景相片…
```

非同步完成後以 `target.dataset.mountainId` 比對目前山峰。快速切換山峰時，舊 Promise 結果不會覆寫新內容。

研究資料失敗時顯示：

```text
山岳資料暫時未能載入；基本位置及登山連結仍可使用。
```

`mountain-photos.json` 仍同步載入，保留 popup 主圖、選峰主圖、授權文字及照片燈箱的立即行為。

### `atlas/src/youtube-thumbnail.ts`

`createStaticYoutubeThumbnail()` 新增可選參數：

```ts
createStaticYoutubeThumbnail(
  id,
  title,
  size = 'detail',
  deferUntilVisible = false,
)
```

百名山故事影片呼叫改為：

```ts
createStaticYoutubeThumbnail(id, title, 'detail', true)
```

底層沿用既有 IntersectionObserver 及約 240px root margin，不需要另建 observer。

### `atlas/src/map-page.ts`

LIVE CAM image 加入：

```ts
image.loading = 'eager';
image.decoding = 'async';
```

每個相機圖片增加：

```ts
let refreshInFlight = true;
```

`reloadImage()` 進入時，如果已有請求，直接返回：

```ts
if (disposed || refreshInFlight || ...) return;
refreshInFlight = true;
```

`load` 和 `error` 會清除 gate。頁面隱藏、drawer 開啟、card 關閉及 cleanup 也會清除 gate 並移除圖片 src。

原有的以下行為全部保留：

- 載入中提示
- 最後更新時間
- 載入失敗提示
- 原站 fallback
- `visibilitychange` 暫停
- timer cleanup

## 建置產物及量化結果

修改後正式 atlas build 的主要結果：

| 資產 | 修改後大小 | 行為 |
|---|---:|---|
| `mountain-map` | 約 56.20 KB | 百名山主程式，初始使用 |
| `mountain-data` | 約 88.06 KB | 山峰目錄資料 |
| `mountain-enrichment-view` | 約 3.43 KB | 研究內容 renderer，按需載入 |
| `mountain-enrichment` | 約 571.50 KB | 研究 JSON，選峰後才載入 |
| `mountain-enrichment` gzip | 約 159.39 KB | 選峰後傳輸 |

Bundle budget 共檢查 131 個 JS/CSS 資產。以下 warning 仍存在：

- `mascot-directory` 約 1,143 KiB
- `maplibre-gl` 約 1,034.6 KiB
- `mountain-enrichment` 約 558.1 KiB
- `camera-geography` 約 547 KiB

`mountain-enrichment` 的 warning 不再代表初始百名山載入負擔，因為它已經是 dynamic chunk。

前次公開首頁基準：

- 約 29 個資源請求
- transfer 約 1,160,668 bytes
- DOM 圖片 23 張
- DOMContentLoaded 約 525 ms
- load 約 1,103 ms
- 最大資源包括 `hero-honcho.webp` 約 313,728 bytes、`hero-shinjuku.webp` 約 292,628 bytes、`photos/seasons/fuji-spring.webp` 約 218,608 bytes、`catalog.json` 約 94,305 bytes

修改後目前有建置 bundle 對照，但沒有取得完全相同瀏覽器、網絡、CPU 條件下的公開網站前後 Performance API 對照。因此以下數據仍是 N/A：

- 修改後公開站真實瀏覽器 transfer bytes
- 修改後公開站 JS execution time
- 修改後公開站 heap memory
- 修改後公開站低端手機 LCP／INP

不要把 bundle minified size 直接寫成瀏覽器實際 transfer 或記憶體節省。

## 測試證據

本地已通過：

```text
根專案 npm test                 45/45
atlas npm run test:core         201/201
atlas npm run build             成功
root npm run build              成功
atlas npm run analyze:bundle    成功
 git diff --check               通過
```

GitHub Actions run：

- Run ID：`51550364760`
- Build：成功
- Content tests：成功
- Deploy：成功
- URL：https://github.com/cw91020251212/Japan-live-camera/actions/runs/51550364760

部署後 HTTP 檢查：

- 首頁 HTTP `200`
- `/atlas/mountains/` HTTP `200`
- Pages `cache-control: max-age=600`
- `/mountains/` HTML 已引用新的 `mountain-map` bundle
- Pages 產物保留 101 張百名山主圖資產
- `mountain-enrichment.json` 仍包含 198 個研究相片 metadata

## 回歸範圍

現有核心測試覆蓋並通過：

- 百名山目錄選峰
- 地圖 marker 選峰
- 詳細資料及授權文字
- 照片燈箱
- 地圖定位
- 瀏覽器 Back 行為
- 手機版地圖定位及返回
- 相機切換
- 相機載入、錯誤及 fallback
- 背景頁面暫停更新
- 地圖生命週期及 cleanup
- 名城、溫泉、文化遺產及其他 atlas 地圖專題

## 極端情境狀態

### 已由程式碼及自動測試覆蓋

- 慢網絡時研究資料有載入中狀態。
- 研究資料載入失敗時仍保留基本位置及外部連結。
- 快速切換山峰時舊 Promise 不會覆寫新資料。
- YouTube 封面不在視窗附近時不會提前載入。
- 相機圖片未完成前不會開始下一次刷新。
- 相機圖片失敗時保留錯誤及原站 fallback。
- 頁面進入背景時暫停圖片連線。
- component cleanup 時清除 timer 及 listener。
- 研究圖片數量增加不會令主頁同步建立全部研究圖片 DOM。

### 尚未完成的人工瀏覽器壓力測試

以下項目沒有在本次環境取得完整真實瀏覽器數據：

- Chrome Slow 4G 加 CPU 4x slowdown。
- 低記憶體手機長時間開啟。
- 中途切斷圖片來源後恢復網絡。
- 連續數小時相機頁面穩定性。
- 低端 Android 真機的 heap 及 INP。

後續如果要做，應使用相同 URL、相同瀏覽器版本及相同節流設定，記錄：

- `performance.getEntriesByType('resource')`
- `performance.timing` 或 Navigation Timing
- DOM node count
- DOM image count
- `performance.memory.usedJSHeapSize`（可用時）
- Network request count
- LCP、INP、CLS

## 回退方法

本次 patch 是單一 commit，可用以下方式回退：

```bash
git revert 136bbd377ec8b65c86a959769dc7e751ef1fffd3
git push origin main
```

不要直接 reset 遠端 `main`。這樣會保留 GitHub Actions 歷史及後續提交。

## 後續工作排序

### 立即應做

目前已完成：

1. 研究資料按需載入。
2. 非首屏 YouTube poster 延遲載入。
3. 相機更新防止請求重疊。
4. 保留載入中、錯誤、暫停及最後更新狀態。
5. 通過本地及 GitHub Actions 驗證。

### 建議跟進

1. 用 Chrome DevTools Slow 4G 加 CPU 4x slowdown 重新量測公開站。
2. 評估相機圖片 timeout 及有限退避重試。
3. 個別檢查 `camera-geography`、`mascot-directory` 及 MapLibre 的既有大型 chunk。

### 可選進階優化

1. 為研究圖片產生 responsive `srcset`。
2. 產生研究圖片 WebP 或 AVIF 縮圖。
3. 將研究 JSON 由單一 100 山 chunk 再拆成每山或每區域 chunk。
4. 建立 Lighthouse CI 或 RUM，長期追蹤 LCP、INP、CLS、JS heap 及圖片傳輸量。

## 後續 AI 接手規則

後續人工智能處理本網站時，應先讀本文件及以下檔案：

- `atlas/src/mountain-map.ts`
- `atlas/src/mountain-enrichment-view.ts`
- `atlas/src/map-page.ts`
- `atlas/src/youtube-thumbnail.ts`
- `atlas/tests/mountain-map-selection.test.ts`
- `atlas/tests/mountain-enrichment.test.ts`
- `.github/workflows/deploy-pages.yml`

修改前先執行：

```bash
git status --short
npm test
npm --prefix atlas run test:core
```

修改後至少執行：

```bash
git diff --check
npm test
npm --prefix atlas run test:core
npm run build
npm --prefix atlas run analyze:bundle
```

只有確認研究內容、198 張研究相片 metadata、相機功能、手機版及桌面版均保留後，才可以提交及推送。
