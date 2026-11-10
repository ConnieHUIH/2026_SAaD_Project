import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import StationModal from '../../components/ui/homepage/StationModal'
import { STORES } from '../../data/stores'
import { getAvailable, getTotal, getStatus, getLargeAvailable, getSmallAvailable } from '../../utils/lockers'
import TopBar from '../../components/ui/homepage/TopBar'
import InstructionModal from '../../components/ui/homepage/InstructionModal'
import FilterBar from '../../components/ui/homepage/FilterBar'
import MapArea from '../../components/ui/homepage/MapArea'
import './HomePage.css'

export default function HomePage() {
  const [selectedStore, setSelectedStore] = useState(null) // null = 還沒選站點
  const [modalStation, setModalStation] = useState(null) // null = 視窗關著
  const [filter, setFilter] = useState('all') // 篩選條件: all / large / small / both
  const navigate = useNavigate() // 用於程式導頁
  const [stores, setStores] = useState(STORES) // 站點資料:先用 stores.js,後端有回應就換成後端資料

  // 從後端抓站點資料;後端沒開時沿用 data/stores.js 的資料
  useEffect(() => {
    fetch('/api/stations')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return res.json()
      })
      .then((data) => {
        setStores(data)
        console.info('[HomePage] 站點資料來自後端 API')
      })
      .catch((err) => {
        console.warn('[HomePage] 連不到後端,改用 data/stores.js 的資料:', err.message)
      })
  }, [])

  // 根據 filter 過濾店鋪清單
  const filteredStores = stores.filter((store) => {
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
    <div className="home-page" onClick={() => setSelectedStore(null)}>
      <TopBar /> {/* 頂部:標題、深淺色切換、使用者 */}

      {/* 三欄:左側篩選與圖例 / 中間地圖 / 右側站點列表 */}
      <main className="home-main">
        <aside className="home-sidebar">
          <FilterBar value={filter} onChange={setFilter} /> {/* 篩選列 */}
          <InstructionModal /> {/* 圖例 */}
        </aside>

        {/* 地圖 */}
        <section className="home-map">
          <MapArea
            stores={filteredStores}
            selectedStore={selectedStore}
            onSelect={setSelectedStore}
            onOpenModal={setModalStation}
          />
        </section>

        {/* 站點選擇區 */}
        <aside className="home-stations">
          <div className="home-stations-header">
            <strong>選擇站點</strong>
            <span>共 {filteredStores.length} 站</span>
          </div>

          <div className="home-stations-list">
            {filteredStores.length === 0 && (
              <p className="home-stations-empty">沒有符合篩選條件的站點</p>
            )}

            {filteredStores.map((store) => {
              const isSelected = selectedStore?.id === store.id
              const status = getStatus(store)
              const available = getAvailable(store)
              const total = getTotal(store)
              const percent = total ? Math.round((available / total) * 100) : 0
              return (
                <div
                  key={store.id}
                  className={`station-card${isSelected ? ' is-selected' : ''}`}
                  style={{ '--status-color': status.color }}
                  onClick={(e) => {
                    e.stopPropagation() // 點卡片不要觸發「點空白取消」
                    setSelectedStore(store)
                  }}
                >
                  <div className="station-card-top">
                    <strong
                      className="station-card-name"
                      onClick={(e) => {
                        e.stopPropagation() // 點站名直接開詳細視窗
                        setModalStation(store)
                      }}
                    >
                      {store.name}
                    </strong>
                    <span className="station-card-tag">{status.text}</span>
                  </div>
                  <p className="station-card-line">{store.line}</p>

                  <div className="station-card-bottom">
                    <span>可用 <b>{available}</b> / {total}</span>
                    <span>大 {getLargeAvailable(store)}・小 {getSmallAvailable(store)}</span>
                  </div>
                  <div className="station-card-bar">
                    <div style={{ width: `${percent}%` }} />
                  </div>

                  {/* 選中的站點才顯示按鈕 */}
                  {isSelected && (
                    <button
                      className="station-card-btn"
                      onClick={(e) => {
                        e.stopPropagation()
                        setModalStation(store)
                      }}
                    >
                      查看詳情・預約
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        </aside>
      </main>

      {/* 車站資訊視窗:點車站名稱才會出現,預約按鈕在裡面 */}
      {modalStation && (
        <StationModal
          station={modalStation}
          onClose={() => setModalStation(null)}
          onRent={() => handleGoToRent(modalStation.id)}
        />
      )}
    </div>
  )
}
