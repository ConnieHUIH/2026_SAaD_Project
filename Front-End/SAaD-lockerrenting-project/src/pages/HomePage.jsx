import { useNavigate } from 'react-router-dom'

export default function HomePage() {
  const navigate = useNavigate()

  // 假設點擊了「信義店」(ID: store-01)
  const handleSelectStore = (storeId) => {
    navigate(`/rent/${storeId}`) // 跳轉到 RentPage 並帶上店位 ID
  }

  return (
    <div style={{ padding: '20px' }}>
      <h1>台北捷運置物櫃預約系統</h1>
      <p>這裡之後會放地圖，點擊站位模擬跳轉：</p>
      
      <button onClick={() => handleSelectStore('store-01')} style={{ padding: '10px', fontSize: '16px' }}>
        📍 點擊進入：台北車站
      </button>
    </div>
  )
}