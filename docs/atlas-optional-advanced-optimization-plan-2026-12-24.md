# Atlas 可選進階效能優化實作規格

- 專案：`cw91020251212/Japan-live-camera`
- 網站：https://cw91020251212.github.io/Japan-live-camera/atlas/
- 百名山頁面：https://cw91020251212.github.io/Japan-live-camera/atlas/mountains/
- 基準 commit：`27a9415`
- 前一個效能修補 commit：`136bbd3`
- 文件用途：交給另一位工程師或人工智能實作進階優化。
- 本文件不是已完成的修改清單。開始工作前，先確認工作樹及目前遠端 `main` 沒有新變更。

## 實作規則

這一輪的目標是降低圖片傳輸量、縮短研究資料按需載入時間、拆分既有大型 JavaScript chunk，並建立可重複的效能量測。不得刪除白明山／百名山內容、198 張研究相片、相機功能、既有版面或錯誤處理。

所有修改必須保持小步、可獨立回退。每一項優化完成後，先執行測試及 build，再開始下一項。不要一次重寫圖片系統、路由系統及資料格式。

進階優化開始前先執行：

```bash
git status --short
git log -3 --oneline
npm test
npm --prefix atlas run test:core
npm run build
npm --prefix atlas run analyze:bundle
```

如果目前遠端版本已經不同，先記錄新的 commit SHA，並重新建立基準，不要直接套用本文件的舊數字。

## 目前已知基準

目前已完成的低風險 patch 將百名山研究資料改為按需載入，並為相機圖片加入防重疊刷新。不要重做這兩項，除非先證明現有實作有回歸問題。

目前正式 build 的主要資產約為：

| 資產 | 約束及現況 |
|---|---:|
| `mountain-map` | 約 56 KB，初始使用 |
| `mountain-data` | 約 88 KB，初始使用 |
| `mountain-enrichment-view` | 約 3.4 KB，按需載入 |
| `mountain-enrichment` | 約 571.5 KB，選山後載入；gzip 約 159 KB |
| `maplibre-gl` | 約 1,059 KB，既有大型 chunk |
| `mascot-directory` | 約 1,170 KB，既有大型 chunk |
| `camera-geography` | 約 560 KB，既有大型 chunk |

前次公開網站基準：

- 首頁約 29 個資源請求。
- 首頁 transfer 約 1,160,668 bytes。
- 首頁 DOM 圖片 23 張。
- 首頁 DOMContentLoaded 約 525 ms。
- 首頁 load 約 1,103 ms。
- 百名山初始 transfer／encoded 約 512,895 bytes。
- 百名山初始 DOM nodes 約 1,740。
- 百名山初始有 src 圖片 6 張。

這些數字只是舊基準。新的實作者必須用同一瀏覽器、同一 URL、同一網絡及同一 CPU 設定重新量測 before／after。

## 工作一：研究圖片 responsive variants

### 目標

讓研究相片依實際顯示尺寸下載合適版本，不要讓手機或縮小 gallery 載入原始大圖。

### 先檢查

- `atlas/public/photos/mountains/`
- `atlas/src/mountain-enrichment.json`
- `atlas/src/mountain-enrichment-view.ts`
- `atlas/src/mountain-map.css`
- `atlas/tests/mountain-enrichment.test.ts`

統計每張研究相片的原始寬高、檔案格式及 bytes。確認現有檔案是否已經是 WebP、JPEG 或其他格式。不要假設改成 WebP 一定更小，必須以檔案大小及視覺品質實測。

### 建議實作

為研究相片建立受控的 variants，例如：

- 480px 寬，手機 gallery 使用。
- 768px 寬，中等螢幕使用。
- 1200px 寬，桌面及燈箱前預覽使用。
- 原始檔只供燈箱或明確的原圖連結使用。

優先使用 `<picture>` 和 `srcset`：

```html
<picture>
  <source type="image/avif" srcset="... 480w, ... 768w, ... 1200w">
  <source type="image/webp" srcset="... 480w, ... 768w, ... 1200w">
  <img src="..." srcset="..." sizes="(max-width: 760px) 92vw, 360px" loading="lazy" decoding="async">
</picture>
```

如果瀏覽器不支援 AVIF 或 WebP，必須保留 JPEG fallback。不要改變圖片的 alt、作者、來源、授權及修改說明。

### 驗收

- 198 張研究圖片的 metadata 仍全部存在。
- 圖片 gallery 的視覺比例及燈箱功能不變。
- 窄屏裝置不再下載桌面尺寸圖片。
- 同一視窗條件下，gallery 首次可見圖片平均 bytes 明顯下降。
- 測量至少 10 張最大及 10 張一般相片的 before／after bytes。
- 必須加入測試，確認 `srcset`、`sizes`、fallback、alt 及授權文字仍存在。

