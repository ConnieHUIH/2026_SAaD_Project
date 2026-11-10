# 2026_SAaD_Project

**主題：台北捷運置物櫃線上預約系統**

使用 React、Vite 與 React Router 打造的多頁面前端專案。

## 專案路由架構
- `/` → 首頁 / 地圖頁 (`HomePage`)
- `/rent/:storeId` → 櫃位選擇與租借頁 (`RentPage`)
- `/receipt` → 預約憑證/結帳頁 (`ReceiptPage`)
- `/payment` → 付款頁面 (`PaymentPage`)
- `/confirmed` → 預約成功確認頁 (`ConfirmationPage`)
- `/simulation` → 開櫃模擬頁 (`SimulationPage`)

檔案	放什麼	例子
index.css	影響整個網站的基礎樣式	重置 *、body 字型/背景、#root、全站按鈕/連結預設樣式、CSS 變數(主題色)
App.css	跟 App 外層結構有關的樣式	整體版面容器、導覽列、頁首頁尾
各頁面自己的樣式	只有那一頁用到的	首頁地圖的大小、付款頁的表單排版

**前端開發時程表**
- [x] **1. 用戶端頁面基本切版** (2026/10/30~10/31)
  - [x] pages\HomePage 
  - [x] pages\RentPage
  - [x] pages\ReceiptPage
  - [x] pages\PaymentPage
  - [x] pages\ConfirmationPage
  - [x] pages\SimulationPage
- [ ] **2. 主頁面(地圖)頁面**（店點與點選互動）  (2026/10/31~11/06)
  - [ ] 深淺色模式 
        components\ui\ThemeToggle
      - [x] 內容
      - [ ] 【初步】設計（位置、大小、顏色、UI...）=> 收進 UserProfile 內
  - [ ] 地圖區域
        components\ui\MapArea.jsx、components\ui\MapArea.css
        圖示：public\lockerMarker.jpg
        捷運站線路座標：mrtLine.json
      - [x] 框出放哪
      - [ ] 【初步】設計（位置、大小...）=> Marker 一次點擊就跳視窗且不會重置頁面 + 捷運路線圖
      - [x] 站點的 dot
  - [ ] 篩選標籤列 
        components\ui\homepage\FilterBar
      - [x] 內容
      - [x] 【初步】設計（位置、大小、顏色、UI...）      
  - [ ] 站點資訊 Card 
        components\ui\homepage\StationModal、components\ui\Modal.jsx、components\ui\Modal.css
        data\stores.js、
        utils\lockers.js
      - [x] 四站卡片與顯示資訊
      - [x] 點選才跳出資訊資訊 
      - [x] 連動按鈕
      - [ ] 【初步】設計（位置、大小、顏色、UI、變成點...）==> 連動 MapArea 動作調整、要變成一個個有顏色的 dot
  - [x] 標頭 Card (靜態) 
        components\ui\homepage\WelcomeTitle、components\ui\homepage\TopBar
      - [x] 內容
      - [x] 【初步】設計（位置、大小、顏色、UI...）
  - [x] 標籤說明 Card (靜態) 
        components\ui\homepage\InstructionModal
      - [x] 內容
      - [x] 【初步】設計（位置、大小、顏色、UI...）
  - [ ] 使用者標籤 Card (初步) 
        components\ui\homepage\UserProfile
      - [x] Card
      - [x] 登入/註冊 & 查看預約訂單 按鈕 (靜態)
      - [x] 【初步】設計（位置、大小、顏色、UI...）
- [ ] **3. 租借流程**（櫃位點選邏輯與資料傳遞）(2026/11/06~11/12)
  - [ ] 標頭列
        [x] 回前頁 
        [x] 名稱連動選擇的站點名字
        [x] 右上 UserProfile(用以確認 Login 狀態)
  - [ ] 上、左上 站點資訊區(含圖片)
        要個別存資訊 & 圖片
  - [ ] 左側 櫃位選擇區
        選櫃位
        顯示櫃位尺寸
        要連動資料(比對 station.js & locker.js 看哪些可選 ==> 後端)
  - [ ] 右側-中 時段選擇與明細區
        計價公式 & 時段/金額都要記錄
        左側滑動時定格在頁面
- [ ] **4. 付款流程**（金流選項與狀態處理）(2026/11/12~11/14)
- [ ] **5. 確認頁面與開櫃**（模擬硬體互動）(2026/11/12~11/14)
- [ ] **6. 地圖頁面的用戶資訊與查看訂單頁** (2026/11/15~11/18)
- [ ] **7. 登入註冊頁面** (2026/11/19~11/21)
- [ ] **8. 管理者端頁面切版** (2026/11/22~11/23)
- [ ] **9. 租借數據頁面** (2026/11/23~11/28)
- [ ] **10. Debug**

**基本資料夾**
node_modules：第三方代碼褲
src — App.css：目前主要顯示樣式
src — App.js：目前主要顯示內容，可以建立新的檔案再import進入口檔案中
src-index.js：整體網頁的入口
import React：提供React的Hook、元件的寫法
import ReactDom：讓我們可以使用render的方式顯示頁面的內容
src — package-lock.json：配置文件
src — package.json：配置文件，包含版本資訊、指令內容