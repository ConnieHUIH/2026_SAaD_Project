import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { getStoreById } from '../../data/stores'
import './PageBorder.css'
import BookingPanal from '../../components/ui/RentPage/BookingPanal'
import LockerGrid from '../../components/ui/RentPage/LockerGrid'

const HEADER_HEIGHT = 80

export default function RentPage() {
  const { storeId } = useParams()
  const navigate = useNavigate()
  const store = getStoreById(storeId)
  const [zoneIndex, setZoneIndex] = useState(0)
  const [selectedLocker, setSelectedLocker] = useState(null)
  const zone = store?.zones[zoneIndex]

  return (
    <div style={{ minHeight: '100vh' }}>
      {/* 標頭橫列:固定在頂端 */}
      <header style={{
        position: 'sticky',
        top: 0,
        zIndex: 900,
        height: `${HEADER_HEIGHT}px`,
        boxSizing: 'border-box',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 24px',
        backgroundColor: 'var(--card-bg)',
        borderBottom: '1px solid var(--border)'
      }}>
        {/* 左側:回前頁 + 站名 */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <button
            className="btn-secondary"
            style={{ borderRadius: '8px', height: '36px' }}
            onClick={() => navigate('/')}
          >
            ⬅
          </button>
          <h2 style={{ fontSize: '20px' }}>{store?.name || '未知站點'}</h2>
        </div>
      </header>

      <main style={{ maxWidth: '1100px', margin: '0 auto', padding: '20px 24px 60px' }}>
        {/* 圖片區 */}
        <div className="border-demo" style={{ height: '260px', boxSizing: 'border-box', marginBottom: '24px' }}>
          🚧 現場照片 / 站點示意(待開發)
        </div>

        {/* 雙欄:左 內容,右 sticky 帳單 */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: '1.6fr 1fr',
          gap: '24px',
          alignItems: 'start'
        }}>
          {/* 左欄 */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div className="border-demo" style={{ textAlign: 'left' }}>
              🚧 站點名稱與簡介(待開發)
            </div>

            {/* 櫃位選擇區 */}
            <div className="border-demo" style={{ textAlign: 'left' }}>
              {/* 只有多區才顯示區域切換 */}
              {store?.zones.length > 1 && (
                <div style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
                  {store.zones.map((z, i) => (
                    <button
                      key={z.name}
                      className="btn-secondary"
                      style={{
                        borderRadius: '8px',
                        height: '36px',
                        ...(i === zoneIndex && {
                          backgroundColor: 'var(--btn-hover-bg)',
                          color: 'var(--btn-hover-text)'
                        })
                      }}
                      onClick={() => {
                        setZoneIndex(i)
                        setSelectedLocker(null) // 換區清掉已選
                      }}
                    >
                      {z.name}
                    </button>
                  ))}
                </div>
              )}

              {zone && (
                <LockerGrid
                  zone={zone}
                  selectedId={selectedLocker?.id}
                  onSelect={setSelectedLocker}
                />
              )}
            </div>
          </div>

          {/* 右欄:sticky 帳單 */}
          <BookingPanal
            top={HEADER_HEIGHT + 16}
            selectedLocker={selectedLocker}
            onConfirm={() => navigate('/receipt')}
          />
        </div>

        {/* 詳細資訊:全寬 */}
        <div className="border-demo" style={{ marginTop: '32px', minHeight: '300px' }}>
          🚧 詳細資訊:尺寸對照、營業時間、使用規則、交通(待開發)
        </div>
      </main>
    </div>
  )
}