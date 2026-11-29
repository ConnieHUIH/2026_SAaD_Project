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

- [x] **3. 租借流程-RentPage**（櫃位點選邏輯與資料傳遞）(2026/11/06~11/15)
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
  - [x] 右側 結帳區
        src/components/ui/RentPage/BookingPanal.jsx, src/components/ui/RentPage/BookingPanal.css (懸浮頁面)
  - [x] 底部 詳細資訊區
        src/components/ui/RentPage/DetailInfo.jsx

- [x] **4. 付款流程-ReceiptPage**（金流選項與狀態處理）(2026/11/15~11/17)
        src/pages/ReceiptPage.jsx, src/pages/ReceiptPage.css、
        src/ui/ReceiptPage/WarningIcon.jsx
  - [x] 付款視窗
        src/ui/ReceiptPage/PaymentModal.jsx, src/ui/ReceiptPage/PaymentModal.css、
        src/ui/ReceiptPage/QRCodeDemo.jsx 
- [x] **5. 確認頁面** (2026/11/15~11/17)
        src/pages/ConfirmationPage.jsx, src/pages/ConfirmationPage.css

- [x] **5. 開櫃 Modal**（改成在預約清單顯示開櫃碼）(2026/11/16~11/17)

- [x] **6. HomePage-用戶資訊與查看訂單** (2026/11/03~11/09)
        預約訂單查看: src\pages\OrdersPage.jsx, src\pages\OrdersPage.css、
        用戶資料: src\pages\ProfilePage.jsx, src\pages\ProfilePage.jsx、
        src\pages\AccountPage.css
- [x] **7. 登入註冊頁面-AuthPage** (2026/11/03~11/09)
        src\pages\AuthPage.jsx, src\pages\AuthPage.css、
        src\pages\AccountPage.css
- [x] **8. 管理者端頁面切版** (2026/11/17~11/18)
- [ ] **9. 管理者頁面** (2026/11/18~11/28)
- [ ] **10. Debug & 防範機制 & 功能優化**(2026/11/17~11/24)
  - [x] 兩人同時搶訂同一個櫃子（併發處理）- 非此階段完成
  - [ ] 使用者找不到合適的連續空檔（時段衝突引導）
  - [x] Components-預約清單列 
      - [x] 1. QR Code和密碼隱藏在內頁面 
      - [x] 2.狀態是【待付款】要有連結跳到付費畫面(RentPage)可以繼續付款 
      - [x] 3.刪除訂單紀錄 
      - [x] 4.顯示交易時間 
      - [x] 5.顯示付款方式
      - [x] 6.(NEW) OrderDetailPage-逾時未付款>總金額要寫$0
  - [ ] Bug-忘記關櫃門 / 如何判定「真正結束租借」=>有提前結束租借紐
      - [x] 目前到期顯示逾期未使用，要讓他用時顯示使用(使用中、使用完畢)=>QRCode&模擬紐 連線  
  - [x] Components-付款過程的倒數計時器
        src/ui/PaymentTimer.jsx
      - [x] (NEW)重整ReceiptPage頁面就會重啟計時器
  - [ ] Functions-逾期收費=>通知中心會顯示提醒卡片&有紅點 & Order上要寫紅字
      - [ ]後端狀態要有【已逾期】
  - [ ] Functions-到期提醒=>通知中心會顯示提醒卡片&有紅點
  - [ ] 狀態State-租櫃10分鐘內付款>>【但也要在開始租前先付】
  - [ ] Bug-ReceiptPage按取消並回上一頁 但訂單卻被記錄成為尚未付款

  - [ ] 狀態State-ReceiptPage(十分鐘到期後，畫面重整要消失)
  - [ ] 狀態State-密碼、QR Code等狀態要定時更新，而非需要重整才更新 
  - [ ] Flow-若已過十分鐘應該要按下付款後不能付款，而非點了綁定後才說不能用
  - [ ] Flow-若已綁定完付費方式，回前頁時應該就要顯示完成而不是再次按了付費 > 綁定時才說已付款且因此卡住無法跳轉確認頁面
  - [ ] Bug-惡意反覆「租借又取消」的濫用防護 or 包下所有櫃子後取消
  - [ ] Bug-前一位使用者未取物，影響下一位租借（清櫃緩衝）、現場櫃位&線上櫃位問題、開放多少比例租櫃
  - [ ] Bug-逾期多久(預約時間後多久沒來會釋出)


**基本資料夾**
node_modules：第三方代碼褲
src — App.css：目前主要顯示樣式
src — App.js：目前主要顯示內容，可以建立新的檔案再import進入口檔案中
src-index.js：整體網頁的入口
import React：提供React的Hook、元件的寫法
import ReactDom：讓我們可以使用render的方式顯示頁面的內容
src — package-lock.json：配置文件
src — package.json：配置文件，包含版本資訊、指令內容