## 工作二：產生 WebP／AVIF 圖片資產

### 目標

在不粗暴降低畫質的前提下，降低研究圖片及大型首頁圖片傳輸量。

### 實作要求

先建立可重複執行的轉檔腳本，不要手動轉檔後只提交無法追蹤的二進位檔。腳本必須：

1. 讀取明確的來源目錄。
2. 保留原檔案及原授權 metadata。
3. 使用固定品質參數。
4. 產出尺寸、格式及 bytes manifest。
5. 可在 CI 中重跑並檢查輸出一致性。
6. 遇到透明度、色彩 profile 或 EXIF 問題時明確失敗。

建議先用小批次比較：

- WebP quality 80、85、90。
- AVIF quality 45、55、65。
- 研究圖片不能出現明顯文字、山脊或細節破壞。

質量參數只是起點。最後採用哪一組，必須由實際檔案大小及抽樣視覺檢查決定。

### 驗收

- 所有輸出檔都有來源及授權對應。
- 原始照片仍可由燈箱或來源連結取得。
- 不能只因 bytes 變小而犧牲照片可讀性。
- CI 可以從乾淨 checkout 重建資產。
- manifest 顯示總 bytes、平均 bytes、p50、p95 及最大檔案變化。

## 工作三：把研究 JSON 再細拆

### 目標

目前選擇一座山時會下載整個約 571.5 KB 的研究 chunk。下一步應降低單次選山的資料量。

### 建議方案

優先選擇以下其中一種，先做小型 prototype 再決定：

#### 方案 A：每座山一個資料檔

- 將每座山的研究資料拆成 `mountain-enrichment/M001.json` 之類的檔案。
- 選山時只 fetch 對應 ID。
- 必須保留固定 allowlist，不能讓任意 URL 由使用者輸入。

#### 方案 B：按區域拆分

- 按北海道、東北、關東、中部、近畿、中國、四國、九州等區域拆分。
- 適合區域瀏覽，但單座山仍會下載同區資料。

#### 方案 C：資料與相片 metadata 分離

- 先載入文字研究內容。
- 相片 metadata 在相片 gallery 接近視窗時才載入。
- 這通常比每山一檔更容易回退。

### 必須保留

- 山峰 ID 與現有 `mountain-data` 一致。
- 研究文字、路線、山屋、亮點、統計及來源完整。
- 198 張相片 metadata 完整。
- 快速切換時只能顯示最後選擇的山。
- 重複選擇同一山時應使用 cache，不可重複下載。
- 研究資料失敗時仍顯示基本山峰資料及明確錯誤狀態。

### 驗收

在選擇一座山的瀏覽器 trace 中：

- 單次研究資料下載量低於目前約 571.5 KB。
- 第二次選擇同一座山不應產生相同資料的第二次網絡請求。
- 100 座山內容完整性測試全部通過。
- 快速連續選擇至少 10 座山，不會出現錯配內容。

## 工作四：拆分既有大型 JavaScript chunk

### 目標

降低低效能裝置第一次進入相關功能時的 parse、compile 及 memory 壓力。

### 優先調查

1. `mascot-directory` 約 1.17 MB。
2. `maplibre-gl` 約 1.06 MB。
3. `camera-geography` 約 560 KB。
4. `mountain-enrichment` 約 571.5 KB，先完成工作三再評估。

### 實作規則

- 先用 bundle analyzer 找出實際 import graph。
- 不要單純把檔案切成更多 chunk，卻仍在初始 route eager import。
- MapLibre 只在需要 MapLibre 的 route dynamic import。
- mascot directory 的資料、renderer 及互動邏輯分開評估。
- camera geography 依地區或相機專題按需載入。
- 不要改變 URL route、history state、頁面 title 或 fallback。
- 每次只處理一個大型 chunk。

### 驗收

每個 chunk 改動後都要記錄：

- 初始 route JS bytes。
- dynamic route JS bytes。
- gzip 及 brotli bytes。
- request count。
- DOMContentLoaded、LCP、INP。
- CPU 4x slowdown 下的 script duration。
- 低記憶體環境下的 heap peak，若瀏覽器支援。

如果拆分令 request count、TBT 或 LCP 變差，應回退該項，不要只看單一 chunk bytes。

## 工作五：建立可重複的 Lighthouse CI／RUM

### 目標

將目前一次性的人工量測變成可追蹤的效能回歸檢查。

### Lighthouse CI 建議頁面

至少包括：

- `/Japan-live-camera/atlas/`
- `/Japan-live-camera/atlas/mountains/`
- 一個相機地圖 route
- 一個名城或溫泉 route

建議固定兩組設定：

- Desktop：中等 CPU，固定網絡。
- Mobile：Slow 4G、CPU 4x slowdown、窄屏 viewport。

每次 CI 至少記錄：

