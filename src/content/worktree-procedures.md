# Worktree 程序（Windows 與 macOS）

所有 worktree 放在專案內 `.worktrees/<名稱>`（應被專案 `.gitignore` 排除；建立前若發現尚未排除，先提醒使用者將 `.worktrees/` 加入 `.gitignore`，**待使用者確認已排除後再建立**）。以下指令除特別註明外，皆在**主工作區根目錄**（當前 session 的專案根目錄）執行。

佔位符：`<類型>-<slug>`（開發 worktree 名稱，例如 `feat-user-export`）、`<sha7>`（commit 前 7 碼）、`<sha>`（完整或短 sha）、`<名稱>`（清除時的 worktree 名稱：開發用即 `<類型>-<slug>`，審核用一律為 `review-<sha7>`）、`<探測套件>`（取自設定檔「worktree 設定」的探測套件，用於驗證依賴連結）、`<檔案>`（設定檔「worktree 設定」環境檔清單中的單一檔案）。

## OS 偵測

需要建立 worktree 時，先執行（前端專案必有 Node）：

```bash
node -p process.platform
```

- 輸出 `win32` → 以下各節一律採 **Windows** 分支指令。
- 輸出 `darwin` → 以下各節一律採 **macOS** 分支指令。
- 其他輸出 → 目前未支援的平台，停止並回報。
- 偵測指令執行失敗 → 視同未支援平台，停止並回報。

偵測一次即可；同一輪任務全程使用同一分支，不得中途改用另一平台的指令。

## 建立開發 worktree

1. 建立 worktree 與分支（`<起點>` 可省略，預設為目前 HEAD；**兩平台相同**）：

   ```bash
   git worktree add .worktrees/<類型>-<slug> -b <類型>/<slug> [<起點>]
   ```

2. 依賴：依設定檔「worktree 設定」的依賴策略。**任務會改動 `package.json`／lockfile 時，一律改用 install 策略（不建連結）。**

   - **`link` 策略**（npm，連結主工作區的 `node_modules`）：
     - Windows — 建立 junction：

       ```powershell
       New-Item -ItemType Junction -Path .worktrees/<類型>-<slug>/node_modules -Target (Resolve-Path node_modules).Path
       ```

       注意：`-Target` **必須是絕對路徑**（相對路徑會報「建立接合需要目標的絕對路徑」），所以用 `(Resolve-Path node_modules).Path` 取得主工作區的絕對路徑。建立後驗證：

       ```powershell
       Test-Path .worktrees/<類型>-<slug>/node_modules/<探測套件>/package.json
       ```

       結果必須是 `True`；不是則連結未生效，停止並回報。
     - macOS — 建立 symlink：

       ```bash
       ln -s "$(pwd)/node_modules" .worktrees/<類型>-<slug>/node_modules
       ```

       注意參數順序：**目標在前、連結在後**（第一個參數是連結指向的目標，第二個參數是要建立的連結）。目標同樣必須是絕對路徑——以 `"$(pwd)"` 展開當前目錄；若給相對路徑，連結會以所在目錄解析、指不回主工作區。建立後驗證：

       ```bash
       ls .worktrees/<類型>-<slug>/node_modules/<探測套件>/package.json
       ```

       檔案必須存在；不存在則連結未生效，停止並回報。
   - **`install` 策略**（pnpm／yarn 等）：**不建連結**，直接在該 worktree 內執行**設定檔指定的安裝指令**（設定檔「worktree 設定」依賴策略所載）；shell 的 `workdir` **必須是該 worktree 的絕對路徑**、timeout 600000。

3. 複製環境檔：依設定檔「worktree 設定」的環境檔清單**逐一**複製（清單有幾個檔案就執行幾次）：

   - Windows：

     ```powershell
     Copy-Item <檔案> .worktrees/<類型>-<slug>/<檔案>
     ```

   - macOS：

     ```bash
     cp <檔案> .worktrees/<類型>-<slug>/<檔案>
     ```

4. 記下 worktree 的**絕對路徑**，之後所有檔案操作與 shell 指令都以此為工作目錄。

## 建立審核 worktree

審核專用、detached HEAD，不需詢問使用者；審核結束（含失敗）後一定要執行「清除 worktree」。審核 worktree 的名稱一律為 `review-<sha7>`，清除時 `<名稱>` 即此名稱。

1. 若 `.worktrees/review-<sha7>` 已存在（上次中斷的殘留），**先依「清除 worktree」程序處理**再建立。
2. 建立 detached worktree（**兩平台相同**）：

   ```bash
   git worktree add --detach .worktrees/review-<sha7> <sha>
   ```

3. 依賴：同「建立開發 worktree」第 2 步的規則，指令中的 `<類型>-<slug>` 一律以 `review-<sha7>` 代入——審核範圍內改動了 `package.json`／lockfile 時一律改用 install 策略（不建連結）；否則依設定檔「worktree 設定」的依賴策略（link → junction／symlink 並驗證；install → 設定檔指定的安裝指令，shell 的 `workdir` 為該 worktree 絕對路徑、timeout 600000）。
4. 複製環境檔：同「建立開發 worktree」第 3 步，指令中的 `<類型>-<slug>` 一律以 `review-<sha7>` 代入，依設定檔環境檔清單逐一複製。

## 清除 worktree

> **警告：務必先移除依賴連結，不可跳過第一步！**
> Windows 上若 `node_modules` 是 junction，直接執行 `git worktree remove --force` 可能跟隨連結，
> 把**主工作區 `node_modules` 的內容一併刪除**。
> macOS 的 symlink 雖無此風險，仍統一執行兩步驟——安全程序不因平台而異。

1. **第一步（一律先執行）**：只移除連結，不動目標：

   - Windows：

     ```powershell
     cmd /c rmdir .worktrees\<名稱>\node_modules
     ```

     這個指令可以**無條件執行**：對 junction 只會移除連結；對有內容的實體目錄（install 策略產生）或不存在的路徑會直接失敗，不會刪除任何東西，失敗訊息可忽略。
   - macOS：

     ```bash
     rm .worktrees/<名稱>/node_modules
     ```

     `rm` 對 symlink 只會刪除**連結本身**，不會動到主工作區的 `node_modules`；對實體目錄（install 策略產生）或不存在的路徑會直接失敗，失敗訊息可忽略。

2. **第二步**：移除 worktree（`<名稱>` 為審核用時即 `review-<sha7>`；**兩平台相同**）：

   ```bash
   git worktree remove --force .worktrees/<名稱>
   ```

3. 收尾：以 `git worktree list` 確認只剩預期的 worktree。`git worktree prune` 僅在殘留管理資料時由 orchestrator 或使用者執行（reviewer 不需要也無此權限）。
