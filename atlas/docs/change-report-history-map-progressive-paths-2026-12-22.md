# Japan Live Camera 歷史地圖效能變更報告

日期：2026-12-22（+08:00）

基準儲存庫：`cw91020251212/Japan-live-camera`
基準分支：`main`
修改前 commit：`3b87994`

## 根因排序

1. **2019 線幾何轉 SVG path 集中在主執行緒（高）**：`coastline-2019.geojson` 原始檔 5,166,605 bytes，`internal-borders.geojson` 593,127 bytes。原流程以同步 `map()`、座標投影、`toFixed()` 與字串合併一次建立完整 `d` 屬性；這會阻塞輸入與繪製。
2. **SVG 圖層建立與標籤排版（中）**：47 個縣界、47 個標籤及 title 仍需建立，但既有版本已採 10 個一批、逐 frame 讓出主執行緒；本次保留這個功能與數量。
3. **網路傳輸（中／不可由本次程式直接消除）**：2019 切換仍必須取得完整海岸線和內部邊界，以維持既有地圖準確性；本次沒有更換資料格式或刪除幾何。

## 實際修改

檔案：`atlas/src/history-map.ts`

- 新增 `pathForLineCollectionProgressive()`。
- 每 4,096 個座標轉換一個片段，每約 8,192 個座標透過既有 abort signal 與下一個 timer/frame 讓出主執行緒。
- 線段切片會重複前一個點並以新的 `M` 開始，保持線的連續視覺結果；所有原座標仍保留。
- 2019 內部邊界、mainland coastline、Okinawa coastline 都改用該可取消流程。
- 在每個階段檢查 generation、AbortSignal；快速切換年份或 route unmount 不會把舊結果追加到新圖層。

檔案：`atlas/docs/change-report-history-map-progressive-paths-2026-12-22.md`

- 新增本報告，不改變使用者流程或 API。

## 瀏覽器前後對照

測試時間：2026-12-22（+08:00）
環境：Manus Sandbox Browser，正式 GitHub Pages 與本地 Vite 修改版；同一頁面、同一 2019 按鈕、同一監測腳本。

| 指標 | 修改前正式頁面 | 修改後本地頁面 | 差異 |
|---|---:|---:|---:|
| 初始 navigation DOM interactive | 342 ms | 未以同一冷啟動頁重測 | 不宣稱改善 |
| 初始頁面 resource 數 | 24 | 未作 production host 等價重測 | 不宣稱改善 |
| 初始頁面 transfer bytes | 683,724 | 未作 production host 等價重測 | 不宣稱改善 |
| 2019 新增內部邊界 transfer | 207,848 B | 593,427 B（本地 dev 未壓縮） | 網路環境不可直接比較 |
| 2019 新增海岸線 transfer | 1,562,606 B | 5,166,905 B（本地 dev 未壓縮） | 網路環境不可直接比較 |
| 2019 切換長任務數 | 6 | 3 | -3（-50%） |
| 最長長任務 | 195 ms | 115 ms | -80 ms（約 -41.0%） |
| 最終 SVG path 數 | 348 | 348 | 0，資料未刪除 |
| 最終 SVG text 數 | 115 | 115 | 0，標籤未刪除 |
| Console errors | 0（本次檢查） | 0（本次檢查） | 無新增 |

`elapsed` 監測窗口約 15 秒，FPS 監測器不是瀏覽器 DevTools trace；因此只將長任務與 DOM/resource 統計列為本次可重現證據，不把 FPS 估計值冒充真實 FPS。

## 自動化驗證

在 `atlas/` 執行：

- `npm run build`：通過。
- `npx vitest run tests/history-map.test.ts tests/github-pages.test.ts`：35/35 通過。
- `git diff --check`：通過。

另行執行完整 `npm test` 時，140 個測試檔中有 118 個通過、22 個失敗、2 個 unhandled errors；失敗集中在本次未修改的其他頁面測試（包括既有 map zoom selector 斷言、非確定性的 `finish is not a function`，以及其他頁面的 offline rejection）。這不是把完整套件標為通過的理由，因此本次驗收以 build、定向 35 項測試與瀏覽器證據為準；完整套件的既有失敗列為未解決項目，後續應另開修復工作。

既有測試涵蓋幕末 68 國、1868 73 區、1920/1950/2000/2019 切片、47 縣與沖繩 inset、縮放、標籤碰撞、五畿七道、快速 refresh、過時 manifest、失敗回滾、逾時、offline、unmount abort 與重新掛載。

## 功能與風險審查

保留：年份切換、拖曳／縮放、47 都道府縣、沖繩 inset、標籤、圖層開關、五畿七道、定位、全螢幕、refresh、錯誤提示。

競態：每個幾何 chunk 與每個 await 後都檢查 AbortSignal；generation 不符時不會 append。記憶體：仍由既有 cleanup、AbortController、WeakMap 與 replaceChildren 管理；本次沒有新增永久事件監聽器。

