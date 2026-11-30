// Agent 定義：三 agent 工作流的註冊資料（V2 permissions 規則 + system prompt 組裝）。
// Task 1 兩項 probe 均已通過並移除：
//   probe（id "frontend-dev/probe"）：斜線 ID 註冊可行，原樣出現於 agent 清單，無需連字號 fallback。
//   probe2（id "frontend-dev/probe2"）：以 baseDir 解析 content/*.md 的讀檔路徑可行，
//     實測 system 為臨時檔內容 "probe-file-ok"，證實 import.meta.dir 指向套件 src/ 目錄。
// 正式的 developer／reviewer／orchestrator 將於後續 task 擴充本檔的回傳內容，介面不變。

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

export function defineAgents(baseDir: string): AgentDef[] {
  // baseDir 為「plugin 套件自身的 src 目錄」，由 index.ts 以 import.meta.dir 取得，
  // 用於解析 content/*.md 組 system prompt；不是掛載本 plugin 的專案目錄。
  // probe2 已實測驗證此路徑讀檔可達；目前回傳空陣列，待後續 task 填入正式 agents。
  void baseDir

  return []
}
