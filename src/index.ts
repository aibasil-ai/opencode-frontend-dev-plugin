import { Plugin } from "@opencode/plugin"
import { defineAgents } from "./agents.js"
import { loadWorkflowCommands } from "./commands.js"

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
    // 五個工作流指令：綁定 agent 的指令先 switchAgent 再送格式化訊息；
    // init（agent 為 null）不切換，以 session 現有 agent 執行。
    // prompt 依 @opencode/plugin 型別（PromptInput.Prompt）：text 為必填字串，
    // 連同 files／agents／skills 附件原樣轉送，text 以 format 重組；
    // delivery（steer／queue）照指令呼叫時的傳遞方式原樣轉送。
    await ctx.command.transform((editor) => {
      for (const c of loadWorkflowCommands(baseDir)) {
        editor.add({
          name: c.name,
          description: c.description,
          execute: async ({ sessionID, prompt, delivery }) => {
            if (c.agent) await ctx.session.switchAgent({ sessionID, agent: c.agent })
            await ctx.session.prompt({ ...prompt, sessionID, text: c.format(prompt.text), delivery })
          },
        })
      }
    })
  },
})
