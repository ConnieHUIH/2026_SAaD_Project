import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import TopBar from '../../components/ui/homepage/TopBar'
import { apiRequest } from '../../utils/auth'
import useRequireLogin from '../../utils/useRequireLogin'
import './AccountPages.css'
import './OrdersPage.css'

// 「進行中」分頁包含的狀態,其他都算歷史紀錄
// (已付款但時段結束都沒來用的訂單,後端會回傳 missed「逾期未使用」,自動歸到歷史紀錄)
const ACTIVE_STATUSES = ['pending_payment', 'paid', 'in_use', 'overdued']

const REFRESH_MS = 30 * 1000 // 每 30 秒重新整理一次

// 狀態標籤顏色(和首頁的狀態色同一組)
const STATUS_COLORS = {
  pending_payment: '#ffc107',
  paid: '#7da6c3',
  in_use: '#28a745',
  completed: '#6c757d',
  moved: '#ea7c1c',
  cancelled: '#adb5bd',
  expired: '#adb5bd',
  missed: '#adb5bd',
  overdued: '#9b1cea'
}

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六']
const pad = (n) => String(n).padStart(2, '0')
const formatDay = (d) => `${d.getMonth() + 1}/${d.getDate()}（${WEEKDAYS[d.getDay()]}）`
const formatTime = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`

// 同一天:11/10（二）15:00 – 17:00;跨天:11/10（二）23:00 – 11/11（三）07:00
function formatRange(startIso, endIso) {
  const start = new Date(startIso)
  const end = new Date(endIso)
  return start.toDateString() === end.toDateString()
    ? `${formatDay(start)} ${formatTime(start)} – ${formatTime(end)}`
    : `${formatDay(start)} ${formatTime(start)} – ${formatDay(end)} ${formatTime(end)}`
}

export default function OrdersPage() {
  const navigate = useNavigate()
  const [user] = useRequireLogin() // 沒登入會被帶去登入頁
  const [orders, setOrders] = useState(null) // null = 載入中
  const [error, setError] = useState('')
  const [tab, setTab] = useState('active') // active = 進行中;history = 歷史紀錄
  const [confirming, setConfirming] = useState(null) // 正在確認取消的訂單編號
  const [busy, setBusy] = useState(false)
  const [reloadKey, setReloadKey] = useState(0) // 加 1 就會重新抓一次訂單
  const [now, setNow] = useState(() => Date.now())

  // 定時更新:時段結束的訂單會移到歷史紀錄,QR Code 到開始時間會自動生效
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now())
      setReloadKey((k) => k + 1)
    }, REFRESH_MS)
    return () => clearInterval(timer)
  }, [])

  // 登入確認後抓「我的預約」
  useEffect(() => {
    if (!user) return
    let alive = true
    apiRequest('/api/reservations/mine').then((res) => {
      if (!alive) return
      if (res.ok) {
        setOrders(res.data)
      } else {
        setError(res.message)
        setOrders([])
      }
    })
    return () => { alive = false }
  }, [user, reloadKey])

  const cancelOrder = async (orderNo) => {
    setBusy(true)
    setError('')
    const res = await apiRequest(`/api/reservations/${orderNo}/cancel`, { method: 'POST' })
    setBusy(false)
    setConfirming(null)
    if (!res.ok) setError(res.message)
    setReloadKey((k) => k + 1)
  }

  const [deleting, setDeleting] = useState(null) // 正在確認刪除的訂單編號

  const deleteOrder = async (orderNo) => {
    setBusy(true)
    setError('')
    const res = await apiRequest(`/api/reservations/${orderNo}`, { method: 'DELETE' })
    setBusy(false)
    setDeleting(null)
    if (!res.ok) setError(res.message)
    setReloadKey((k) => k + 1)
  }

  const all = orders || []
  const activeOrders = all.filter((o) => ACTIVE_STATUSES.includes(o.status))
  const historyOrders = all.filter((o) => !ACTIVE_STATUSES.includes(o.status))
  const list = tab === 'active' ? activeOrders : historyOrders

  return (
    <div className="account-page">
      <TopBar />

      <main className="account-main">
        <div className="account-heading">
          <button className="btn-secondary account-back" onClick={() => navigate('/')}>⬅ 回地圖</button>
          <h2>預約查看</h2>
        </div>

        {/* 分頁:進行中 / 歷史紀錄 */}
        <div className="orders-tabs" role="tablist">
          <button role="tab" aria-selected={tab === 'active'}
                  className={`orders-tab${tab === 'active' ? ' is-active' : ''}`}
                  onClick={() => setTab('active')}>
            進行中 <span className="orders-count">{activeOrders.length}</span>
          </button>
          <button role="tab" aria-selected={tab === 'history'}
                  className={`orders-tab${tab === 'history' ? ' is-active' : ''}`}
                  onClick={() => setTab('history')}>
            歷史紀錄 <span className="orders-count">{historyOrders.length}</span>
          </button>
        </div>

        {error && <p className="account-message is-error">{error}</p>}

        {!user || orders === null ? (
          <p className="account-loading">載入中…</p>
        ) : list.length === 0 ? (
          <div className="account-card orders-empty">
            <p>{tab === 'active' ? '目前沒有進行中的預約' : '還沒有歷史紀錄'}</p>
            <button className="account-btn" onClick={() => navigate('/')}>去地圖預約</button>
          </div>
        ) : (
          list.map((order) => (
            <OrderCard
              key={order.orderNo}
              order={order}
              now={now}
              confirming={confirming === order.orderNo}
              busy={busy}
              onAskCancel={() => setConfirming(order.orderNo)}
              onKeep={() => setConfirming(null)}
              onCancel={() => cancelOrder(order.orderNo)}
              deleting={deleting === order.orderNo}
              onAskDelete={() => setDeleting(order.orderNo)}
              onKeepRecord={() => setDeleting(null)}
              onDelete={() => deleteOrder(order.orderNo)}
            />
          ))
        )}
      </main>
    </div>
  )
}

// 一筆訂單的卡片
function OrderCard({ order, now, confirming, busy, onAskCancel, onKeep, onCancel,
                    deleting, onAskDelete, onKeepRecord, onDelete }) {
  const navigate = useNavigate()
  const canCancel = order.status === 'pending_payment' || order.status === 'paid'
  const canDelete = order.status === 'expired' || order.status === 'cancelled'
  const isVoid = order.status === 'expired' || order.status === 'cancelled'
  const total = isVoid ? 0 : order.amount + order.extraAmount
  const isPending = order.status === 'pending_payment'
  const holdExpired = order.holdExpiresAt && new Date(order.holdExpiresAt).getTime() <= now

  const detailLabel = isPending && !holdExpired
    ? '查看詳情 / 前往付款'
    : (order.status === 'paid' || order.status === 'in_use')
      ? '查看詳情 / 開櫃憑證'
      : '查看詳情'

  return (
    <article className="account-card order-card"
             style={{ '--status-color': STATUS_COLORS[order.status] || '#6c757d' }}>
      <div className="order-top">
        <div>
          <h3 className="order-station">{order.station.name}</h3>
          <p className="order-place">
            {order.zone.location}・{order.locker.sizeName} {order.locker.code}
          </p>
        </div>
        <span className="order-status">{order.statusText}</span>
      </div>

      <dl className="order-details">
        <div>
          <dt>編號</dt>
          {/* 隨機碼編號(例如 SAAD-20261123-K7Q2M9),點一下就能整串選取複製 */}
          <dd className="order-no">{order.orderNo}</dd>
        </div>
        <div>
          <dt>時段</dt>
          <dd>{formatRange(order.start, order.end)}</dd>
        </div>
        <div>
          <dt>金額</dt>
          <dd>
            NT$ {total}
            {order.extraAmount > 0 && <span className="order-extra">（含逾時加收 {order.extraAmount} 元）</span>}
          </dd>
        </div>
      </dl>

      {/* 已寄物但超過結束時間:東西還在櫃子裡,留在進行中提醒取件 */}
      {order.overdue && (
        <p className="order-note is-overdue">
          已超過預約結束時間，請盡快取件；取件時會依逾時時數加收費用
        </p>
      )}

      {order.status === 'pending_payment' && order.holdExpiresAt && (
        <p className="order-note">
          請在 {formatTime(new Date(order.holdExpiresAt))} 前完成付款，逾時會自動取消
        </p>
      )}

      <div className="order-footer" style={{ justifyContent: 'flex-end' }}>

        <div className="order-actions">
            {/* 改成跳轉詳情頁 */}
            <button
              type="button"
              className="btn-secondary"
              onClick={() => navigate(`/orders/${order.orderNo}`, { state: { order } })}
            >
              {detailLabel}
            </button>

        {canDelete && (deleting ? (
          <div className="order-actions">
            <span>確定要刪除這筆紀錄嗎？</span>
            <button className="btn-secondary" onClick={onKeepRecord} disabled={busy}>先不要</button>
            <button className="order-cancel-btn" onClick={onDelete} disabled={busy}>
              {busy ? '刪除中…' : '確定刪除'}
            </button>
          </div>
        ) : (
          <button className="btn-secondary" onClick={onAskDelete}>刪除紀錄</button>
        ))}

            {isPending && holdExpired && (
              <p style={{ fontSize: '13px', color: '#d32f2f', textAlign: 'center' }}>
                付款時間已逾時，請重新預約。
              </p>
            )}

            {canCancel && (confirming ? (
              <div className="order-actions">
                <span>確定要取消這筆預約嗎？</span>
                <button className="btn-secondary" onClick={onKeep} disabled={busy}>先不要</button>
                <button className="order-cancel-btn" onClick={onCancel} disabled={busy}>
                  {busy ? '取消中…' : '確定取消'}
                </button>
              </div>
            ) : (
              <button className="btn-secondary" onClick={onAskCancel}>取消預約</button>
            ))}
        </div>
      </div>

    </article>
  )
}
