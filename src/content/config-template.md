# frontend-dev plugin 初始化精靈（/frontend-dev-init）

本檔是 `/frontend-dev-init` 指令的完整指引，分兩部分：

- **第一部分：精靈執行指引**——執行本指令的 agent 依此工作：掃描專案、實測驗證指令、生成設定檔初稿。
- **第二部分：設定檔骨架範本**——要生成的 `.opencode/frontend-dev.config.md` 目標格式，八大章節以**虛構的 Vue 3 範例專案**示範填寫結果。

你的任務：為目前專案生成 `.opencode/frontend-dev.config.md` 初稿，並附上「待校對清單」。這份設定檔是三個 agent（orchestrator／developer／reviewer）的唯一專案事實來源，內容品質直接決定工作流品質。

## 第一部分：精靈執行指引

### 起手確認

1. 專案根目錄：於當前工作目錄執行 `git rev-parse --show-toplevel` 取得；不適用時以當前工作目錄為準。以下所有路徑與指令都相對專案根目錄。
2. 若 `.opencode/frontend-dev.config.md` 已存在（可能是先前校對過的成果），先告知使用者並確認是否重新生成，**不可直接覆寫**。
3. 若專案沒有 `package.json`（不是 Node 前端專案），如實回報無法初始化並停止，不生成設定檔。
4. **權限防禦**：本指令需要在可寫入檔案、可執行 shell 的 session 執行。若你發現自己不具備檔案寫入或 shell 權限（例如 session 已切換為本 plugin 的唯讀審核者或協調者），如實回報使用者：「請改以一般 session（如預設 agent）執行 `/frontend-dev-init`」，不要嘗試繞過。

### 核心原則：能力邊界

**能實測的就實測，能掃描的就附證據，兩者都做不到的明確標「待確認」並列入校對清單，不編造專案契約。** 設定檔每個欄位都必須落入下列三類之一（欄位與三類的對照見第二部分的填法對照表）。

#### 一、能實測的就實測

- **驗證指令存在性**：以 `read` 工具讀 `package.json` 的 `scripts` 與 `devDependencies`，以 lockfile（`package-lock.json`／`pnpm-lock.yaml`／`yarn.lock`）判斷套件管理器，以 `devDependencies` 判斷測試框架；由此推得測試／lint／build 指令，並確認存在於 `scripts`。找不到的指令（例如沒有 build script）就標「待確認：<原因>」，不得虛構。
- **Lint 指令的形態**：設定檔載明的 Lint 指令必須是**可代入異動檔案清單**的形式（例如 `npx eslint <異動檔案>`）——developer 與 reviewer 都是「對異動檔案執行」。若 `scripts` 的 lint 是全專案掃描形式（如 `npm run lint`），它可用於本精靈的量測與豁免清單掃描，但設定檔仍要另外載明可代入檔案的指令；兩者並存時在設定檔分別載明用途。
- **基準線量測**：推得指令後**真的執行**——跑一次測試指令與 lint 指令（shell 指定 `workdir` 為專案根目錄、timeout 600000），記錄實測數字：測試通過／失敗項數、lint 的 error 與 warning 數。實測數字寫進你的回報；**測試項數的快照不寫進設定檔**（設定檔只寫指令與判定規則，基準線由 developer 動手前動態量測）。若測試指令為**持續監看模式**（如 `vitest` 不帶 `run`），改用可結束的形式（如 `npx vitest run`）執行量測，並以可結束的形式寫進設定檔——否則日後 developer 與 reviewer 的基準線量測都會掛在監看模式上。
- **lint 既有問題**：以 lint 指令掃全專案，把找到的既有問題逐項（檔案:行號、規則、簡短說明）填入「Lint 既有問題豁免清單」——這是 reviewer 判定「既有問題不影響 VERDICT」的依據，位置必須是實測結果，不得取巧省略。**超過 20 項時**先回報總數，與使用者確認收錄方式後再填。
- **量測失敗**：指令執行失敗時，如實標記「實測失敗：<原因>」並列入待校對清單，**不得編造數字**，也不得把未執行說成已執行。

#### 二、能掃描的就附證據

