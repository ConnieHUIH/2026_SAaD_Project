# 2026_SAaD_Project

**主題：台北捷運置物櫃線上預約系統**

## 平常如何啟動(需開兩個終端機) (Windows和Mac語法可能不同，可以問自己的AI)

**後端**
cd backend
py -m venv .venv            # 只需第一次
source .venv/Scripts/activate   # Windows Git Bash
pip install -r requirements.txt  # 只需第一次
uvicorn main:app --reload

**前端**
cd frontend
npm install                 # 只需第一次
npm run dev
npm run dev -- --host

瀏覽器開 http://localhost:5173



### 🚀 如何把專案下載到電腦 (Clone)

如果你是第一次加入這個專案，請跟著以下步驟把雲端的專案下載到你的電腦裡： 

1. **安裝工具**：請先下載並安裝官方圖形化工具 [GitHub Desktop](https://desktop.github.com/)。
2. **複製網址**：打開瀏覽器進入我們這個 GitHub 專案網頁，點擊右上角綠色的 **「Code」** 按鈕，複製裡面的網址（https://github.com/...）。
3. **下載專案 (Clone)**： 

  * 打開 **GitHub Desktop**，點擊選單的 File > Clone Repository...。
  * 切換到 URL 分頁，把剛剛複製的網址貼在第一欄。
  * 第二欄 Local Path 點擊 Choose...，選擇你想把專案下載到電腦的哪個地方。
  * **⚠️ 鐵律**：請絕對不要放在會被 OneDrive、iCloud、Dropbox 等雲端軟體即時同步的資料夾（如桌面、我的文件），請在 C 槽或 D 槽底下自己建一個普通的資料夾（例如 C:\Projects），否則稍後前端安裝套件時會導致電腦嚴重卡死、Git 報錯。
  * 點擊藍色 **Clone** 按鈕，等待進度條跑完即可。

### ⚡ 核心開發習慣：每次寫 Code 前的「黃金 2 步驟」(Fetch & Pull)

當我們有多個前端或多個後端同時在開發時，**雲端主線 (main) 的程式碼隨時都會被其他人更新**。如果你的電腦一直停在舊版本就直接動手寫 Code，最後要上傳時就會發生慘絕人寰的「程式碼衝突 (Conflict)」， Git 就會壞掉。 

請**每次坐下來準備寫程式前**，務必強迫自己做以下動作： 

### 步驟 1：點擊「Fetch origin」（通靈偵測）

* 打開 GitHub Desktop，確認目前左上角的 Current Branch 是 **main**。
* 點擊最上方中間的 **Fetch origin** 按鈕。
* 這個按鈕會默默地去雲端網站幫你打聽：「現在網路上有沒有別人剛合併進去的新程式碼？」

### 步驟 2：點擊「Pull origin」（同步下載）

* 如果 Fetch 完之後，發現隊友有更新，原本的 Fetch 按鈕會變成藍色的 **Pull origin**，並且顯示例如 Pull 1 commit from origin。
* **請果斷點擊 Pull origin**！這時雲端上最新、最乾淨、包含隊友寫的所有最新功能，就會自動下載並融合進你電腦的資料夾裡。
* **確認【本機已經是最新版】後，再【點擊 "New Branch" 去建立你的個人功能分支】開始寫 Code！**



### 🚀 專案團隊多人協作開發規範與環境設定指南

為了讓前後端多人開發順暢、不互相覆蓋程式碼，請大家在開發前務必花 5 分鐘閱讀並嚴格遵守以下流程。 

### 🛠️ 第一步：安裝環境（要寫前端再安裝）

1. 請至官網下載並安裝 **Node.js LTS (長期穩定版)**。
2. 安裝過程中請務必勾選 **"Add to PATH"**（以便在終端機執行指令）。
3. 安裝完成後，請重啟 VS Code 或終端機，輸入以下指令驗證： 

bash

node -v
npm -v

請謹慎使用程式碼。

*(有正確顯示版本號即代表成功)*

### 📂 第二步：專案資料夾結構規劃

本專案採用前後端獨立資料夾管理，**請絕對不要直接在根目錄亂塞檔案**： 

text

專案根目錄 (Repository Root)
├── .gitignore          <-- Git 忽略設定
├── README.md           <-- 本說明文件
├── frontend/           <-- 【前端組員專區】放 Vite React 專案
└── backend/            <-- 【後端組員專區】放後端專案檔案

請謹慎使用程式碼。

### 🔄 第三步：每日黃金開發宇宙流程（鐵律 🔥）

為了避免程式碼衝突（Conflict），**請絕對不要直接在 main 分支上寫 Code 或進行 Push！** 每次寫新功能，請嚴格遵循以下「分支（Branch）開發法」： 

### 1. 上工前：拉取最新主線 (Pull)

每天準備寫程式前，打開 **GitHub Desktop**： 

* 切換到 main 分支。
* 點擊頂部的 **Fetch origin**（偵測雲端是否有新代碼）。
* 如果有更新，點擊 **Pull origin**，將隊友最新的進度同步到你的電腦。

### 2. 開工前：建立個人功能分支 (New Branch)

* 在 GitHub Desktop 點擊 Current Branch ➡️ New Branch。
* 根據你要寫的功能命名，例如：feat-frontend-login 或 feat-backend-api。
* 建立並切換後，再開始打開 VS Code 寫 Code。

### 3. 完工時：提交並上傳 (Commit & Push)

功能寫完並測試可以正常執行後： 

* 回到 GitHub Desktop，在左下角 **Summary** 寫下這次改了什麼（例：完成登入頁面 UI）。
* 點擊藍色按鈕 **Commit to [你的分支名稱]**。
* 點擊右上角或正中間的 **Publish branch**（或 **Push origin**），將程式碼送到 GitHub 雲端。

### 4. 交卷時：發起合併申請 (Pull Request)

* 打開 GitHub 專案網頁，你會看到上方跳出一個綠色按鈕：**"Compare & pull request"**，請果斷點下去。
* 填寫一下說明，點擊 **"Create pull request"**（發起合併申請）。
* **通知隊友審查**：把網頁連結傳給隊友，請隊友點進 **"Files changed"** 幫忙看程式碼。
* 隊友確認程式碼沒問題後，由隊友（或你）點擊網頁上的 **"Merge pull request"** 確認合併。

### ⚠️ 避坑大指引

1. **不要上傳 node_modules**：React 專案在跑 npm install 後會產生包含幾萬個檔案的 node_modules 資料夾，這部分已經被寫在 .gitignore 裡了，請不要去手動修改它。
2. **前後端跨來源問題 (CORS)**：後端同學寫完 API 時，請務必在後端程式碼中**開啟 CORS 權限**，否則前端 React（通常在 http://localhost:5173）會因為瀏覽器安全機制而無法撈取後端（例如 http://localhost:8000）的資料！
