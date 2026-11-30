import { useState, useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import InnerPageTopBar from '../../components/ui/InnerPageTopBar'
import StepBar from '../../components/ui/StepBar'
import QRCodeDemo from '../../components/ui/ReceiptPage/QRCodeDemo'
import './ConfirmationPage.css'
import { getPublicOrigin } from '../../utils/publicOrigin'
import { apiRequest } from '../../utils/auth'

const FINAL_STATUSES = ['completed', 'cancelled', 'expired', 'missed', 'moved']

export default function ConfirmationPage() {
  const navigate = useNavigate()
  const { state } = useLocation()

  const [order, setOrder] = useState(state?.order || null)
  const payMethod = state?.payMethod || '悠遊付'

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000)
    return () => clearInterval(t)
  }, [])

  // 輪詢（非終態每 3 秒更新一次）
  useEffect(() => {
    if (!order || FINAL_STATUSES.includes(order.status)) return
    const t = setInterval(async () => {
      if (document.hidden) return
      const res = await apiRequest(`/api/reservations/${order.orderNo}`)
      if (
        res.ok &&
        (res.data.status !== order.status || res.data.extraAmount !== order.extraAmount)
      ) {
        setOrder(res.data)
      }
    }, 3000)
    return () => clearInterval(t)
  }, [order])

  if (!order) {
    return (
      <div style={{ minHeight: '100vh', backgroundColor: 'var(--bg)' }}>
        <InnerPageTopBar />
        <main style={{ maxWidth: '520px', margin: '40px auto', padding: '0 20px', textAlign: 'center' }}>
          <p style={{ marginBottom: '16px' }}>找不到預約訂單資料，請重新預約。</p>
          <button className="pay-btn" onClick={() => navigate('/')}>回到首頁</button>
        </main>
      </div>
    )
  }

  const fmt = (s) => s.replace('T', ' ').slice(0, 16)
  const sizeLabel = order.locker.size === 'large' ? 'L' : 'S'
  const mode = order.billableHours >= 24 ? '日租' : '小時制'
  const isFinal = FINAL_STATUSES.includes(order.status)

  return (
    <div style={{ minHeight: '100vh', backgroundColor: 'var(--bg)' }}>
      {/* 1. 頂部導覽列 */}
      <InnerPageTopBar />

      {/* 2. 5 步驟進度條（推進至步驟 5：預約成功） */}
      <StepBar currentStep={5} />

      {/* 3. 中間預約成功主卡片 */}
      <main style={{ maxWidth: '520px', margin: '40px auto', padding: '0 20px 60px' }}>
        <div className="confirm-modal">
          {/* 頂部狀態標題區 */}
          <div className="confirm-header">
            <div className="confirm-icon">✓</div>
            <div style={{ fontSize: '20px', fontWeight: 'bold', marginBottom: '4px' }}>
              {order.status === 'paid' ? '預約成功！' : order.statusText}
            </div>
            <div style={{ fontSize: '12px', color: 'var(--text)' }}>
              訂單編號 {order.orderNo} · 已透過 {payMethod} 完成授權。
            </div>
          </div>

          {/* 內容區 */}
          <div style={{ padding: '24px' }}>
            {/* 現場開箱憑證區 */}
            <div
              style={{
                backgroundColor: 'var(--map-bg, #f8f9fa)',
                border: '1.5px solid #7da6c3',
                borderRadius: '12px',
                padding: '20px',
                textAlign: 'center',
                marginBottom: '24px',
              }}
            >
              <div style={{ fontSize: '14px', fontWeight: 'bold', color: '#7da6c3', marginBottom: '12px' }}>
                現場開關櫃 QR Code 憑證
              </div>

              {/* 模擬 QR Code 區塊 */}
              <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '12px' }}>
                {order.accessCode ? (
                  <QRCodeDemo
                    value={`${getPublicOrigin()}/locker-open?orderNo=${encodeURIComponent(order.orderNo)}&code=${encodeURIComponent(order.accessCode)}`}
                    isExpired={isFinal}
                    isInactive={now < new Date(order.start).getTime()}
                    inactiveText={`${order.start.replace('T', ' ').slice(0, 16)}\n生效`}
                  />
                ) : isFinal ? (
                  <p style={{ color: 'var(--text-muted)' }}>已失效</p>
                ) : (
                  <p style={{ color: 'var(--text-muted)' }}>付款後產生</p>
                )}
              </div>

              <div style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '4px' }}>
                現場開關櫃密碼
              </div>
              <div
                style={{
                  fontSize: order.accessCode ? '22px' : '15px',
                  fontWeight: 'bold',
                  letterSpacing: order.accessCode ? '4px' : 'normal',
                  color: order.accessCode ? 'var(--text)' : 'var(--text-muted)',
                }}
              >
                {order.accessCode ? order.accessCode : isFinal ? '已失效' : '付款後產生'}
              </div>
            </div>

            {/* 預約明細摘要 */}
            <div style={{ marginBottom: '20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px', fontSize: '15px' }}>
                <span style={{ color: 'var(--text-muted)' }}>站點</span>
                <span>{order.station.name}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px', fontSize: '15px' }}>
                <span style={{ color: 'var(--text-muted)' }}>櫃位</span>
                <span>{order.zone.name} · {order.locker.code} ({order.locker.sizeName} {sizeLabel})</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px', fontSize: '15px' }}>
                <span style={{ color: 'var(--text-muted)' }}>計費方式</span>
                <span>{mode}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px', fontSize: '15px' }}>
                <span style={{ color: 'var(--text-muted)' }}>開始</span>
                <span>{fmt(order.start)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px', fontSize: '15px' }}>
                <span style={{ color: 'var(--text-muted)' }}>結束</span>
                <span>{fmt(order.end)}</span>
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  paddingTop: '12px',
                  borderTop: '1px solid var(--border)',
                  fontSize: '15px',
                }}
              >
                <span style={{ color: 'var(--text-muted)' }}>授權金額 ({payMethod})</span>
                <span style={{ fontWeight: 'bold', color: '#7da6c3', fontSize: '16px' }}>
                  ${(order.amount || 0) + (order.extraAmount || 0)}
                </span>
              </div>
            </div>

            {/* 貼心提醒框 */}
            <div className="remind-box">
              <svg
                className="remind-icon"
                width="30"
                height="30"
                viewBox="0 0 24 24"
                fill="#e6b421"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path d="M10.0512 15.75L9.51642 14.2768L9.18821 14.0137C8.15637 13.1865 7.5 11.9204 7.5 10.5C7.5 8.01472 9.51472 6 12 6C14.4853 6 16.5 8.01472 16.5 10.5C16.5 11.9204 15.8436 13.1865 14.8118 14.0137L14.4836 14.2768L13.9488 15.75H10.0512ZM9 17.25H15L15.75 15.184C17.1217 14.0844 18 12.3948 18 10.5C18 7.18629 15.3137 4.5 12 4.5C8.68629 4.5 6 7.18629 6 10.5C6 12.3948 6.87831 14.0844 8.25 15.184L9 17.25ZM14.25 19.5V18H9.75V19.5H14.25Z" />
              </svg>
              <p className="remind-text">
                使用提醒：抵達站點後，請於中控螢幕點選「線上預約取件」並掃描上方 QR Code 或輸入開箱密碼。您隨時可至「會員專區 ＞ 我的預約」查看此憑證。
              </p>
            </div>

            {/* 底部操作按鈕群 */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <button className="check-rent-btn" onClick={() => navigate('/orders')}>
                查看我的預約訂單
              </button>
              <button className="back-home-btn" onClick={() => navigate('/')}>
                返回首頁
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}