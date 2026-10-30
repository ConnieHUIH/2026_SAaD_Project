import { useNavigate } from 'react-router-dom'

export default function ConfirmationPage() {
  const navigate = useNavigate()

  return (
    <div style={{ padding: '50px', textAlign: 'center', maxWidth: '600px', margin: '0 auto' }}>
      <div style={{ fontSize: '50px', marginBottom: '10px' }}>🎉</div>
      <h1>Booking Confirmed!</h1>
      <p style={{ color: '#666', margin: '15px 0' }}>您的置物櫃已成功預約並完成付款！</p>
      
      <button 
        onClick={() => navigate('/simulation')}
        style={{ padding: '12px 24px', backgroundColor: '#007bff', fontSize: '16px' }}
      >
        🔓 前往置物櫃模擬 (Locker Simulation)
      </button>
    </div>
  )
}