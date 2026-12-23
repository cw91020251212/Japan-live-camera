
## 驗收矩陣

| 地圖／模組 | 相同分批 SVG 邏輯 | 檢查結果 | 本次修復 | 驗證方式 |
|---|---:|---|---|---|
| 日本歷史疆界 | 是 | 2019 與歷史切片按需分批建立；公開首屏無持續 mutation | 是，分批讓出改為 rAF | 公開頁 Performance/MutationObserver、history-map tests、build |
| 世界遺產 | 否，Leaflet marker + label rAF | 有 label frame 與 ResizeObserver，mounted cleanup 完整 | 否，未發現可證明缺陷 | heritage-map tests、cleanup code review |
| 日本百名山 | 否，Leaflet marker + label rAF | 有 label frame、ResizeObserver、Leaflet/basemap cleanup | 否，未發現可證明缺陷 | mountain tests、cleanup code review |
| 日本溫泉 | 否，Leaflet marker + label rAF | label frame、map event、picker、basemap、refresh cleanup 完整 | 否，未發現可證明缺陷 | onsen interaction tests、cleanup code review |
| 日本名城 | 否，Leaflet marker + label rAF | label frame、timer、ResizeObserver、全域事件與 map cleanup 完整 | 否，未發現可證明缺陷 | castle tests、cleanup code review |
| LIVE CAM／縣 atlas | 否，Leaflet／SVG 各自排程 | 已有 frame/observer/map cleanup；未發現與歷史地圖相同的 timer 分批缺陷 | 否 | source scan、既有 map tests |

## 部署狀態

本次沒有推送。原因不是缺少部署 workflow，而是 workflow 的 `npm test` 會阻塞部署；基線完整測試在 `tests/heritage-map.test.ts` 的 1574 自然遺產回到原 pin 測試失敗（156 通過、1 失敗）。這個失敗與 `history-map.ts` 修改無關，直接忽略會違反「核心測試失敗不得宣稱完成」的要求。應先由專案維護者決定是否修復該既有 Heritage fixture/行為契約，再推送本次變更。
