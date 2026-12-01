import { BrowserRouter, Routes, Route } from 'react-router-dom'
import HomePage from './pages/User/HomePage'
import RentPage from './pages/User/RentPage'
import ReceiptPage from './pages/User/ReceiptPage'
import ConfirmationPage from './pages/User/ConfirmationPage'
import './App.css'
import AuthPage from './pages/User/AuthPage';
import ProfilePage from './pages/User/ProfilePage'
import OrdersPage from './pages/User/OrdersPage'
import AdminPage from './pages/Admin/AdminPage'
import OrderDetailPage from './pages/User/OrderDetailPage'
import ConfirmPayPage from './components/ui/ConfirmPayPage'
import LockerOpenPage from './components/ui/LockerOpenPage'
import HardwareDemo from './components/hardware_ui/HardwareDemo'

function App() {
  return (
    <BrowserRouter>
      {/* 根據網址切換不同的頁面 */}
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/rent/:storeId" element={<RentPage />} />
        <Route path="/receipt" element={<ReceiptPage />} />
        <Route path="/confirmed" element={<ConfirmationPage />} />
        {/* key 不同:登入、註冊切換時表單會重新開始 */}
        <Route path="/login" element={<AuthPage key="login" mode="login" />} />
        <Route path="/register" element={<AuthPage key="register" mode="register" />} />
        {/* 要登入才能看 */}
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/orders" element={<OrdersPage />} />
        <Route path="/orders/:orderNo" element={<OrderDetailPage />} />
        {/* 跨裝置掃描顯示頁面 */}        
        <Route path="/confirm-pay" element={<ConfirmPayPage />} />
        <Route path="/locker-open" element={<LockerOpenPage />} />
        {/* 管理者端頁面 */}
        <Route path="/admin" element={<AdminPage />} />
        <Route path="/admin/*" element={<AdminPage />} />
      </Routes>
      {/* 全站共用的櫃門硬體模擬視窗 */}
      <HardwareDemo />
    </BrowserRouter>
  )
}
export default App
