import { BrowserRouter, Routes, Route } from 'react-router-dom'
import HomePage from './pages/HomePage'
import RentPage from './pages/RentPage'
import ReceiptPage from './pages/ReceiptPage'
import ConfirmationPage from './pages/ConfirmationPage'
import PaymentPage from './pages/PaymentPage'
import SimulationPage from './pages/SimulationPage'
import './App.css'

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
      </Routes>
    </BrowserRouter>
  )
}
export default App