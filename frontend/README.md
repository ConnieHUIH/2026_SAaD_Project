# 2026_SAaD_Project

**主題：台北捷運置物櫃線上預約系統**

使用 React、Vite 與 React Router 打造的多頁面前端專案。

## 專案路由架構

- `/` → 首頁 / 地圖頁 (`HomePage`)
- `/rent/:storeId` → 櫃位選擇與租借頁 (`RentPage`)
- `/receipt` → 預約憑證/結帳頁 (`ReceiptPage`)
- `/payment` → 付款頁面 (`PaymentPage`) // =>改成跳出 Modal 浮在 ReceiptPage (`PaymentModal`)
- `/confirmed` → 預約成功確認頁 (`ConfirmationPage`)
- `/simulation` → 開櫃模擬頁 (`SimulationPage`)

**前端開發時程表 & 檔案指引**

- [x] **1. 用戶端頁面基本切版** (2026/10/30~10/31)
  - [x] src\pages\HomePage
  - [x] src\pages\RentPage
  - [x] src\pages\ReceiptPage
  - [x] src\pages\PaymentPage
  - [x] src\pages\ConfirmationPage
  - [x] src\pages\SimulationPage
- [ ] **2. 主頁面頁面-HomePage**（店點與點選互動） (2026/10/31~11/06)
  - [x] 標頭
        src/components/ui/homepage/WelcomeTitle.jsx、
        src/components/ui/homepage/TopBar.jsx,  src/components/ui/homepage/TopBar.css
        深淺色模式: src/components/ui/ThemeToggle
        使用者頭像: src/components/ui/UserProfile
  - [ ] 地圖區域
        src/components/ui/homepage/MapArea.jsx、src/components/ui/homepage/MapArea.css
        圖示: public\lockerMarker.jpg
        捷運站線路座標: mrtLine.json
     - [ ] Marker 一次點擊就跳視窗且不會重置頁面 + 捷運路線圖
  - [x] 篩選標籤列 Card
        src/components/ui/homepage/FilterBar.jsx
  - [x] 站點資訊 Card
        src/components/ui/homepage/StationModal.jsx、src/components/ui/homepage/StationModal.css、
        src/components/ui/Modal.jsx、src/components/ui/Modal.css、
        data/stores.js、
        utils/lockers.js
  - [x] 標籤說明 Card 
        components\ui\homepage\InstructionModal

- [ ] **3. 租借流程-RentPage**（櫃位點選邏輯與資料傳遞）(2026/11/06~11/15)
  - [x] 標頭列
        src/components/ui/InnerPageTopBar.jsx
  - [x] 左側-上 站點資訊&圖片
        src/pages/RentPage.jsx
  - [x] 左側-中 時段選擇與驗證區
        src/components/ui/RentPage/TimeSelection.jsx, src/components/ui/RentPage/TimeSelection.css
        時間範圍與訂價規則: src/utils/pricing.js
  - [x] 左側-下 櫃位選擇區
        區域切換按鈕: src/components/ui/RentPage/ZoneTab.jsx
        櫃位選擇: src/components/ui/RentPage/LockerGrid.jsx, src/components/ui/RentPage/LockerGrid.css
        櫃位形狀配置: src/data/lockerslayout.js
  - [ ] 右側 結帳區
        src/components/ui/RentPage/BookingPanal.jsx, src/components/ui/RentPage/BookingPanal.css (懸浮頁面)
     - [ ] 若使用者未登入，按下預約後要跳轉到登入頁面(按鈕寫【登入後預約】)
  - [x] 底部 詳細資訊區
        src/components/ui/RentPage/DetailInfo.jsx

- [x] **4. 付款流程-ReceiptPage**（金流選項與狀態處理）(2026/11/15~11/17)
        src/pages/ReceiptPage.jsx, src/pages/ReceiptPage.css、
        src/ui/ReceiptPage/WarningIcon.jsx
  - [x] 付款視窗
        src/ui/ReceiptPage/PaymentModal.jsx, src/ui/ReceiptPage/PaymentModal.css、
        src/ui/ReceiptPage/QRCodeDemo.jsx 
- [ ] **5. 確認頁面** (2026/11/15~11/17)

- [ ] **5. 開櫃 Modal**（模擬硬體互動）(2026/11/18~11/22)

- [x] **6. HomePage-用戶資訊與查看訂單** (2026/11/03~11/09)
        預約訂單查看: src\pages\OrdersPage.jsx, src\pages\OrdersPage.css、
        用戶資料: src\pages\ProfilePage.jsx, src\pages\ProfilePage.jsx、
        src\pages\AccountPage.css
- [x] **7. 登入註冊頁面-AuthPage** (2026/11/03~11/09)
        src\pages\AuthPage.jsx, src\pages\AuthPage.css、
        src\pages\AccountPage.css
- [ ] **8. 管理者端頁面切版** (2026/11/22~11/23)
- [ ] **9. 租借數據頁面** (2026/11/23~11/28)
- [ ] **10. Debug & 防範機制**

**基本資料夾**
node_modules：第三方代碼褲
src — App.css：目前主要顯示樣式
src — App.js：目前主要顯示內容，可以建立新的檔案再import進入口檔案中
src-index.js：整體網頁的入口
import React：提供React的Hook、元件的寫法
import ReactDom：讓我們可以使用render的方式顯示頁面的內容
src — package-lock.json：配置文件
src — package.json：配置文件，包含版本資訊、指令內容
