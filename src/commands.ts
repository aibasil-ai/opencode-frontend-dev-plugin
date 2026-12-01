// 工作流指令定義：五個指令的註冊資料（名稱、描述、綁定 agent、訊息文字）。
// 訊息內容對照工作流範本的指令定義（dev／fix／review／review-fix）逐字翻譯結構，
// 均為通用文字、無專案指紋，沿用原文；指令名依 spec 3.1 改 frontend-dev 前綴。
// frontend-dev-init 為本 plugin 新增（範本無對應指令）：
//   agent 為 null 表示不切換 agent、以 session 現有 agent 執行；
//   format 讀入 content/config-template.md 全文（第一部分精靈執行指引＋
//   第二部分設定檔骨架範本）送進 session，執行的 agent 依指引生成
//   .opencode/frontend-dev.config.md 初稿。讀檔模式與 agents.ts 一致
//   （readFileSync + join(baseDir, "content", ...)），baseDir 由 index.ts
//   以 import.meta.dir 取得後傳入（同 defineAgents 的模式）。

import { readFileSync } from "node:fs"
import { join } from "node:path"

export interface WorkflowCommand {
  /** 指令名（不帶斜線），如 "frontend-dev"。 */
  name: string
  /** 顯示用描述（繁中）。 */
  description: string
  /** 切換目標 agent ID；null 表示用 session 現有 agent（init 精靈用）。 */
  agent: string | null
  /** 組出送進 session 的完整訊息文字。 */
  format: (args: string) => string
}

export function loadWorkflowCommands(baseDir: string): WorkflowCommand[] {
  // baseDir 為「plugin 套件自身的 src 目錄」（同 defineAgents），用於解析
  // content/config-template.md；不是掛載本 plugin 的專案目錄。
  const initGuide = readFileSync(join(baseDir, "content", "config-template.md"), "utf8")
  return [
    // 對照來源 dev 指令檔：模式 dev＋任務＋請依 orchestrator 流程執行。
    {
      name: "frontend-dev",
      description:
        "開發新功能或一般修改：詢問 worktree、developer 實作、reviewer 審核，最多 3 輪",
      agent: "frontend-dev/orchestrator",
      format: (args) => `模式：dev\n任務：${args}\n\n請依 orchestrator 流程執行。`,
    },
    // 對照來源 fix 指令檔：結構同 frontend-dev，模式改 fix。
    {
      name: "frontend-fix",
      description:
        "修復 bug：先重現並找根因、詢問 worktree、developer 修正、reviewer 審核，最多 3 輪",
      agent: "frontend-dev/orchestrator",
      format: (args) => `模式：fix\n任務：${args}\n\n請依 orchestrator 流程執行。`,
    },
    // 對照來源 review 指令檔全文：審核範圍＋範圍語法說明＋四條規則
    // （省略視為字面 HEAD..origin/main／無可審核內容不得輸出 VERDICT: PASS／
    //   git fetch 失敗降級本機 origin/* 參照並註明結果可能不是最新／
    //   只回報結果不修改任何程式、不 commit）。綁定唯讀的 reviewer。
    {
      name: "frontend-review",
      description:
        "審核指定範圍的程式變更（含同事已 push 的 commit），只回報結果，不修改任何程式",
      agent: "frontend-dev/reviewer",
      format: (args) => `審核範圍：${args}

範圍語法：

- 省略：**預設為 \`HEAD..origin/main\`**（先執行 \`git fetch\`，即同事已 push、本機尚未包含的 commit）。
- \`a..b\`：指定 commit 範圍。
- 單一 sha：該 commit 本身的變更。
- \`origin/<分支>\`：該遠端分支相對於 \`main\` 的變更。
- \`--working\`：目前工作區尚未 commit 的變更。

請依你的審核流程處理上述範圍，並遵守下列規則：

- 若審核範圍為空白（省略），請把審核範圍視為字面的 \`HEAD..origin/main\`。
- 若範圍內沒有任何 commit 或變更，回報「無可審核內容」，並建議使用者明確指定範圍（例如 \`a..b\`、單一 sha、\`origin/<分支>\`、\`--working\`）。**此情況不得輸出 \`VERDICT: PASS\`**，也不要輸出 VERDICT 行。
- 若 \`git fetch\` 失敗（例如私人遠端可能需要認證，或網路不通），如實回報失敗原因，並改用本機已有的 \`origin/*\` 參照繼續審核，同時在輸出中註明「未能更新遠端，結果可能不是最新」。
- 只回報審核結果，**不修改任何程式、不 commit**。`,
    },
    // 對照來源 review-fix 指令檔：模式 review-fix＋範圍＋流程說明句
    // （先讓 reviewer 審核；FAIL 才詢問 worktree；開發 worktree 以被審核範圍的
    //   最新 commit 為起點；使用者不要 worktree 時，HEAD 不等於最新 commit 先告知
    //   需先 pull／merge；--working 不提供 worktree）。
    {
      name: "frontend-review-fix",
      description:
        "審核指定範圍（含同事已 push 的 commit），FAIL 時接手修正並重新審核，最多 3 輪",
      agent: "frontend-dev/orchestrator",
      format: (args) =>
        `模式：review-fix\n範圍：${args}（省略表示 \`HEAD..origin/main\`）\n\n請依 orchestrator 的 review-fix 流程執行：先讓 reviewer 審核；FAIL 才詢問 worktree；開發 worktree 以被審核範圍的最新 commit 為起點；使用者不要 worktree 時，若 HEAD 不等於最新 commit，先告知需先 pull／merge；\`--working\` 不提供 worktree。`,
    },
    // init 精靈：本 plugin 新增，不走 orchestrator（不切換 agent）。
    // format 回傳 config-template.md 全文（精靈執行指引＋設定檔骨架範本），
    // 執行 session 的 agent 依指引掃描專案並生成 .opencode/frontend-dev.config.md 初稿。
    {
      name: "frontend-dev-init",
      description: "初始化精靈：掃描專案、生成 .opencode/frontend-dev.config.md 初稿並列出待校對項目",
      agent: null,
      format: () => initGuide,
    },
  ]
}
