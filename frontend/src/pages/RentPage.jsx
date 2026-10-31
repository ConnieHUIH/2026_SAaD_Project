import { useParams, useNavigate } from 'react-router-dom'

export default function RentPage() {
  const { storeId } = useParams()
  const navigate = useNavigate()

  return (
    <div style={{ padding: '30px', maxWidth: '600px', margin: '0 auto' }}>
      <h1>📦 置物櫃預約畫面</h1>
      <p style={{ color: '#666', marginBottom: '20px' }}>
        目前店位 ID：<strong>{storeId}</strong>
      </p>

      <div style={{ 
        padding: '40px', 
        backgroundColor: '#fff', 
        border: '2px dashed #ccc', 
        borderRadius: '12px',
        textAlign: 'center',
        marginBottom: '20px'
      }}>
        <p style={{ fontSize: '18px', color: '#888' }}>🚧 置物櫃選擇區（待開發...）</p>
      </div>

      <div style={{ display: 'flex', gap: '10px' }}>
        <button 
          onClick={() => navigate('/')}
          style={{ padding: '12px 20px', backgroundColor: '#6c757d' }}
        >
          🏠 回到主畫面
        </button>
        <button 
          onClick={() => navigate('/receipt')}
          style={{ padding: '12px 20px', backgroundColor: '#28a745', flex: 1 }}
        >
          ✅ 選好櫃子，前往憑證頁
        </button>
      </div>
    </div>
  )
}