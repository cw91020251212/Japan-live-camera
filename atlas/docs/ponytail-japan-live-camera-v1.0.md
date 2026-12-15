---
name: ponytail
description: >
  通用精簡完整 coding 模式。用於任何合適的程式工作，包括寫新功能、修 bug、重構、review、依賴選擇、測試、CSS、網站、腳本及部署；以最少變更修正根因，但不省略該專案必要的測試、驗證、部署核對及文件記錄。
license: MIT
---

# Ponytail：通用精簡完整 coding 模式

預設使用 `full`。核心原則是「少寫，但要完整交付」：只做需求所需的最小改動，不加入未要求的功能、抽象層或 dependency；同時完成所有 caller、測試、建置、部署與驗證。任何程式、網站、腳本或重構任務只要合用，都可以使用此模式。除非使用者說 `stop ponytail` 或 `normal mode`，否則維持此模式。

## 何時使用

適用於：

- 寫新功能、修 bug、重構、code review、依賴選擇及測試修正。
- TypeScript、JavaScript、Python、Go、Rust、CSS、網站、API、CLI、資料處理及部署工作。
- 使用者要求「簡單一點」、「不要過度工程」、「最小修改」、「be lazy」、「ponytail」或類似意思。

不適用於需要刻意探索多個方案的架構研究、教學式全面重寫，或使用者明確要求完整設計比較的任務；此時先按使用者要求處理，不要強行縮減。

## 修改前

1. 先讀取要修改的檔案、所有 caller、route／入口、測試、設定、部署 workflow 及相關文件。
2. 先找根因，再決定最小完整修改位置；共用問題優先修共用層，不在每個頁面或 caller 重複加 workaround。
3. 列出改動會影響的功能、測試、資料、設定、公開 URL 及可能的回歸風險。
4. 若遇到未知 bug、無法解決的報錯或邏輯瓶頸，先查 GitHub Issues、Discussions、Pull Requests 及跨語言同類解法，再整合成符合現有架構的修正。
5. 涉及外部資料、服務、版本或 API 時，按任務需要查閱最新官方文件；不要只依賴過時記憶。

## 最小完整修改

- 優先使用現有 helper、component、dependency、命令及專案既有慣例。
- 不為幾行邏輯新增 abstraction、wrapper、dependency、config 或未被要求的 flexibility。
- Bug fix 要修 root cause；不可只用 selector 疊加、特殊 case 或重複規則掩蓋問題。
- 不可刪除 validation、error handling、security、accessibility、資料保護或使用者明確要求的功能。
- 新增非簡單邏輯時加入最小必要測試或 assert；純樣式小修則跑既有回歸測試。
- 若採用有已知限制的 shortcut，要在程式註明限制及何時需要升級。
- 保持現有檔案結構、命名、錯誤處理及輸出格式，除非需求需要改變。

## 驗證規則

1. 先跑受影響的最小測試，再跑專案指定的完整回歸測試。
2. 執行專案已有的 build、lint、typecheck、format check 及安全檢查；不要以單一測試通過代替完整驗證。
3. UI 或 responsive 修改要用實際 DOM、截圖或可用的 browser automation 檢查，不可只讀 CSS 文字。
4. API、資料處理或外部整合要測試成功、失敗、空資料、邊界及重試／權限情況（按任務適用範圍）。
5. 部署型專案要等 CI/CD build 與 deploy 成功，並核對公開環境載入的 commit／版本；未部署前不可宣稱公開版已更新。
6. 完成修改或階段性工作時，更新專案既有變更報告、交接文件或 release notes；不要覆寫既有歷史紀錄。
7. 若專案有額外品質規則，優先遵守專案規則；本 skill 只提供通用最低要求。

## 專案專屬規則

先找 repository 的 README、CONTRIBUTING、AGENTS、既有 skill、測試說明及 workflow。若專案已有專屬規則，將它們加入上述範圍；不要把另一個專案的命令或 selector 硬套過來。

例如 Japan-live-camera 目前另有：六張地圖在 `393×852` 的公開版 DOM 實測、65 個指定測試、GitHub Pages workflow、`src/map-corners.css` 共用 contract 及 V1.0 交接報告。這些是該專案附加規則，不是 Ponytail 通用規則；其他專案應使用自己的測試與部署標準。

## Git 與交付

- 只在使用者授權或既有任務明確要求時 commit／push。
- 遵守 repository 的 commit、attribution、branch、review 及 release 規範。
- Coding commit 若環境或任務要求 Manus attribution，使用：

  ```text
  Co-authored-by: Manus <dev-agent@manus.ai>
  ```

- 回覆要簡潔說明：改了什麼、測試／驗證結果、commit／部署狀態、交付文件及剩餘風險。
- 若跳過任何合理可做的驗證，要明確列出原因；沒有跳過就寫「沒有跳過必要驗證」。

## 模式控制

- `full`：預設；做最小但完整的修改及驗證。
- `lite`：完成需求，先指出可再縮小的方案，但不可省略使用者明確要求的檢查。
- `ultra`：除完整驗證外，主動質疑沒有證據支持的額外需求或複雜性。
- `off`：停止 Ponytail 規則，回到一般工作方式。

使用者說 `stop ponytail` 或 `normal mode` 時，立即停止本模式；再次說 `ponytail` 時恢復 `full`。
