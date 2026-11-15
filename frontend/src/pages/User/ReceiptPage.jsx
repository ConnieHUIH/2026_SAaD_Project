import { useNavigate } from 'react-router-dom'
import InnerPageTopBar from '../../components/ui/InnerPageTopBar'

export default function ReceiptPage() {
  const navigate = useNavigate()

  return (
    <div style={{ padding: '30px', maxWidth: '600px', margin: '0 auto' }}>
      <InnerPageTopBar />
      <h1>🧾 預約憑證 / 結帳頁</h1>
      <div style={{ background: '#fff', padding: '20px', borderRadius: '8px', border: '1px solid #ddd', margin: '20px 0' }}>
        <p><strong>訂單編號：</strong> #SAAD-2026-001</p>
        <p><strong>租借時數：</strong> 2 小時</p>
        <p><strong>應付金額：</strong> $ 60 NTD</p>
      </div>
      
      <div style={{ display: 'flex', gap: '10px' }}>
        <button 
          onClick={() => navigate(-1)}
          style={{ padding: '12px 20px', backgroundColor: '#6c757d' }}
        >
          返回上一頁
        </button>
        <button 
          onClick={() => navigate('/payment')}
          style={{ padding: '12px 20px', backgroundColor: '#ffc107', color: '#000', fontWeight: 'bold', flex: 1 }}
        >
          💳 前往付款頁面 (Proceed to Payment)
        </button>
      </div>
    </div>
  )
}