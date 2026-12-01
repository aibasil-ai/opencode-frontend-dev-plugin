# Changelog

本專案所有值得注意的變更都會記錄在此文件。

格式依循 [Keep a Changelog](https://keepachangelog.com/zh-TW/1.1.0/)，版控力求遵循 [Semantic Versioning](https://semver.org/lang/zh-TW/)。

## [Unreleased]

## [0.1.0] - 2026-12-01

初始版本：把「developer 實作 → reviewer 審核 → 退回修改」的多 agent 開發工作流，通用化為可安裝到各種技術棧前端專案的 OpenCode plugin。

### 新增

- **三個 agents**（`frontend-dev/` 前綴，避免與其他套件撞名）：
  - `frontend-dev/orchestrator`：協調開發與審核迴圈（最多 3 輪）、worktree 隔離區的建立／合併／清除、commit 前繁中訊息經使用者審核；絕不編輯檔案、絕不 push。
  - `frontend-dev/developer`：實作新功能與修復 bug，執行回歸防護五步（動手前基準線、影響範圍分析、特徵測試、不削弱既有測試、完成後回歸檢驗）；禁止 git 分支操作與任何依賴安裝。
  - `frontend-dev/reviewer`：唯讀審核（lint、全部測試、build、回歸影響、需求符合度、XSS 與安全性），輸出 `VERDICT: PASS | FAIL` 與分級 ISSUES；審核 worktree 建立與兩步清除程序。
- **五個指令**：`/frontend-dev`（開發）、`/frontend-fix`（修 bug，先重現根因）、`/frontend-review`（唯讀審核）、`/frontend-review-fix`（審核 FAIL 時接手修正）、`/frontend-dev-init`（安裝精靈）。
- **專案設定檔機制**：所有專案事實（技術棧、驗證指令與判定規則、Lint 既有問題豁免清單、安全慣例、重點共用項目、測試慣例、worktree 設定、建議手動回歸檢查對應表）由各專案的 `.opencode/frontend-dev.config.md` 承載，可進版控；基準線採動態量測、快照數字不寫進設定檔；豁免清單由工作流徵詢使用者後同步。
- **`/frontend-dev-init` 安裝精靈**：能力邊界三類 — 能實測的就實測（真的跑測試與 lint 量基準線）、能掃描的就附證據（安全慣例、重點共用項目）、其餘標「待確認」列入校對清單，不編造專案契約。
- **跨平台 worktree 程序**：OS 偵測（`node -p process.platform`）；Windows 依賴連結採 junction、macOS 採 symlink；兩步清除程序（先移除依賴連結、再 `git worktree remove --force`）兩平台一致；另支援 pnpm／yarn 專案的 `install` 策略。
- **V2 權限規則**：三個 agent 的權限完整轉換為 OpenCode V2 規則清單（developer 23 條、reviewer 36 條、orchestrator 33 條），維持唯讀審核、依賴操作隔離、commit／merge／worktree remove 人工確認的分權設計。
- README（繁中為主附英文簡介）與 MIT license。
