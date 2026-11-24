import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { getStoreById } from '../../data/stores'
import { validateRange } from '../../utils/pricing'
import InnerPageTopBar from '../../components/ui/InnerPageTopBar'
import BookingPanal from '../../components/ui/RentPage/BookingPanal'
import TimeSelection from '../../components/ui/RentPage/TimeSelection'
import ZoneTab from '../../components/ui/RentPage/ZoneTab'
import LockerGrid from '../../components/ui/RentPage/LockerGrid'
import { LOCKER_LAYOUTS } from '../../data/lockerslayout'
import DetailInfo from '../../components/ui/RentPage/DetailInfo'
import { authHeader, getCurrentUser } from '../../utils/auth'

const HEADER_HEIGHT = 80

// 各站現場照片(檔案放在 frontend/public/StationLockerPhoto/)
const STATION_PHOTOS = {
  'store-taipei-station':'/StationLockersPhoto/taipeistation.jpg',
  'store-songshan-airport': '/StationLockersPhoto/airportstation.jpg',
  'store-taipei-arena': '/StationLockersPhoto/arenastation.jpg',
  'store-memorial-hall': '/StationLockersPhoto/memorialhallstation.jpg'
}

// 轉成 <input type="datetime-local"> 用的字串 'YYYY-MM-DDTHH:MM'
const toInput = (d) => {
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}

// 小時制預設:下一個整點起 2 小時
function hourlyRange() {
  const start = new Date()
  start.setHours(start.getHours() + 1, 0, 0, 0)
  const end = new Date(start.getTime() + 2 * 3600 * 1000)
  return { start: toInput(start), end: toInput(end) }
}

// 日租預設:下一個整點起,滿 24 小時(可跨日)
function dailyRange() {
  const start = new Date()
  start.setHours(start.getHours() + 1, 0, 0, 0)
  const end = new Date(start.getTime() + 24 * 3600 * 1000)
  return { start: toInput(start), end: toInput(end) }
}

