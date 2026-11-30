// Agent 定義：三 agent 工作流的註冊資料（V2 permissions 規則 + system prompt 組裝）。
// Task 1 兩項 probe 均已通過並移除：
//   probe（id "frontend-dev/probe"）：斜線 ID 註冊可行，原樣出現於 agent 清單，無需連字號 fallback。
//   probe2（id "frontend-dev/probe2"）：以 baseDir 解析 content/*.md 的讀檔路徑可行，
//     實測 system 為臨時檔內容 "probe-file-ok"，證實 import.meta.dir 指向套件 src/ 目錄。
// Task 5 起三個 agent（orchestrator／developer／reviewer）全數註冊完畢，介面不變。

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

// reviewer 權限：由來源專案 V1 frontmatter「機械轉換」為 V2 規則清單，一條不少，
// 另依 spec 5.3 補跨平台與通用化規則。V1→V2 action 對照：bash→shell、task→subagent、
// edit／webfetch／skill→同名；無 resource 概念的 action 推定 resource 為 "*"。
// 原版 frontmatter 共 29 條：edit／webfetch／skill／task 4 條 + bash 區塊 25 條
// （"*": deny 起手 + allow 24 條：git 唯讀 10、審核 worktree 3、Windows 專屬 5、
//   套件安裝與驗證 6）。
// 轉換後共 36 條 = 機械轉換 29 條 + 跨平台補充 4 條 + 通用化補充 3 條：
//   機械轉換 29 條中，2 條資源字串依「去敏感鐵則」通用化改寫（其餘逐字保留）：
//     "Copy-Item .env*"→"Copy-Item *"：原版寫死環境檔名；通用化後環境檔依設定檔
//       可為任意檔名，改為放寬前綴，並以 reviewer.md 唯讀鐵則明文約束其唯一用途。
//     原版其中 1 條 npx 前綴的 resource 含來源專案測試框架名（指紋，不記錄於此），
//       已通用化為 "npx *"：審核需執行設定檔指定的各種驗證指令，放寬為 npx 前綴。
//   跨平台補充 4 條（spec 5.3／6 節；原版只有 Windows 指令，macOS 分支無對應白名單）：
//     "ln -s *"：macOS 以 symlink 連結主工作區 node_modules（對應 New-Item Junction）。
//     "rm .worktrees*"：macOS 兩步清除的第一步（只刪 symlink 本身；對應 cmd /c rmdir）。
//     "ls .worktrees*"：macOS 連結驗證與殘留檢查（對應 Test-Path .worktrees）。
//     "node -p process.platform*"：OS 偵測，Windows／macOS 兩分支都需要。
//   通用化補充 3 條：
//     "cp *"：環境檔複製的 macOS 對應指令（搭配 "Copy-Item *"；與 Copy-Item 同受
//       reviewer.md 唯讀鐵則約束：僅限依設定檔環境檔清單複製到 worktree）。
//     "pnpm *"／"yarn *"：install 策略需在 worktree 內執行設定檔指定的安裝指令，
//       且 pnpm／yarn 專案的驗證指令（測試／lint／build）也由這兩個前綴涵蓋。
// 放寬的 "Copy-Item *"／"cp *"／"npx *"／"pnpm *"／"yarn *" 屬較寬的 allow，
// 以 reviewer.md 的唯讀鐵則（不得嘗試白名單以外的指令、複製僅限環境檔用途）
// 在行為層補足約束。
// 規則順序沿用 V2「寬規則在前、具體規則在後」（last match wins）：
// shell 以 "*" deny 起手，其後 allow 白名單逐一覆寫。
const reviewerPermissions: AgentDef["permissions"] = [
  // 原版非 bash 區塊 4 條，逐條機械轉換（task→subagent）。
  { action: "edit", resource: "*", effect: "deny" },
  { action: "webfetch", resource: "*", effect: "deny" },
  { action: "skill", resource: "*", effect: "deny" },
  { action: "subagent", resource: "*", effect: "deny" },
  // 原版 bash 區塊（V2 為 shell）："*": deny 起手。
  { action: "shell", resource: "*", effect: "deny" },
  // git 唯讀指令白名單：原版 10 條逐條保留。
  { action: "shell", resource: "git diff*", effect: "allow" },
  { action: "shell", resource: "git status*", effect: "allow" },
  { action: "shell", resource: "git log*", effect: "allow" },
  { action: "shell", resource: "git show*", effect: "allow" },
  { action: "shell", resource: "git fetch*", effect: "allow" },
  { action: "shell", resource: "git rev-parse*", effect: "allow" },
  { action: "shell", resource: "git merge-base*", effect: "allow" },
  { action: "shell", resource: "git ls-tree*", effect: "allow" },
  { action: "shell", resource: "git cat-file*", effect: "allow" },
  { action: "shell", resource: "git check-ignore*", effect: "allow" },
  // 審核 worktree 專屬：原版 3 條逐條保留（僅允許 review- 前綴的 add／remove）。
  { action: "shell", resource: "git worktree list*", effect: "allow" },
  { action: "shell", resource: "git worktree add --detach .worktrees/review-*", effect: "allow" },
  { action: "shell", resource: "git worktree remove --force .worktrees/review-*", effect: "allow" },
  // 跨平台補充：OS 偵測是所有平台分支指令的第一步。
  { action: "shell", resource: "node -p process.platform*", effect: "allow" },
  // 依賴連結與路徑驗證：Windows 條目為原版逐條保留；macOS 條目為跨平台補充。
  { action: "shell", resource: "New-Item -ItemType Junction*", effect: "allow" },
  { action: "shell", resource: "ln -s *", effect: "allow" },
  { action: "shell", resource: "Resolve-Path node_modules*", effect: "allow" },
  { action: "shell", resource: "Test-Path .worktrees*", effect: "allow" },
  { action: "shell", resource: "ls .worktrees*", effect: "allow" },
  { action: "shell", resource: "cmd /c rmdir .worktrees*", effect: "allow" },
  { action: "shell", resource: "rm .worktrees*", effect: "allow" },
  // 環境檔複製：原版 "Copy-Item .env*" 通用化為 "Copy-Item *"（見上方註解），補 macOS "cp *"。
  { action: "shell", resource: "Copy-Item *", effect: "allow" },
  { action: "shell", resource: "cp *", effect: "allow" },
  // 套件安裝與驗證指令：原版 6 條中 5 條逐字保留（npm ci／run lint／run build／
  // npx eslint／npm test），另 1 條含來源專案測試框架指紋（不記錄於此），已通用化為
  // "npx *"；另補 "pnpm *"／"yarn *"。npx／pnpm／yarn 僅用於設定檔載明的驗證與
  // 安裝指令（行為層約束見 reviewer.md 唯讀鐵則）。
  { action: "shell", resource: "npm ci*", effect: "allow" },
  { action: "shell", resource: "npm run lint*", effect: "allow" },
  { action: "shell", resource: "npm run build*", effect: "allow" },
  { action: "shell", resource: "npx eslint*", effect: "allow" },
  { action: "shell", resource: "npx *", effect: "allow" },
  { action: "shell", resource: "npm test*", effect: "allow" },
  { action: "shell", resource: "pnpm *", effect: "allow" },
  { action: "shell", resource: "yarn *", effect: "allow" },
]

