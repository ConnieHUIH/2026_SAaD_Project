import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { apiRequest, getToken, AUTH_CHANGE_EVENT } from '../../utils/auth'
import './HardwareDemo.css'

const POLL_INTERVAL = 2500
const HIDDEN_PATHS = ['/locker-open', '/confirm-pay'] // 手機扮演「機台」的頁面,不顯示關櫃視窗

export default function HardwareDemo() {
  const { pathname } = useLocation()
  const hiddenHere = HIDDEN_PATHS.some((p) => pathname.startsWith(p))

  const [operations, setOperations] = useState([])
  const [activeOperation, setActiveOperation] = useState(null)
  const [isClosing, setIsClosing] = useState(false)
  const [error, setError] = useState('')

  // 已按 X 關閉的操作,不要每次輪詢又重新跳出
  const dismissedRef = useRef(new Set())

  // 定期向後端查詢尚未關櫃的操作
  useEffect(() => {
    if (hiddenHere) {
      setOperations([])
      setActiveOperation(null)
      return
    }
    let alive = true

    const loadOperations = async () => {
      if (!getToken()) {
        if (alive) { setOperations([]); setActiveOperation(null) }
        return
      }
      if (document.hidden) return
      const res = await apiRequest('/api/reservations/notifications/locker-open')
      if (!alive) return
      if (res.ok) setOperations(res.data)
      else if (res.status === 401) { setOperations([]); setActiveOperation(null) }
    }

    loadOperations()
    const timer = setInterval(loadOperations, POLL_INTERVAL)
    window.addEventListener(AUTH_CHANGE_EVENT, loadOperations)

    // 通知中心點「返回關櫃」時
    const handleOpenFromNotification = (event) => {
      if (event.detail) { setActiveOperation(event.detail); setError('') }
    }
    window.addEventListener('open-locker-operation', handleOpenFromNotification)

    return () => {
      alive = false
      clearInterval(timer)
      window.removeEventListener(AUTH_CHANGE_EVENT, loadOperations)
      window.removeEventListener('open-locker-operation', handleOpenFromNotification)
    }
  }, [hiddenHere])

  // 偵測新的未關櫃操作,自動跳出視窗
  useEffect(() => {
    if (hiddenHere || activeOperation) return
    const next = operations.find((item) => !dismissedRef.current.has(item.operationId))
    if (next) { setActiveOperation(next); setError('') }
  }, [operations, activeOperation, hiddenHere])

  // 按 X:只關閉畫面,不代表實體櫃門關閉
  const handleDismiss = () => {
    if (!activeOperation) return
    dismissedRef.current.add(activeOperation.operationId)
    setActiveOperation(null)
    setError('')
  }

  // 按下關櫃:呼叫後端
  const handleCloseLocker = async () => {
    if (!activeOperation || isClosing) return
    setIsClosing(true)
    setError('')

    const res = await apiRequest(
      `/api/reservations/${encodeURIComponent(activeOperation.orderNo)}/close-locker`,
      { method: 'POST', body: { operationId: activeOperation.operationId } }
    )

    if (!res.ok) {
      setError(res.message || '關櫃失敗，請稍後再試')
      setIsClosing(false)
      return
    }

    dismissedRef.current.add(activeOperation.operationId)
    setActiveOperation(null)
    setIsClosing(false)

    const refreshed = await apiRequest('/api/reservations/notifications/locker-open')
    if (refreshed.ok) setOperations(refreshed.data)

    window.dispatchEvent(new Event('locker-notifications-updated'))
    window.dispatchEvent(new CustomEvent('locker-operation-completed', { detail: res.data }))
  }

  if (hiddenHere || !activeOperation) return null

  const isDeposit = activeOperation.action === 'deposit'

  return (
    <div className="hw-backdrop">
      <div className="hw-box" role="dialog" aria-modal="true" aria-labelledby="hardware-demo-title">
        {/* X:離開視窗,但不代表關櫃 */}
        <button className="hw-x" onClick={handleDismiss} aria-label="關閉視窗" disabled={isClosing}>×</button>

        <span className="hw-badge">{isDeposit ? '寄物' : '取件'}</span>
        <h2 id="hardware-demo-title" className="hw-title">
          {isDeposit ? '置物櫃寄物操作' : '置物櫃取件操作'}
        </h2>
        <p className="hw-place">
          {activeOperation.stationName} · {activeOperation.zoneName} · {activeOperation.lockerCode}
        </p>

        <div className="hw-image">
          <img src="/lockerMarker-green.svg" alt="置物櫃" />
        </div>

        <div className="hw-status">
          <span className="hw-dot" />
          櫃門開啟中
        </div>

        <p className="hw-desc">
          {isDeposit
            ? '請將物品放入置物櫃，確認物品放妥後，按下方按鈕模擬關閉櫃門。'
            : '請取出置物櫃內的所有物品，確認取件完成後，按下方按鈕模擬關閉櫃門。'}
        </p>

        {error && <p className="hw-error">{error}</p>}

        <button className="pay-btn" onClick={handleCloseLocker} disabled={isClosing}>
          {isClosing ? '關櫃中...' : '關閉櫃門'}
        </button>

        <p className="hw-note">按下 X 僅會關閉此視窗，櫃門仍維持開啟狀態。</p>
      </div>
    </div>
  )
}