export default function RentPage() {
  const { storeId } = useParams()
  const navigate = useNavigate()
  const store = getStoreById(storeId)

  const isLoggedIn = Boolean(authHeader().Authorization)
  // 管理者帳號只用來管理、不能預約(後端也會擋,回 403);頁面還是可以看,方便確認使用者看到的畫面
  const isAdmin = isLoggedIn && getCurrentUser()?.role === 'admin'
  const handleLogin = () => {
    navigate('/login', { state: { from: `/rent/${storeId}` } })
  }  
  const [mode, setMode] = useState('hourly')      // 'hourly' 小時制 | 'daily' 日租
  const [range, setRange] = useState(hourlyRange)
  const [zones, setZones] = useState([])          // 後端回傳的逐格資料
  const [prices, setPrices] = useState(null)      // 後端回傳的每小時價格 { large, small }(管理者後台可以改)
  const [error, setError] = useState('')
  const [bookError, setBookError] = useState('')
  const [zoneIndex, setZoneIndex] = useState(0)
  const [selectedLocker, setSelectedLocker] = useState(null)

  useEffect(() => {
  window.scrollTo(0, 0)
  }, [storeId])

  // 時段改變 → 重新向後端要每格能不能租
  useEffect(() => {
    setSelectedLocker(null)

    // 時間限制驗證
    const msg = validateRange(range.start, range.end)
    if (msg) {
      setZones([])
      setError(msg)
      return
    }

    fetch(`/api/stations/${storeId}/lockers?start=${range.start}&end=${range.end}`)
      .then(async (res) => {
        const text = await res.text()
        if (!text) throw new Error('連不到後端,請確認後端已啟動')
        const data = JSON.parse(text)
        if (!res.ok) throw new Error(data.detail || `HTTP ${res.status}`)
        return data
      })
      .then((data) => {
        setZones(data.zones)
        setPrices(Object.fromEntries((data.sizes || []).map((s) => [s.size, s.pricePerHour])))
        setError('')
      })
      .catch((err) => { setZones([]); setError(err.message) })
  }, [storeId, range.start, range.end])

  const zone = zones[zoneIndex]

  // 本站(目前選的區)提供的尺寸:合併所有櫃組、去重
  const layout = LOCKER_LAYOUTS[storeId]?.[zone?.name]

  const sizeText = [...new Set(
    Object.values(LOCKER_LAYOUTS[storeId] ?? {})
      .flatMap((z) => z.modules ?? [])
      .flatMap((m) => Object.values(m.sizes ?? {}))
  )].join(' | ')

  // 確認預訂 → 建立訂單,成功後帶著訂單到付款頁
  const handleConfirm = async () => {
    setBookError('')
    const token = localStorage.getItem('token') // key 名稱要和登入頁存的一致
    const res = await fetch('/api/reservations', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeader()
      },
      body: JSON.stringify({
        lockerId: selectedLocker.id,
        start: range.start,
        end: range.end,
        agreeTerms: true
      })
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) { setBookError(data.detail || '預約失敗'); return }
    navigate('/receipt', { state: { order: data } })
  }

  // 日租的「結束日」顯示:實際結束是隔天 00:00,所以往前推一分鐘取日期
  const endDateShown = toInput(new Date(new Date(range.end) - 60000)).slice(0, 10)

  return (
    // 點空白處取消選取櫃子
    <div style={{ minHeight: '100vh' }} onClick={() => setSelectedLocker(null)}>
      
      {/* 標頭橫列:固定在頂端 */}
      <InnerPageTopBar />

      <main style={{ maxWidth: '1100px', margin: '0 auto', padding: '20px 24px 60px' }}>

        {/* 中間內容塊(上面是標頭，下面是底部) */}
        {/* 切雙欄:左 內容,右 Panal(minmax(0,…) 避免左欄被櫃牆撐開、擠壓右欄) */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1.6fr) minmax(320px, 1fr)',
          gap: '24px',
        }}>

          {/* 左欄 */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>

            {/* 左欄:站點資訊區*/}
            <div style={{ textAlign: 'left' }}>
              <div style={{ fontWeight: 'bold', fontSize: '30px' }}>{store.name}</div>
              <div style={{ fontSize: '15px' }}>地址：{store.address}</div>
              <div style={{ fontSize: '15px'}}>捷運線：{store.line}</div>
              {/* 動態顯示本站提供的尺寸與詳細規格 */}
              <div style={{ fontSize: '15px', padding: '6px 0px', color: '#7da6c3' }}>
                <span>本站提供的置物櫃尺寸：</span>
                <span style={{ fontSize: '14px' }}>{sizeText || '尺寸資料待補'}</span>
              </div>
            </div>

            {/* 左欄:圖片區 */}
            <div style={{ 
              height: '300px', 
              borderRadius: '8px', 
              boxSizing: 'border-box', 
              marginBottom: '12px', 
              padding: 0, 
              overflow: 'hidden' }}>
              {STATION_PHOTOS[storeId] ? (
                <img
                  src={STATION_PHOTOS[storeId]}
                  alt={`${store?.name ?? ''}置物櫃現場`}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              ) : (
                <p style={{ padding: '40px' }}>目前沒有現場圖片</p>
              )}
            </div>

            {/* 左欄:時段選擇區 */}
            <TimeSelection
              mode={mode}
              range={range}
              setMode={setMode}
              setRange={setRange}
              setBookError={setBookError}
              dailyRange={dailyRange}
              hourlyRange={hourlyRange}
              toInput={toInput}
              endDateShown={endDateShown}
            />

            {/* 左欄:櫃位選擇區 */}
            <div style={{ 
              textAlign: 'left', 
              padding: '20px 24px',
              backgroundColor: 'var(--card-bg)',
              borderRadius: '10px',
              boxShadow: '0 1px 3px var(--shadow)',
              color: 'var(--text-main, inherit)',
              fontSize: '15px'
              }}>
              {error && <p style={{ color: '#dc3545' }}>{error}</p>}

              {/* 區域切換元件 */}
              <ZoneTab
                zones={zones}
                zoneIndex={zoneIndex}
                setZoneIndex={setZoneIndex}
                setSelectedLocker={setSelectedLocker}
              />

              {/* LockerGrid */}
              {zone && (
                <LockerGrid
                  zone={zone}
                  layout={LOCKER_LAYOUTS[storeId]?.[zone.name]}
                  selectedId={selectedLocker?.id}
                  onSelect={setSelectedLocker}
                />
              )}
              {!zone && !error && <p>載入櫃位中…</p>}
            </div>
          </div>

          {/* 右欄:BookingPanal */}
          <BookingPanal
            top={HEADER_HEIGHT + 16}
            selectedLocker={selectedLocker}
            zoneName={zone?.name}
            prices={prices}
            range={range}
            mode={mode}
            error={bookError}
            isLoggedIn={isLoggedIn}
            isAdmin={isAdmin}
            onLogin={handleLogin}
            onConfirm={handleConfirm}
          />
        </div>

        {/* 底部 */}

        {/* 底部:分割線(BookingPanal停止停留右側頁面) */}
        <hr style={{
          border: 'none',
          borderTop: '2px solid white',
          margin: '50px 20px 0px 0px',
        }} />

        {/* 底部:詳細資訊 */}
        <DetailInfo />

      </main>
    </div>
  )
}