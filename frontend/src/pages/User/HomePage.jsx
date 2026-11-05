import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import ThemeToggle from '../../components/ui/ThemeToggle'
import StationModal from '../../components/ui/homepage/StationModal'
import { STORES } from '../../data/stores'
import { getAvailable, getTotal, getStatus, getLargeAvailable, getSmallAvailable } from '../../utils/lockers'
import TopBar from '../../components/ui/homepage/TopBar'
import InstructionModal from '../../components/ui/homepage/InstructionModal'
import FilterBar from '../../components/ui/homepage/FilterBar'
import MapArea from '../../components/ui/homepage/MapArea'

export default function HomePage() {
  const [selectedStore, setSelectedStore] = useState(null) // null = 還沒選站點
  const [modalStation, setModalStation] = useState(null) // null = 視窗關著
  const [filter, setFilter] = useState('all') // 篩選條件: all / large / small / both
  const navigate = useNavigate() // 用於程式導頁

  // 根據 filter 過濾店鋪清單
  const filteredStores = STORES.filter((store) => {
    const large = getLargeAvailable(store) > 0
    const small = getSmallAvailable(store) > 0
    if (filter === 'large') return large
    if (filter === 'small') return small
    if (filter === 'both') return large && small
    return true
  })

  // 選中店鋪的剩餘櫃位數
  const selectedAvailable = selectedStore ? getAvailable(selectedStore) : 0

  // 點「預約」按鈕 → 跳轉到租借頁
  const handleGoToRent = (storeId) => {
    navigate(`/rent/${storeId}`)
  }

  return (
    // 點空白處 → 取消選取
    <div
      onClick={() => setSelectedStore(null)}
      style={{ minHeight: '100vh', padding: '100px 20px 20px' }}
    >
    {/* 主要內容區塊 */}
      <div style={{ maxWidth: '900px', margin: '0 auto' }}>
        <ThemeToggle /> {/* 深色模式切換按鈕 */}
        <TopBar /> {/* 頂部導引列 */}
        <FilterBar value={filter} onChange={setFilter} /> {/* 篩選列 */}
        <InstructionModal /> {/* 標籤指示列 */}

        {/* 畫面主要區域：左側模擬地圖，右側店點列表 */}
        <div style={{ display: 'grid', gridTemplateColumns: '2.5fr 1fr', gap: '20px' }}>

          <MapArea
            stores={filteredStores}
            selectedStore={selectedStore}
            onSelect={setSelectedStore}
            getInfo={(store) => ({ available: getAvailable(store), total: getTotal(store) })}
          />

          {/* 店鋪清單選擇區==>把卡片改成設在Map上的dots*/}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <h3 style={{ margin: '0 0 5px 0', fontSize: '18px' }}>站點一覽</h3>

            {filteredStores.map((store) => {
              const isSelected = selectedStore?.id === store.id
              const status = getStatus(store)
              return (
                <div
                  key={store.id}
                  onClick={(e) => {
                    e.stopPropagation() // 點卡片不要觸發「點空白取消」
                    setSelectedStore(store)
                  }}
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
                    <strong
                      style={{
                        fontSize: isSelected ? '18px' : '16px',           // 【選中樣式】站名字級
                        color: isSelected ? 'var(--primary)' : 'var(--text)', // 【選中樣式】站名顏色
                        cursor: 'pointer',
                        textDecoration: 'underline'
                      }}
                      onClick={(e) => {
                        e.stopPropagation() // 避免同時觸發整張卡片的「選取」
                        setModalStation(store)
                      }}
                    >
                      {store.name}
                    </strong>
                  </div>          
                </div>
              )
            })}
          </div>

        </div>

        {/* 車站資訊視窗：點車站名稱才會出現,預約按鈕在裡面 */}
        {modalStation && (
          <StationModal
            station={modalStation}
            onClose={() => setModalStation(null)}
            onRent={() => handleGoToRent(modalStation.id)}
          />
        )}
        
      </div>
    </div>
  )
}