// orchestrator 權限：由來源專案 V1 frontmatter「機械轉換」為 V2 規則清單，一條不少，
// 另依 spec 5.3／6 節補跨平台與通用化規則。V1→V2 action 對照：bash→shell、task→subagent、
// edit／skill→同名。
// question 處理結論：V2 內建 question 工具即以「question」為權限 action（官方 V2 文件
// permissions 的 Actions 表列 question／resource "*"；@opencode/plugin 的 permissions
// 型別 action 為自由字串、無列舉限制），「對應 action 存在」故不適用「無對應 action 則省略」，
// 將 V1 的「question: allow」機械轉換為一條 allow。V2 基底策略雖已允許，此條 agent 層規則
// 可壓過使用者全域層可能存在的 question deny：工作流的 worktree 詢問、commit 審核、
// 輪數控制與豁免清單同步全部依賴 question，不可被中斷。
// 原版 frontmatter 共 25 條：edit／question／skill 3 條 + task 白名單 3 條
// （"*" deny 起手 + developer／reviewer 兩條 allow）+ bash 區塊 19 條
// （"*": ask 起手 + 18 條白名單：git 12、Windows 專屬輔助 5、npm ci 1）。
// 轉換後共 32 條 = 機械轉換 25 條 + 跨平台補充 4 條 + 通用化補充 3 條：
//   機械轉換 25 條中，3 條依「去敏感鐵則／spec 3.1、5.3」改寫（其餘逐字保留）：
//     task 白名單兩條 allow 的 developer／reviewer → frontend-dev/developer／
//     frontend-dev/reviewer（本 plugin 的 agent ID 採斜線前綴，見 spec 3.1）。
//     "Copy-Item .env*"→"Copy-Item *"：原版寫死環境檔名；通用化後環境檔依設定檔清單
//       可為任意檔名，放寬為 Copy-Item 前綴；用途限制由 orchestrator.md 步驟 2 內文明定
//       （複製指令僅限依設定檔環境檔清單複製環境檔到 worktree）。
//   跨平台補充 4 條（原版只有 Windows 指令，macOS 分支無對應白名單）：
//     "ln -s *"：macOS 以 symlink 連結主工作區 node_modules（對應 New-Item Junction）。
//     "rm .worktrees*"：macOS 兩步清除的第一步（只刪 symlink 本身；對應 cmd /c rmdir）。
//     "ls .worktrees*"：macOS 連結驗證與殘留檢查（對應 Test-Path .worktrees）。
//     "node -p process.platform*"：OS 偵測，Windows／macOS 兩分支都需要。
//   通用化補充 3 條：
//     "cp *"：環境檔複製的 macOS 對應指令（搭配 "Copy-Item *"，同受 orchestrator.md
//       步驟 2 的用途限制）。
//     "pnpm *"／"yarn *"：install 依賴策略需在 worktree 內執行設定檔指定的安裝指令；
//       "npm ci*" 保留涵蓋 npm 專案，pnpm／yarn 專案的安裝指令由這兩個前綴涵蓋。
// 規則順序沿用 V2「寬規則在前、具體規則在後」（last match wins）：
//   subagent 與 shell 皆以 "*" 起手（deny／ask——注意 orchestrator 的白名單外是 ask，
//   與 reviewer 的 deny 不同），白名單在其後逐一覆寫；"git branch -D*"（ask）與
//   "git worktree remove*"（ask）必須列在對應 allow 之後才會生效。
const orchestratorPermissions: AgentDef["permissions"] = [
  // 原版非 bash 區塊：edit／question／skill／task 逐條機械轉換
  // （task→subagent，白名單兩條 allow 改用本 plugin 的斜線 agent ID）。
  { action: "edit", resource: "*", effect: "deny" },
  { action: "question", resource: "*", effect: "allow" },
  { action: "skill", resource: "*", effect: "deny" },
  { action: "subagent", resource: "*", effect: "deny" },
  { action: "subagent", resource: "frontend-dev/developer", effect: "allow" },
  { action: "subagent", resource: "frontend-dev/reviewer", effect: "allow" },
  // 原版 bash 區塊（V2 為 shell）：白名單外一律 ask（原版起手即 ask）。
  { action: "shell", resource: "*", effect: "ask" },
  // git 白名單：原版順序逐條保留（讀取類 allow；branch -D 與 worktree remove 為 ask；
  // commit／merge ask、push deny 為原版收尾三條）。
  { action: "shell", resource: "git status*", effect: "allow" },
  { action: "shell", resource: "git diff*", effect: "allow" },
  { action: "shell", resource: "git log*", effect: "allow" },
  { action: "shell", resource: "git rev-parse*", effect: "allow" },
  { action: "shell", resource: "git branch*", effect: "allow" },
  { action: "shell", resource: "git branch -D*", effect: "ask" },
  { action: "shell", resource: "git add*", effect: "allow" },
  { action: "shell", resource: "git worktree*", effect: "allow" },
  { action: "shell", resource: "git worktree remove*", effect: "ask" },
  // 跨平台補充：OS 偵測是所有平台分支的第一步。
  { action: "shell", resource: "node -p process.platform*", effect: "allow" },
  // 依賴連結與路徑檢查：Windows 條目為原版逐條保留；ln -s／ls 為跨平台補充。
  { action: "shell", resource: "New-Item -ItemType Junction*", effect: "allow" },
  { action: "shell", resource: "ln -s *", effect: "allow" },
  { action: "shell", resource: "Resolve-Path node_modules*", effect: "allow" },
  { action: "shell", resource: "Test-Path .worktrees*", effect: "allow" },
  { action: "shell", resource: "ls .worktrees*", effect: "allow" },
  // 連結移除（兩步清除的第一步）：cmd /c rmdir 為原版保留；rm 為跨平台補充。
  { action: "shell", resource: "cmd /c rmdir .worktrees*", effect: "allow" },
  { action: "shell", resource: "rm .worktrees*", effect: "allow" },
  // 環境檔複製：原版 "Copy-Item .env*" 通用化為 "Copy-Item *"（見上方註解），補 macOS "cp *"。
  { action: "shell", resource: "Copy-Item *", effect: "allow" },
  { action: "shell", resource: "cp *", effect: "allow" },
  // 套件安裝（install 策略與 package.json 變更後的依賴重建）：npm ci 為原版保留，補 pnpm／yarn。
  // pnpm／yarn 僅開放安裝子指令（install 前綴與裸 yarn，即 yarn install 簡寫），
  // 避免涵蓋 publish 等非安裝操作；其他子指令落入 "*" ask 由使用者確認。行為層另有
  // 「不得改用其他安裝指令」約束（orchestrator.md「developer 改動 package.json」節）。
  { action: "shell", resource: "npm ci*", effect: "allow" },
  { action: "shell", resource: "pnpm install*", effect: "allow" },
  { action: "shell", resource: "yarn install*", effect: "allow" },
  { action: "shell", resource: "yarn", effect: "allow" },
  // 寫入類 git 操作：原版收尾三條（commit／merge ask、push deny）逐條保留。
  { action: "shell", resource: "git commit*", effect: "ask" },
  { action: "shell", resource: "git merge*", effect: "ask" },
  { action: "shell", resource: "git push*", effect: "deny" },
]

