# Atlas 效能量測

GitHub Actions 的 **Atlas performance** 會在相關程式推送至 main、發出相關 pull request 或手動啟動時，先 build 網站，再分別量度桌面和手機。每個頁面各跑兩次；報告儲存為工作流程的 `atlas-lighthouse-reports` artifact，保留 30 天。

本機在 repo 根目錄執行：

```sh
npm ci
npm run build
cd atlas
ATLAS_PERF_PROFILE=desktop npx --yes @lhci/cli@0.17.0 autorun --config=lighthouserc.cjs
ATLAS_PERF_PROFILE=mobile npx --yes @lhci/cli@0.17.0 autorun --config=lighthouserc.cjs
```

Lighthouse 使用本機 Chrome／Chromium，必要時可設定 `CHROME_PATH`。Vite preview 自動啟動在 4181 埠；報告輸出到 repo 根目錄的 `performance-reports/desktop/` 和 `performance-reports/mobile/`。保持同一 build、瀏覽器、模擬網絡及 CPU 設定才適合比較。

報告包含 LCP、FCP、CLS、TBT、互動時間、下載總量、網絡請求與各資源大小。Lighthouse 的 `interactive` 是實驗室互動能力的替代指標，**不是實際使用者 INP**；網站沒有可維護的 RUM 後端，因此真實 INP 標示 N/A。初期門檻參考 2026-12-24 的四個路由量測，僅顯示 warning；不同路由差異很大，應待多次結果穩定後再調整門檻。
