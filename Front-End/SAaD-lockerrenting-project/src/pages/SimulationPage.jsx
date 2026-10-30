import { useNavigate } from 'react-router-dom'

export default function SimulationPage() {
  const navigate = useNavigate()

  return (
    <div style={{ padding: '30px', maxWidth: '600px', margin: '0 auto', textAlign: 'center' }}>
      <h1>🗝️ Locker Simulation</h1>
      <p style={{ color: '#666', marginBottom: '20px' }}>模擬開櫃中：櫃門已開啟，請放入或取出您的物品。</p>
      
      <div style={{ 
        padding: '50px', 
        backgroundColor: '#e9ecef', 
        border: '2px dashed #adb5bd', 
        borderRadius: '12px',
        marginBottom: '20px',
        fontSize: '20px'
      }}>
        🟢 櫃位狀態：已解鎖 (Unlocked)
      </div>

      <button 
        onClick={() => navigate('/')}
        style={{ padding: '12px 24px', backgroundColor: '#343a40', fontSize: '16px' }}
      >
        🏠 返回主畫面 (Home)
      </button>
    </div>
  )
}