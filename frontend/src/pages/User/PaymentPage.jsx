import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import InnerPageTopBar from '../../components/ui/InnerPageTopBar'

export default function PaymentPage() {
  const navigate = useNavigate()
  const [payMethod, setPayMethod] = useState('creditCard')

  const handlePaySubmit = () => {
    // 模擬串接金流成功，跳轉到成功頁面
    navigate('/confirmed')
  }

  return (
    <div style={{ padding: '30px', maxWidth: '600px', margin: '0 auto' }}>
      < InnerPageTopBar />
      <h1>💳 選擇付款方式</h1>
      <p style={{ color: '#666', marginBottom: '20px' }}>應付總金額：<strong style={{ color: '#d9534f', fontSize: '20px' }}>$60 NTD</strong></p>

      <div style={{ background: '#fff', padding: '20px', borderRadius: '8px', border: '1px solid #ddd', marginBottom: '20px' }}>
        <label style={{ display: 'block', marginBottom: '10px', cursor: 'pointer' }}>
          <input 
            type="radio" 
            name="payMethod" 
            checked={payMethod === 'creditCard'} 
            onChange={() => setPayMethod('creditCard')}
            style={{ marginRight: '8px' }}
          />
          信用卡線上支付 (Credit Card)
        </label>
        
        <label style={{ display: 'block', cursor: 'pointer' }}>
          <input 
            type="radio" 
            name="payMethod" 
            checked={payMethod === 'linePay'} 
            onChange={() => setPayMethod('linePay')}
            style={{ marginRight: '8px' }}
          />
          Line Pay / 行動支付
        </label>
      </div>

      <div style={{ display: 'flex', gap: '10px' }}>
        <button 
          onClick={() => navigate('/receipt')}
          style={{ padding: '12px 20px', backgroundColor: '#6c757d' }}
        >
          返回憑證
        </button>
        <button 
          onClick={handlePaySubmit}
          style={{ padding: '12px 20px', backgroundColor: '#28a745', flex: 1, fontWeight: 'bold' }}
        >
          確認送出並付款 ($60)
        </button>
      </div>
    </div>
  )
}