import { BrowserRouter, Routes, Route } from 'react-router-dom'
import HomePage from './pages/User/HomePage'
import RentPage from './pages/User/RentPage'
import ReceiptPage from './pages/User/ReceiptPage'
import ConfirmationPage from './pages/User/ConfirmationPage'
import PaymentPage from './pages/User/PaymentPage'
import SimulationPage from './pages/User/SimulationPage'
import './App.css'
import AuthPage from './pages/User/AuthPage';

function App() {
  return (
    <BrowserRouter>
      {/* 根據網址切換不同的頁面 */}
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/rent/:storeId" element={<RentPage />} />
        <Route path="/receipt" element={<ReceiptPage />} />
        <Route path="/confirmed" element={<ConfirmationPage />} />
        <Route path="/payment" element={<PaymentPage />} />
        <Route path="/simulation" element={<SimulationPage />} />
        <Route path="/login" element={<AuthPage mode="login" />} />
        <Route path="/register" element={<AuthPage mode="register" />} />
</Routes>
    </BrowserRouter>
  )
}
export default App