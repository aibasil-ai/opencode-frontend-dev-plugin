import { Plugin } from "@opencode/plugin"
import { defineAgents } from "./agents.js"

export default Plugin.define({
  id: "frontend-dev",
  async setup(ctx) {
    // baseDir 必須是本套件 src/ 自身目錄（content/*.md 的解析基準），
    // 不可使用 ctx.location.directory——那是掛載本 plugin 的專案目錄（使用者專案根目錄），不是套件目錄。
    // OpenCode 的 plugin 載入器跑在 Bun，提供 import.meta.dir；標準 TS 型別無此屬性，故附加斷言。
    const baseDir = (import.meta as ImportMeta & { dir: string }).dir
    await ctx.agent.transform((editor) => {
      for (const a of defineAgents(baseDir)) {
        editor.update(a.id, (agent) => {
          Object.assign(agent, a)
        })
      }
    })
  },
})
