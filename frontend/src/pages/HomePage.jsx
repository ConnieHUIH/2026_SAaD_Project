import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import ThemeToggle from '../components/ui/ThemeToggle'

// 模擬的店鋪地圖資料
const STORES = [
  {
    id: 'store-taipei-main',
    name: '台北車站店',
    address: '台北市中正區北平西路 3 號 B1',
    availableLockers: 8,
    totalLockers: 20,
    status: '空位充裕',
    tagColor: '#28a745'
  },
  {
    id: 'store-xinyi',
    name: '信義 A11 店',
    address: '台北市信義區松壽路 11 號 1F',
    availableLockers: 2,
    totalLockers: 15,
    status: '即將滿櫃',
    tagColor: '#ffc107'
  },
  {
    id: 'store-gongguan',
    name: '公館捷運站店',
    address: '台北市中正區羅斯福路四段 73 號',
    availableLockers: 0,
    totalLockers: 10,
    status: '已額滿',
    tagColor: '#dc3545'
  }
]

export default function HomePage() {
  const navigate = useNavigate()
  const [selectedStore, setSelectedStore] = useState(STORES[0]) // 預設選中第一家店

  const handleGoToRent = (storeId) => {
    navigate(`/rent/${storeId}`)
  }

  return (
    <div style={{ maxWidth: '900px', margin: '0 auto', padding: '20px' }}>
      <ThemeToggle /> {/* 深色模式切換按鈕 */}
      <header style={{ marginBottom: '20px' }}>
        <h1 style={{ fontSize: '24px', marginBottom: '8px' }}>🗺️ 智慧置物櫃 - 尋找周邊櫃位</h1>
        <p style={{ color: 'var(--text-muted)' }}>選擇您附近的站點以查看可用置物櫃並預約。</p>
      </header>

      {/* 畫面主要區域：左側模擬地圖，右側店點列表 */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>

        {/* 模擬地圖顯示區 */}
        <div style={{
          backgroundColor: 'var(--map-bg)',
          border: '2px dashed var(--map-border)',
          borderRadius: '12px',
          padding: '20px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          minHeight: '350px',
          textAlign: 'center'
        }}>
          <div style={{ fontSize: '40px', marginBottom: '10px' }}>📍</div>
          <h3 style={{ margin: '0 0 10px 0' }}>{selectedStore.name}</h3>
          <p style={{ color: 'var(--text-muted)', fontSize: '14px', marginBottom: '15px' }}>{selectedStore.address}</p>
          <div style={{
            backgroundColor: 'var(--badge-bg)',
            padding: '10px 16px',
            borderRadius: '20px',
            boxShadow: '0 2px 6px var(--shadow)',
            marginBottom: '20px'
          }}>
            可用櫃位：<strong>{selectedStore.availableLockers}</strong> / {selectedStore.totalLockers}
          </div>

          <button
            onClick={() => handleGoToRent(selectedStore.id)}
            disabled={selectedStore.availableLockers === 0}
            style={{
              padding: '10px 24px',
              backgroundColor: selectedStore.availableLockers > 0 ? '#007bff' : '#6c757d',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              fontSize: '16px',
              cursor: selectedStore.availableLockers > 0 ? 'pointer' : 'not-allowed'
            }}
          >
            {selectedStore.availableLockers > 0 ? '立即前往預約 ➔' : '該站點已滿櫃'}
          </button>
        </div>

        {/* 店鋪清單選擇區 */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <h3 style={{ margin: '0 0 5px 0', fontSize: '18px' }}>附近的站點</h3>

          {STORES.map((store) => {
            const isSelected = selectedStore.id === store.id
            return (
              <div
                key={store.id}
                onClick={() => setSelectedStore(store)}
                style={{
                  padding: '15px',
                  borderRadius: '10px',
                  backgroundColor: isSelected ? 'var(--card-bg)' : 'var(--bg)',
                  border: isSelected ? '2px solid var(--primary)' : '1px solid var(--border)',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                  boxShadow: isSelected ? '0 4px 10px rgba(0,123,255,0.15)' : 'none'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <strong style={{ fontSize: '16px' }}>{store.name}</strong>
                  <span style={{
                    fontSize: '12px',
                    padding: '2px 8px',
                    borderRadius: '12px',
                    backgroundColor: store.tagColor,
                    color: 'white'
                  }}>
                    {store.status}
                  </span>
                </div>
                <p style={{ margin: '0', fontSize: '13px', color: 'var(--text-muted)' }}>{store.address}</p>
              </div>
            )
          })}
        </div>

      </div>
    </div>
  )
}