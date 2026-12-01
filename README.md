# opencode-frontend-dev-plugin

> **English brief:** An OpenCode plugin that packages a multi-agent development workflow — a developer agent implements, a read-only reviewer agent audits, and an orchestrator coordinates the implement → review → revise loop — for any frontend project, with git worktree isolation, regression safeguards, and human-approved commits.
>
> Install in two steps: `opencode plugin add github:aibasil-ai/opencode-frontend-dev-plugin`, then run `/frontend-dev-init` inside your project.
>
> For OpenCode V2 users on Windows and macOS who want their AI coding agents to follow a disciplined, review-driven process.

## 定位

把「developer 實作 → reviewer 審核 → 退回修改」的多 agent 開發工作流（worktree 隔離、回歸防護、commit 前人工審核）以 OpenCode plugin 形式帶到任何前端專案。

## 需求

- **OpenCode V2**（plugin 註冊機制為 V2 介面，V1 不適用）
- **Node.js**（工作流以 `node -p process.platform` 偵測作業系統，套用對應平台分支；前端專案通常已具備）
- **作業系統**：Windows 或 macOS

## 安裝（兩步）

1. 安裝 plugin：

   ```bash
   opencode plugin add github:aibasil-ai/opencode-frontend-dev-plugin
   ```

   > 想讓 plugin 自動跟版，可在安裝時加上 `#main`：`opencode plugin add github:aibasil-ai/opencode-frontend-dev-plugin#main`。

2. 在你的專案內執行 `/frontend-dev-init`，校對它生成的設定檔（`.opencode/frontend-dev.config.md`）後即完成安裝。

更新已安裝的 plugin：`opencode plugin update`。

### 專案層安裝（團隊）

上面兩步是**全域安裝**（裝一次、你所有專案都載入）。團隊專案建議改用**專案層載入**：把 plugin 列在專案的 `opencode.json`（或 `.opencode/opencode.json`），檔案隨專案進版控，成員 clone 後自動載入，不需各自安裝：

```jsonc
{
  "plugins": ["github:aibasil-ai/opencode-frontend-dev-plugin"]
}
```

搭配把設定檔 `.opencode/frontend-dev.config.md` 一併進版控，成員 clone 專案的當下就具備完整工作流（agents、指令、專案設定），**連 `/frontend-dev-init` 都不需要跑**——只有專案技術棧或基準判定規則變動時才由維護者重新校對設定檔。

> 版本鎖定：想讓成員環境一致，可指定分支或版本（如 `github:aibasil-ai/opencode-frontend-dev-plugin#main`）；未指定的 bare 形式安裝後停留在當時抓到的版本，更新由維護者變更設定後 commit。

## 指令

| 指令 | 用途 |
|---|---|
| `/frontend-dev <任務>` | 開發新功能或一般修改：詢問 worktree、developer 實作、reviewer 審核，最多 3 輪 |
| `/frontend-fix <描述>` | 修復 bug：先重現並找根因、詢問 worktree、developer 修正、reviewer 審核，最多 3 輪 |
| `/frontend-review [範圍]` | 審核指定範圍的程式變更（含同事已 push 的 commit），只回報結果，不修改任何程式 |
| `/frontend-review-fix [範圍]` | 審核指定範圍（含同事已 push 的 commit），FAIL 時接手修正並重新審核，最多 3 輪 |
| `/frontend-dev-init` | 初始化精靈：掃描專案、生成 `.opencode/frontend-dev.config.md` 初稿並列出待校對項目 |

`/frontend-review` 與 `/frontend-review-fix` 的範圍可省略（預設 `HEAD..origin/main`，先 `git fetch`），也可以使用 `a..b`、單一 sha、`origin/<分支>` 或 `--working`（目前工作區尚未 commit 的變更）。

## 專案設定檔 `.opencode/frontend-dev.config.md`

所有專案事實的唯一來源：技術棧、驗證指令、安全慣例等全部寫在這裡，不寫進 plugin。三個 agents 動手前必先讀它；檔案不存在就停止並提示執行 `/frontend-dev-init`，不猜測。八大章節：

| 章節 | 內容 |
|---|---|
| 技術棧 | 框架、建置工具、程式風格 |
| 驗證指令與判定規則 | 測試／lint／build 指令與通過判定 |
| Lint 既有問題豁免清單 | 既有問題不影響審核判定的依據 |
| 安全慣例 | 外部內容清理方式、`v-html` 合法位置 |
| 重點共用項目 | 影響範圍分析要逐項檢查的共用元件、store、樣式、i18n 等 |
| 測試慣例 | 測試框架、測試目錄與參考測試檔 |
| worktree 設定 | 依賴策略與安裝指令、探測套件、環境檔 |
| 建議手動回歸檢查對應表 | 各異動區域建議人工確認的操作 |

- **建議進版控**：內容只含專案事實、不含機密（不得把 API key、密碼等寫進去）；團隊成員 clone 專案後裝好 plugin 即可直接使用，不需重跑 init。
- **基準線是動態量測**：developer 動手前後各量測一次（測試項數不得少於動手前），快照數字不寫進設定檔。
- **豁免清單由工作流徵詢同步**：審核 PASS 後若既有問題有增刪，orchestrator 會徵詢並列出精確項目，由**使用者親自更新**設定檔（三個 agents 皆無編輯此檔的權限），orchestrator 以 git diff 驗證後隨同該次 commit 進版控；不同意則不動設定檔。

## 三個 agents

| Agent | 職責 |
|---|---|
| `frontend-dev/orchestrator` | 協調「實作 → 審核 → 退回修改」迴圈（最多 3 輪）、worktree 的建立／合併／清除、commit 前繁中訊息經使用者審核 |
| `frontend-dev/developer` | 實作新功能與修正 bug；執行回歸防護五步：動手前基準線、影響範圍分析、特徵測試、不削弱既有測試、完成後回歸檢驗 |
| `frontend-dev/reviewer` | 唯讀審核：lint、全部測試、build、回歸影響、需求符合度、安全性；輸出 `VERDICT: PASS | FAIL` 與分級 ISSUES |

## 權限與安全設計

- **reviewer 唯讀**：不編輯任何專案檔案（唯一例外：建立與清除 `.worktrees/review-<sha7>` 審核 worktree、依設定檔複製環境檔進去）；shell 白名單以外的指令一律拒絕，lint 等指令禁止帶會寫入檔案的選項（如 `--fix`）。
- **developer 禁止 git 分支與依賴操作**：不 commit、不切換分支、不動 worktree；不得執行任何依賴安裝／移除／更新指令——worktree 的 `node_modules` 可能是連到主工作區的連結，貿然操作會污染主工作區。
- **orchestrator 不編輯任何檔案、絕不 `git push`**：commit 前把繁中訊息完整呈給使用者審核，同意才 commit；`git add` 逐一加入確認過的檔案，不用 `git add -A`。
- **worktree 依賴連結兩步清除**：先移除依賴連結、再 `git worktree remove --force`，順序絕不可對調（Windows junction 直接移除可能連帶刪除主工作區的 `node_modules`）；macOS 雖無此風險，仍執行相同的兩步程序——安全程序不因平台而異。

## 平台支援

- **Windows**：本套件的開發與驗證環境（依賴連結採 junction），完整工作流以 demo 專案驗收。
- **macOS**：指令以程序審查驗證（依賴連結採 symlink），未經實機測試；首次實機使用歡迎回報 issue。

## License

MIT — 詳見 [`LICENSE`](LICENSE)。
