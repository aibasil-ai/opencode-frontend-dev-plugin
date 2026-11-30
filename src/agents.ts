// Agent 定義：三 agent 工作流的註冊資料（V2 permissions 規則 + system prompt 組裝）。
// Task 1 兩項 probe 均已通過並移除：
//   probe（id "frontend-dev/probe"）：斜線 ID 註冊可行，原樣出現於 agent 清單，無需連字號 fallback。
//   probe2（id "frontend-dev/probe2"）：以 baseDir 解析 content/*.md 的讀檔路徑可行，
//     實測 system 為臨時檔內容 "probe-file-ok"，證實 import.meta.dir 指向套件 src/ 目錄。
// reviewer／orchestrator 將於後續 task 擴充本檔的回傳內容，介面不變。

import { readFileSync } from "node:fs"
import { join } from "node:path"

export interface AgentDef {
  id: string
  description: string
  mode: "primary" | "subagent" | "all"
  system: string
  permissions: Array<{
    action: string
    resource: string
    effect: "allow" | "ask" | "deny"
  }>
}

// developer 權限：由來源專案 V1 frontmatter「機械轉換」為 V2 規則清單，一條不少。
// 原版規則數共 23 條，逐類清點（審查時以本清單對照原版）：
//   edit: allow        → 1 條（edit / "*" / allow）
//   skill: deny        → 1 條（skill / "*" / deny）
//   task: deny         → 1 條（action 更名 subagent，效果不變）
//   bash 區塊 20 條     → action 更名 shell，resource 字串與效果原樣保留：
//     1 條 allow（"*"）＋ git 前綴 deny 10 條（commit/push/merge/rebase/reset/
//     checkout/switch/worktree/clean/stash）＋ 套件管理 deny 9 條（npm ci/npm
//     install/npm i /npm uninstall/npm update/npm prune/npm audit fix/yarn/pnpm）
// V1→V2 action 對照：bash→shell、task→subagent、edit／skill→同名。
const developerPermissions: AgentDef["permissions"] = [
  { action: "edit", resource: "*", effect: "allow" },
  { action: "skill", resource: "*", effect: "deny" },
  { action: "subagent", resource: "*", effect: "deny" },
  { action: "shell", resource: "*", effect: "allow" },
  { action: "shell", resource: "git commit*", effect: "deny" },
  { action: "shell", resource: "git push*", effect: "deny" },
  { action: "shell", resource: "git merge*", effect: "deny" },
  { action: "shell", resource: "git rebase*", effect: "deny" },
  { action: "shell", resource: "git reset*", effect: "deny" },
  { action: "shell", resource: "git checkout*", effect: "deny" },
  { action: "shell", resource: "git switch*", effect: "deny" },
  { action: "shell", resource: "git worktree*", effect: "deny" },
  { action: "shell", resource: "git clean*", effect: "deny" },
  { action: "shell", resource: "git stash*", effect: "deny" },
  { action: "shell", resource: "npm ci*", effect: "deny" },
  { action: "shell", resource: "npm install*", effect: "deny" },
  { action: "shell", resource: "npm i *", effect: "deny" },
  { action: "shell", resource: "npm uninstall*", effect: "deny" },
  { action: "shell", resource: "npm update*", effect: "deny" },
  { action: "shell", resource: "npm prune*", effect: "deny" },
  { action: "shell", resource: "npm audit fix*", effect: "deny" },
  { action: "shell", resource: "yarn*", effect: "deny" },
  { action: "shell", resource: "pnpm*", effect: "deny" },
]

export function defineAgents(baseDir: string): AgentDef[] {
  // baseDir 為「plugin 套件自身的 src 目錄」，由 index.ts 以 import.meta.dir 取得，
  // 用於解析 content/*.md 組 system prompt；不是掛載本 plugin 的專案目錄。
  return [
    {
      id: "frontend-dev/developer",
      description: "負責實作新功能與修復 bug，由 orchestrator 呼叫，不自行 commit",
      mode: "subagent",
      system: readFileSync(join(baseDir, "content", "developer.md"), "utf8"),
      permissions: developerPermissions,
    },
  ]
}