- LCP
- INP 或替代互動指標
- CLS
- TBT
- FCP
- transfer size
- request count
- largest resources

CI 的 threshold 要從實測基準開始，不要一開始設定不可能達成的硬門檻。初期可以 warning-only，連續數次穩定後才改成 blocking。

### RUM 建議

如果加入真實使用者監測：

- 不要收集 URL query 中的個人資料。
- 不要記錄相機來源圖片內容。
- 只收集必要的 Web Vitals、裝置粗略分類及 route。
- 提供 opt-out 或遵循現有網站的隱私政策。
- GitHub Pages 沒有後端時，不要自行加入沒有維護能力的外部追蹤服務。

## 網絡及相機進階項目

這一項不是圖片或 chunk 優化，但對「畫面停住」問題有價值。

可評估為相機刷新加入：

- AbortController 或 request timeout。
- 有限次數的 exponential backoff。
- 顯示「上一張圖片仍可用」而不是清空到空白。
- 將失敗次數及最後成功時間顯示給使用者。
- 頁面切回前景時只重新建立一次請求。

限制：

- 不可以無限 retry。
- 不可以讓多個 controller 同時刷新同一相機。
- 不可以把來源站暫時失敗誤報成相機永久故障。
- 不可以移除原站 fallback。

## 測試矩陣

完成後必須至少測試以下情境：

| 情境 | 必須確認 |
|---|---|
| Desktop 正常網絡 | 首頁及百名山 route 載入、選山、照片及影片正常 |
| Mobile 窄屏 | gallery 排版、相片燈箱、定位及返回正常 |
| Slow 4G | 載入狀態清楚，沒有空白死頁 |
| CPU 4x slowdown | 初始互動不被 JSON parse 或圖片解碼長時間阻塞 |
| 研究資料失敗 | 基本山峰資料仍可用，顯示錯誤狀態 |
| 圖片失敗 | fallback、授權及其他相片仍正常 |
| 快速切換 10 座山 | 最後選擇內容正確，沒有舊 Promise 覆寫 |
| 相機來源慢或失敗 | 不重疊刷新，提示最後成功狀態及 fallback |
| 背景／前景切換 | timer、observer、request 沒有重複建立 |
| 長時間開啟 | 沒有持續增加 timer、listener、DOM 或 heap |
| 198 張研究圖片不變 | metadata、來源、授權及檔案完整 |

## 必交付證據

實作者完成後必須提供：

1. 修改檔案清單。
2. 每項修改的原因及風險。
3. before／after bundle manifest。
4. before／after network trace 或 HAR 摘要。
5. 圖片轉檔 manifest。
6. Lighthouse CI 結果，或清楚寫明未建立的原因。
7. `npm test` 結果。
8. `npm --prefix atlas run test:core` 結果。
9. `npm run build` 結果。
10. `npm --prefix atlas run analyze:bundle` 結果。
11. `git diff --check` 結果。
12. GitHub Actions run URL。
13. 公開 Pages URL 的 HTTP 及 route 檢查。
14. 失敗、timeout、快速切換及背景頁面的畫面狀態證據。
15. 如有任一項只做程式碼審查而沒有實測，必須標示 `N/A` 及原因。

## 不接受的做法

- 刪除百名山內容或研究圖片來降低 bytes。
- 把所有圖片粗暴壓成低畫質。
- 只加 `loading="lazy"` 就宣稱完成。
- 將所有研究內容塞入單一壓縮字串，逃避真正的 route 拆分。
- 把相機圖片變成固定快照或刪除自動更新。
- 用無限 retry 掩蓋來源站失敗。
- 讓非同步舊結果覆寫目前選取山峰。
- 只報告 minified bytes，不報告實際瀏覽器 transfer、CPU 或 LCP。
- 沒有跑完整測試就推送 `main`。
- 直接 reset 或 force-push 遠端 `main`。

## 回退方法

每一組進階修改應該使用獨立 commit。若單一項目令測試或效能回歸，先回退該項 commit：

```bash
git revert <commit-sha>
git push origin main
```

禁止使用 `git reset --hard` 配合 force-push 覆蓋遠端歷史。

## 建議實作順序

1. 先建立 Lighthouse／瀏覽器量測腳本及固定基準。
2. 產生研究圖片 variants 和 manifest。
3. 接入 `picture`、`srcset`、`sizes` 及 fallback。
4. 拆分研究 JSON 或圖片 metadata。
5. 分析並逐一拆分其他大型 JavaScript chunk。
6. 最後才評估相機 timeout／有限 backoff。
7. 跑完整測試、Pages build、部署後 route 檢查及長時間測試。

完成所有步驟後，應另寫一份新的結果報告，不能直接覆蓋本規格文件。結果報告至少要列出每一項是 `完成`、`部分完成` 或 `N/A`。