- **安全慣例**：用 `grep` 在專案根目錄（排除 `node_modules`）搜尋 `DOMPurify|sanitiz|v-html|dangerouslySetInnerHTML` 的實際使用處：
  - **有發現清理機制**（例如清理工具函式、DOMPurify 封裝）：填入「安全慣例」，附「在哪個檔案找到」（檔案與行號）；`v-html`／`dangerouslySetInnerHTML` 的每個使用處也一併列出，供使用者判斷哪些是合法位置。
  - **沒找到清理機制時不得瞎填**：改標「未發現清理機制，請確認本專案如何處理外部內容渲染」，並列入待校對清單。
- **重點共用項目**：掃描專案結構產生**建議清單**——被多處 import 的高連線元件、store、被高頻引用的共用模組、全域樣式與 i18n 目錄、對外 API 層；每項附掃描依據（例如「被 8 個檔案 import」）。這是**建議**，由使用者校對後增刪。
- **建議手動回歸檢查對應表**：依掃描到的結構生成**骨架**——「異動區域」欄填掃描到的重點項目（元件、語系目錄、關鍵頁面）；「建議檢查」欄可先填從程式碼看出的合理操作建議，並由使用者校對補齊具體操作。

#### 三、兩者都做不到的標「待確認」並列入校對清單

- **技術棧判斷**：從 `package.json` 讀得到的（框架與版本、主要依賴、`engines` 的 Node 版本）照填；屬判斷的（UI 庫使用情況、程式風格描述，可從 eslint 等設定檔推得）填入最佳判斷；整體標「待確認」，由使用者確認。
- **i18n／樣式位置**：偵測常見位置（如 `src/locales`／`src/i18n`、`src/styles`）；有偵測到就填入，沒有就留空，兩種情況都標「待確認」。
- **worktree 依賴策略**：依套件管理器給建議——**npm → `link` 可**（連結主工作區 `node_modules`：Windows junction／macOS symlink）；**pnpm／yarn → 建議 `install`**（worktree 內直接執行安裝指令，不建連結）。填入建議與選擇依據，標「待確認」由使用者定案。
- **worktree 的兩個安裝指令一律必填**（無論策略為何）：orchestrator 的依賴重建流程依賴「install 策略的安裝指令」與「改動 package.json 時的安裝指令」，**缺了會讓工作流找不到可執行指令而中斷**。依套件管理器填入（npm → `npm ci`；pnpm → `pnpm install --frozen-lockfile`；yarn → `yarn install`）。

### 產出規則

1. 依第二部分的骨架範本，把實測／掃描／判斷結果填成 `.opencode/frontend-dev.config.md` 初稿（`.opencode/` 目錄不存在就建立）。八大章節標題與「worktree 設定」章節的必填標示**固定保留**，不增刪章節；初稿中屬待確認的欄位在行尾加「（待確認）」標記，由使用者校對後移除。
2. 初稿完成後，回覆**必須附「待校對清單」**：
   - **待確認項**：所有標「待確認」的欄位，與「未發現清理機制」類標記；
   - **掃描建議項**：重點共用項目建議清單、手動回歸對應表骨架（請使用者增刪並補具體操作）；
   - **實測失敗項**：量測失敗的指令與原因。

   每項具體指出「設定檔哪個章節的哪個欄位」，讓使用者能逐項校對。
3. 提醒使用者：**校對並補齊上述項目之後，安裝才算完成**；`/frontend-dev`、`/frontend-fix`、`/frontend-review`、`/frontend-review-fix` 的工作流屆時以校對後的設定檔為準。
4. 提醒設定檔**可進版控**：內容只含專案事實、不含機密（不得把 API key、密碼等寫進去）；建議校對後 commit，團隊成員 clone 後裝好 plugin 即可直接使用，不需重跑 init。
5. 回報格式（繁體中文，台灣用詞）：實測數字摘要（測試項數、lint error／warning 數、實測失敗項）→ 生成檔案路徑 → 待校對清單 → 下一步提醒。

### 精靈鐵則

