import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import TopBar from '../../components/ui/homepage/TopBar'
import QRCodeDemo from '../../components/ui/ReceiptPage/QRCodeDemo'
import { getPublicOrigin } from '../../utils/publicOrigin'
import { apiRequest } from '../../utils/auth'
import useRequireLogin from '../../utils/useRequireLogin'
import './ConfirmationPage.css'

const PAY_LABEL = {
  linePay: 'LINE Pay',
  easyWallet: '悠遊付 EasyWallet',
  jkoPay: '街口支付',
  taiwanPay: '台灣 Pay',
  wechatPay: '微信支付',
  alipay: '支付寶',
  piWallet: 'Pi 拍錢包',
  gamaPay: '橘子支付',
  allPay: '歐付寶',
  pxPayPlus: '全盈 +PAY'
}

// 終態：不用再輪詢
const FINAL = ['completed', 'cancelled', 'expired', 'missed', 'moved']

export default function OrderDetailPage() {
  const { orderNo } = useParams()
  const navigate = useNavigate()
  const { state } = useLocation()
  const [user] = useRequireLogin()

  // 先吃列表頁帶過來的 order（秒開），同時向後端抓最新資料（防重整或狀態更新）
  const [order, setOrder] = useState(state?.order || null)
  const [loading, setLoading] = useState(!state?.order)
  const [error, setError] = useState('')
  const [now, setNow] = useState(Date.now())

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [orderNo])

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    if (!user || (order && FINAL.includes(order.status))) return
    let alive = true

    const load = async () => {
    const res = await apiRequest('/api/reservations/mine')
    if (!alive) return
    setLoading(false)
    if (!res.ok) {
      setError(res.message)
      return
    }
    const found = res.data.find((o) => o.orderNo === orderNo)
    if (!found) {
      setError('找不到該筆訂單資料')
      return
    }
    setError('')
    // 狀態、金額或逾時旗標有變才更新
    setOrder((prev) =>
      !prev || prev.status !== found.status || prev.extraAmount !== found.extraAmount
        ? found
        : prev
    )
    }

    load() // 進頁面先抓一次

    const t = setInterval(() => {
      if (document.hidden) return
      if (order && FINAL.includes(order.status)) return // 終態就停
      load()
    }, 3000)

    return () => {
      alive = false
      clearInterval(t)
    }
  }, [user, orderNo, order?.status])

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', backgroundColor: 'var(--bg)' }}>
        <TopBar />
        <main style={{ maxWidth: '520px', margin: '40px auto', textAlign: 'center' }}>
          <p>載入訂單詳情中…</p>
        </main>
      </div>
    )
  }

  if (error || !order) {
    return (
      <div style={{ minHeight: '100vh', backgroundColor: 'var(--bg)' }}>
        <TopBar />
        <main style={{ maxWidth: '520px', margin: '40px auto', padding: '0 20px', textAlign: 'center' }}>
          <p style={{ marginBottom: '16px' }}>{error || '找不到預約訂單資料'}</p>
          <button className="pay-btn" onClick={() => navigate('/orders')}>返回我的預約</button>
        </main>
      </div>
    )
  }

  const fmt = (s) => (s ? s.replace('T', ' ').slice(0, 16) : '—')
  const start = new Date(order.start)
  const showPass = (order.status === 'paid' || order.status === 'in_use' || order.status === 'overdued') && order.accessCode
  const isVoid = order.status === 'expired' || order.status === 'cancelled'
  const total = isVoid ? 0 : (order.amount || 0) + (order.extraAmount || 0)  
  const payText = PAY_LABEL[order.paymentMethod] || order.paymentMethod || '尚未付款'
  const isPending = order.status === 'pending_payment'
  const holdExpired = order.holdExpiresAt && new Date(order.holdExpiresAt).getTime() <= now

  return (
    <div style={{ minHeight: '100vh', backgroundColor: 'var(--bg)' }}>
      <main style={{ maxWidth: '520px', margin: '32px auto', padding: '0 20px 60px' }}>
        <div style={{ marginBottom: '16px' }}>
          <button className="btn-secondary" onClick={() => navigate('/orders')}>
            ⬅ 返回我的預約
          </button>
        </div>

        <div className="confirm-modal">
          {/* 頂部狀態標題區 */}
          <div className="confirm-header">
            <div style={{ fontSize: '20px', fontWeight: 'bold', marginBottom: '4px' }}>
              {order.statusText}
            </div>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
              訂單編號 {order.orderNo}
            </div>
          </div>

          <div style={{ padding: '24px' }}>
            {/* 只有「已付款」或「使用中」才顯示現場開櫃憑證 */}
            {showPass && (
              <div style={{
                backgroundColor: 'var(--map-bg, #f8f9fa)',
                border: '1.5px solid #7da6c3',
                borderRadius: '12px',
                padding: '20px',
                textAlign: 'center',
                marginBottom: '24px'
              }}>
                <div style={{ fontSize: '14px', fontWeight: 'bold', color: '#7da6c3', marginBottom: '12px' }}>
                  現場開關櫃 QR Code 憑證
                </div>

                <div style={{
                  width: '150px',
                  height: '150px',
                  backgroundColor: '#fff',
                  border: '1.5px solid var(--border)',
                  borderRadius: '10px',
                  margin: '0 auto 12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 2px 8px rgba(0,0,0,0.05)'
                }}>
                  <QRCodeDemo
                    value={`${getPublicOrigin()}/locker-open?orderNo=${order.orderNo}&code=${order.accessCode}`}
                    size={128}
                    isInactive={now < start.getTime()}
                    inactiveText={`${fmt(order.start)}\n準時生效`}
                  />
                </div>

                <div style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '4px' }}>
                  現場開關櫃密碼
                </div>
                <div style={{
                  fontSize: '22px',
                  fontWeight: 'bold',
                  letterSpacing: '4px',
                  color: 'var(--text)'
                }}>
                  {order.accessCode}
                </div>
              </div>
            )}

            {/* 完整預約與交易明細 */}
            <div style={{ marginBottom: '20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px', fontSize: '15px' }}>
                <span style={{ color: 'var(--text-muted)' }}>站點</span>
                <span>{order.station.name}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px', fontSize: '15px' }}>
                <span style={{ color: 'var(--text-muted)' }}>櫃位</span>
                <span>{order.zone.location} · {order.locker.sizeName} {order.locker.code}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px', fontSize: '15px' }}>
                <span style={{ color: 'var(--text-muted)' }}>開始時間</span>
                <span>{fmt(order.start)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px', fontSize: '15px' }}>
                <span style={{ color: 'var(--text-muted)' }}>結束時間</span>
                <span>{fmt(order.end)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px', fontSize: '15px' }}>
                <span style={{ color: 'var(--text-muted)' }}>支付方式</span>
                <span>{payText}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px', fontSize: '15px' }}>
                <span style={{ color: 'var(--text-muted)' }}>交易時間</span>
                <span>{fmt(order.paidAt || order.createdAt)}</span>
              </div>
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                paddingTop: '12px',
                borderTop: '1px solid var(--border)',
                fontSize: '15px'
              }}>
                <span style={{ color: 'var(--text-muted)' }}>{isVoid ? '應付總金額' : '租借總金額（租借開始後扣款）'}</span>
                <span style={{ fontWeight: 'bold', color: '#7da6c3', fontSize: '16px' }}>
                  NT$ {total}
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {isPending && !holdExpired && (
                <>
                  <p style={{ fontSize: '12px', color: 'var(--text-muted)', textAlign: 'center' }}>
                    請於 {fmt(order.holdExpiresAt)} 前完成付款，逾時訂單將自動失效。
                  </p>
                  <button
                    className="check-rent-btn"
                    onClick={() => navigate('/receipt', { state: { order } })}
                  >
                    前往付款
                  </button>
                </>
              )}
              {isPending && holdExpired && (
                <p style={{ fontSize: '13px', color: '#d32f2f', textAlign: 'center' }}>
                  付款時間已逾時，請重新預約。
                </p>
              )}
            </div>

          </div>
        </div>
      </main>
    </div>
  )
}