export function defineAgents(baseDir: string): AgentDef[] {
  // baseDir 為「plugin 套件自身的 src 目錄」，由 index.ts 以 import.meta.dir 取得，
  // 用於解析 content/*.md 組 system prompt；不是掛載本 plugin 的專案目錄。
  // orchestrator 與 reviewer 的 system 組裝順序：agent 內容 + "\n\n" + worktree 程序
  // （程序在後），因此這兩檔內引用程序一律寫「依下述 worktree 程序」。
  // developer 只接收工作目錄，不組入程序（spec 3.2）。
  const worktreeMd = readFileSync(join(baseDir, "content", "worktree-procedures.md"), "utf8")
  const orchestratorMd = readFileSync(join(baseDir, "content", "orchestrator.md"), "utf8")
  const reviewerMd = readFileSync(join(baseDir, "content", "reviewer.md"), "utf8")
  return [
    {
      id: "frontend-dev/orchestrator",
      description:
        "協調開發與審核迴圈：詢問 worktree、派工給 developer、交 reviewer 審核、最多 3 輪",
      mode: "primary",
      system: orchestratorMd + "\n\n" + worktreeMd,
      permissions: orchestratorPermissions,
    },
    {
      id: "frontend-dev/developer",
      description: "負責實作新功能與修復 bug，由 orchestrator 呼叫，不自行 commit",
      mode: "subagent",
      system: readFileSync(join(baseDir, "content", "developer.md"), "utf8"),
      permissions: developerPermissions,
    },
    {
      id: "frontend-dev/reviewer",
      description: "唯讀的程式碼審核者，可審核工作區變更或指定 commit 範圍，輸出 VERDICT PASS/FAIL",
      mode: "all",
      system: reviewerMd + "\n\n" + worktreeMd,
      permissions: reviewerPermissions,
    },
  ]
}