- **只建立／編輯 `.opencode/frontend-dev.config.md` 這一個檔案**（含建立 `.opencode/` 目錄）；**不修改專案的任何其他檔案**、不 commit、不 push、不切換分支、不動 worktree。
- 一切填入內容以實測與掃描證據為準；沒有證據就標「待確認」或「未發現…」，**不得編造**。
- 量測指令執行失敗時如實標記「實測失敗：<原因>」，不得編造數字。
- 所有回覆與生成的檔案內容一律繁體中文（台灣用詞）。

## 第二部分：設定檔骨架範本

各章節填法對照（能力邊界三類的落實）：

| 章節 | 填法 |
|---|---|
| 技術棧 | 判斷＋待確認：`package.json` 讀得到的照填，整體標「待確認」 |
| 驗證指令與判定規則 | 實測：指令存在性驗證；判定規則文字固定 |
| Lint 既有問題豁免清單 | 實測：lint 掃全專案的既有問題逐項列入 |
| 安全慣例 | 掃描附證據：清理機制使用處附檔案位置；沒有則標「未發現清理機制，請確認本專案如何處理外部內容渲染」 |
| 重點共用項目 | 掃描建議：高連線元件／store／高引用模組，待校對增刪 |
| 測試慣例 | 實測＋掃描：框架由 `package.json` 判斷、目錄與參考測試檔掃描；不確定標「待確認」 |
| worktree 設定 | 依賴策略標「待確認」；**兩個安裝指令必填**；探測套件從 `package.json` 生產依賴挑；環境檔偵測常見位置 |
| 建議手動回歸檢查對應表 | 掃描骨架：異動區域填掃描到的項目，具體操作由使用者補 |

> **範例為虛構**：以下範本中的 Vue 3 專案（UserTable.vue、FilterPanel.vue 等）完全是虛構，僅示範格式與填寫深度；實際內容一律以你在本專案的實測／掃描／判斷結果取代，**不得照抄範例**。

```markdown
# 前端開發設定（frontend-dev plugin agents 依此檔工作）

## 技術棧
Vue 3 / Vite / Pinia / vue-i18n；eslint flat config（無分號、2 空格縮排、單引號）

## 驗證指令與判定規則
- 測試：npm test（vitest + @vue/test-utils）；判定規則：全數通過，項數不得少於動手前量測值
- Lint：npx eslint <異動檔案>；判定規則：異動檔案 0 error
- Build：npm run build；判定規則：成功

## Lint 既有問題豁免清單
| 檔案:行號 | 規則 | 說明 |
|---|---|---|
| src/components/UserTable.vue:42 | vue/no-v-html | 唯一合法 v-html，經 @/utils/sanitize（DOMPurify）清理 |

## 安全慣例
- 渲染外部資料（API 回應、使用者輸入）前必須經 @/utils/sanitize 清理；動態 :href 禁 javascript: 等危險協定
- v-html 唯一合法位置：UserTable.vue:42（computed richContent，經 DOMPurify 白名單清理）

## 重點共用項目（影響範圍分析用）
- 元件：UserTable.vue、FilterPanel.vue、FormDialog.vue、NavBar.vue
- Store／工具：stores/user.js、stores/auth.js、src/utils/*.js
- 樣式：src/styles/global.css；i18n：src/locales/zh-TW.json 與 en.json 需同步
- API 層：src/api/client.js 的介面與錯誤處理慣例

## 測試慣例
測試放 tests/unit/；用 @vue/test-utils mount 驗證執行期行為（參考 UserTable.spec.ts、FilterPanel.spec.ts）

## worktree 設定（安裝指令為必填，缺漏會中斷依賴重建流程）
- 依賴策略：link（npm，連結主工作區 node_modules）
- install 策略的安裝指令【必填】：npm ci
- 改動 package.json 時的安裝指令【必填】：npm ci
- 探測套件：vue
- 環境檔：.env

## 建議手動回歸檢查對應表
| 異動區域 | 建議檢查 |
|---|---|
| UserTable.vue | 分頁切換、排序、列點擊進入詳情 |
| FilterPanel.vue | 篩選條件組合、清除篩選、與表格連動 |
| src/locales/* | 各語系切換後的文字是否正確、有無顯示鍵名 |
```