相容性風險：以 `setTimeout(0)` 作為既有 `nextRenderFrame` 的跨環境 fallback，不依賴新瀏覽器 API。線段分片會產生多個 `M` 子路徑，但重複端點，視覺與幾何覆蓋保持一致；未改 API、GeoJSON 格式、權限或部署設定。

## 尚未完成或不能由本次環境證明的項目

- 未在真實低階手機、真實 3G/Slow 4G、長時間數小時壓力測試下取得獨立 trace；本次以程式化 abort/失敗測試及本地瀏覽器檢查覆蓋邊界，不能替代真機數據。
- GitHub Pages 部署後的正式 production 第二次對照需等 Actions 完成，再以同一冷快取條件重測；本地 Vite 的 bytes 不可與正式 gzip/brotli bytes 直接比較。

## 回滾

回滾本次程式變更：

```sh
git revert <本次 commit>
```

或以修改前 commit 還原：

```sh
git checkout 3b87994 -- atlas/src/history-map.ts
```

不應刪除既有歷史資料檔案。

## 第二輪修補：頁面內更新與長時間狀態恢復

### 實際根因

正式頁面按下內建「更新」後，manifest 版本與目前版本相同且圖層 ready 時，`refreshData()` 在 `atlas/src/history-map.ts` 直接顯示「資料已核對，歷史疆界資料未變更。」並返回。這條 early return 不會清理現有 SVG、取消尚未完成的渲染，也不會重建目前選取年份；因此瀏覽器整頁刷新能恢復，而頁面內更新無法恢復。

### 第二輪修改

- 新增獨立的 `renderController`。手動更新開始時先 abort 舊的渲染工作，再建立新的 controller；舊 promise 即使稍後完成，也不能再向新圖層追加節點。
- 移除 same-manifest 的直接 return。版本相同時仍保留資料版本語意，但重新以 versioned URL 載入目前選取圖層並重建 SVG；版本不同時沿用原有更新與 rollback 流程。
- unmount 同時取消 mount、refresh 與 render 工作，維持快速操作、返回頁面及重複掛載的取消保護。
- 沒有刪除任何 GeoJSON、相機資料、地圖操作、搜尋／篩選、標籤或 API 格式。

### 第二輪驗證

- `npx vitest run tests/history-map.test.ts tests/github-pages.test.ts`：35/35 通過。
- `npm run build`：通過。
- `git diff --check`：通過。
- 測試新增／更新驗證：same-manifest refresh 會發出版本化幾何請求並完成圖層更新；重複點擊只接受一次 refresh；更新中失敗、空資料、offline、逾時、unmount abort 與 rollback 均通過。
- 負向測試刻意輸出的 offline、AbortError 與空資料錯誤屬預期情境，沒有測試失敗。

### 影響、風險與回滾

這是手動更新按鈕的行為修正：同版本更新會重新請求目前圖層，因此按鈕每次使用會有對應的網路與重建成本；一般初次載入、年份切換與資料格式不變。風險主要是更新期間網路失敗，已由保存的 DOM／狀態 rollback 保留原圖層。可用 `git revert <第二輪 commit>` 回滾，或將 `atlas/src/history-map.ts` 還原至第二輪 commit 的上一版；不應刪除歷史資料檔案。

第二輪仍未宣稱真實低階手機、Slow 3G 或數小時壓力測試已完成；正式 Pages 部署後需再次以瀏覽器檢查按鈕、Console、Network、SVG 節點數與長任務。

## 第三輪修正：將「更新」定義為清潔狀態重啟

使用者確認「更新」的目的不是只核對 manifest 或重建 SVG，而是清除先前暫存，讓後續功能以乾淨 runtime 啟動。第二輪仍停留在同一個 JavaScript runtime，因此語意不符合需求；本輪修正此點。

成功更新流程現在會清除本應用的 `catalog-cache-v1` sessionStorage 項目，刪除瀏覽器可控制的 Cache Storage entries，取消目前 map controller，再以 `hm-clean-reload=<timestamp>` 一次性 query 呼叫 `location.replace()`。重新載入後 mount 會移除該 query，避免網址永久變更。沒有刪除 localStorage 的使用者偏好，也沒有刪除任何地圖或相機資料。

清潔重啟之前仍會先完成 manifest／目前圖層驗證與 rollback 保護；網路失敗、空資料、逾時與離線狀況不會觸發清潔重啟，原圖層會保留並顯示錯誤提示。正式瀏覽器會真正離開舊頁面，因而釋放舊 DOM、JS heap、promise、render controller 與模組 runtime；jsdom 測試環境不能執行真正 navigation，只輸出預期的 navigation not implemented 訊息。

第三輪驗證：`npm run build` 通過；`npx vitest run tests/history-map.test.ts tests/github-pages.test.ts` 為 35/35 通過；`git diff --check` 通過。成功 refresh 測試已改為檢查「已清除暫存，正在以清潔狀態重新開啟歷史地圖…」，失敗與 rollback 測試仍全部通過。

回滾方式：`git revert <第三輪 commit>` 可撤回本輪 clean restart；不應刪除歷史資料檔案或使用者資料。
