import { useState, useEffect, useRef } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import InnerPageTopBar from '../../components/ui/InnerPageTopBar'
import StepBar from '../../components/ui/StepBar'
import WarningIcon from '../../components/ui/ReceiptPage/WarningIcon'
import PaymentModal from '../../components/ui/ReceiptPage/PaymentModal'
import PaymentTimer from '../../components/ui/PaymentTimer'
import { apiRequest } from '../../utils/auth'
import { getPublicOrigin } from '../../utils/publicOrigin'
import { authHeader } from '../../utils/auth'
import './ReceiptPage.css'

const PAY_CODE = {
  'linepay': 'linePay', '悠遊付': 'easyWallet', '台灣Pay': 'taiwanPay','街口支付': 'jkoPay',
  '微信支付': 'wechatPay', '支付寶': 'alipay', 'Pi錢包': 'piWallet',
  '橘子支付': 'gamaPay', '歐付寶': 'allPay', '全盈+PAY': 'pxPayPlus'
}

const MIN_SPIN_MS = 1500 // 付款處理中至少轉這麼久,避免閃一下就跳頁


export default function ReceiptPage() {
  const navigate = useNavigate()
  const [selectedPay, setSelectedPay] = useState('悠遊付')
  const { state } = useLocation()
  const order = state?.order

  const [isOverlayVisible, setIsOverlayVisible] = useState(false)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isProcessing, setIsProcessing] = useState(false)
  const [isCancelling, setIsCancelling] = useState(false)
  const doneRef = useRef(false)   // 避免重複跳轉

  // 付款期限
  const [deadline] = useState(() =>
    order?.holdExpiresAt ? new Date(order.holdExpiresAt).getTime() : Date.now() + 10 * 60 * 1000
  )
  const [secondsLeft, setSecondsLeft] = useState(() =>
    Math.max(0, Math.floor((deadline - Date.now()) / 1000))
  )

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  useEffect(() => {
    if (order && order.status !== 'pending_payment') {
      navigate('/orders', { replace: true })
    }
  }, [order, navigate])  

    // 倒數
  useEffect(() => {
    if (!order || isProcessing) return
    const timer = setInterval(() => {
      const remaining = Math.max(0, Math.floor((deadline - Date.now()) / 1000))
      setSecondsLeft(remaining)
      if (remaining === 0) {
        clearInterval(timer)
        alert('付款逾時，系統已自動釋放該櫃位，請重新預約。')
        navigate(-1)
      }
    }, 1000)
    return () => clearInterval(timer)
  }, [order, deadline, isProcessing, navigate])

  // short polling:付款視窗開著時,每 2 秒問後端,手機付完就自動跳轉
  useEffect(() => {
    if (!order || !isModalOpen || isProcessing) return
    const t = setInterval(async () => {
      // 不能用 document.hidden 擋:手機掃碼時電腦視窗常在背景,會導致不輪詢
      if (doneRef.current) return
      const res = await apiRequest(`/api/reservations/${order.orderNo}`)
      // 只要不再是待付款/逾時,就代表手機已付款成功
      if (res.ok && !['pending_payment', 'expired', 'cancelled'].includes(res.data.status)) {
        if (doneRef.current) return
        doneRef.current = true
        clearInterval(t)
        setIsProcessing(true)    // 顯示「付款處理中…」
        setTimeout(() => {
          setIsModalOpen(false)
          setIsProcessing(false)
          navigate('/confirmed', { replace: true, state: { order: res.data, payMethod: selectedPay } })
        }, MIN_SPIN_MS)
      }
    }, 2000)
    return () => clearInterval(t)
  }, [order, isModalOpen, isProcessing, selectedPay, navigate])

  // Early return 放在所有 Hooks 之後
  if (!order) {
    return (
      <div style={{ minHeight: '100vh', backgroundColor: 'var(--bg)' }}>
        <InnerPageTopBar />
        <main style={{ maxWidth: '520px', margin: '40px auto', padding: '0 20px', textAlign: 'center' }}>
          <p style={{ marginBottom: '16px' }}>找不到訂單資料,請重新選擇櫃位預約。</p>
          <button className="pay-btn" onClick={() => navigate('/')}>回到首頁</button>
        </main>
      </div>
    )
  }

  const payCode = PAY_CODE[selectedPay]
  const payQrValue = payCode ? 
  `${getPublicOrigin()}/confirm-pay?orderNo=${encodeURIComponent(order.orderNo)}&method=${payCode}`
  : ''

  const fmt = (s) => s.replace('T', ' ').slice(0, 16)
  const sizeLabel = order.locker.size === 'large' ? 'L' : 'S'
  const mode = order.billableHours >= 24 ? '日租' : '小時制'

  const paymentMethods = [
    { id: '悠遊付', name: '悠遊付 EasyWallet', available: true },
    { id: '街口支付', name: '街口支付', available: true },
    { id: '台灣Pay', name: '台灣 Pay', available: true },
    { id: '全盈+PAY', name: '全盈 +PAY', available: true },
    { id: 'linepay', name: 'LINE Pay', available: false },
    { id: '微信支付', name: '微信支付 WeChat Pay', available: false },
    { id: '支付寶', name: '支付寶 AliPay', available: false },
    { id: 'Pi錢包', name: 'Pi 拍錢包', available: false },
    { id: '橘子支付', name: '橘子支付 Gash Pay', available: false },
    { id: '歐付寶', name: '歐付寶 AllPay', available: false },
  ]

  const handleStartPayment = () => {
    setIsOverlayVisible(true)
    setTimeout(() => {
      setIsOverlayVisible(false)
      setIsModalOpen(true)
    }, 1200)
  }

  const handleCompletePayment = async () => {
    console.log('handleCompletePayment clicked, orderNo:', order?.orderNo, 'payCode:', payCode)
    if (!payCode) {
      alert('此付款方式尚未開放')
      return
    }
    if (secondsLeft <= 0) {
      alert('付款時間已逾時，請重新預約。')
      setIsModalOpen(false)
      return
    }
    setIsProcessing(true)
    try {
      const headers = { 'Content-Type': 'application/json', ...authHeader() }
      const [res] = await Promise.all([
        fetch(`/api/reservations/${order.orderNo}/pay`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...authHeader() },
          body: JSON.stringify({ paymentMethod: payCode })
        }),
        new Promise((r) => setTimeout(r, MIN_SPIN_MS))
      ])
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.detail || '付款失敗')
      setIsModalOpen(false)
      navigate('/confirmed', { replace: true, state: { order: data, payMethod: selectedPay } })
    } catch (err) {
      alert(err.message)
    } finally {
      setIsProcessing(false)
    }
  }

  // 取消訂單並返回租借頁
  const handleCancelOrder = async () => {
    if (isCancelling) return

    const confirmed = window.confirm('確定要取消這筆訂單嗎？')
    if (!confirmed) return

    setIsCancelling(true)

    try {
      const res = await apiRequest(
        `/api/reservations/${order.orderNo}/cancel`,
        { method: 'POST' }
      )

      if (!res.ok) {
        alert(res.message || '取消訂單失敗，請稍後再試')
        return
      }

      // 取消成功，返回原預約站點的租借頁
      navigate(`/rent/${order.station.id}`, { replace: true })

    } catch (err) {
      alert('取消訂單時發生錯誤，請稍後再試')
    } finally {
      setIsCancelling(false)
    }
  }

  return (
    <div style={{ minHeight: '100vh', backgroundColor: 'var(--bg)', position: 'relative' }}>
      <InnerPageTopBar />
      <StepBar currentStep={3} />
      <div style={{ display: 'flex', justifyContent: 'center', marginTop: '8px' }}>
        <PaymentTimer secondsLeft={secondsLeft} />
      </div>

      <main style={{ maxWidth: '520px', margin: '15px auto 40px', padding: '0 20px 60px' }}>
        <div className="receipt-modal">
          
          {/* 頂部標題區 */}
          <div className="receipt-header">

              {/* ICON */}
              <div className="receipt-icon">
                <svg 
                  width="20" 
                  height="20" 
                  viewBox="0 0 28 32" 
                  fill="#707070"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path d="M21 8H7C6.447 8 6 7.553 6 7C6 6.448 6.447 6 7 6H21C21.553 6 22 6.448 22 7C22 7.553 21.553 8 21 8ZM21 13.978H7C6.447 13.978 6 13.529 6 12.978C6 12.425 6.447 11.978 7 11.978H21C21.553 11.978 22 12.425 22 12.978C22 13.529 21.553 13.978 21 13.978ZM21 20H7C6.447 20 6 19.553 6 19C6 18.447 6.447 18 7 18H21C21.553 18 22 18.447 22 19C22 19.553 21.553 20 21 20ZM24 0H4C1.791 0 0 1.791 0 4V32L1.867 32L6 29L10 32L14 29L18 32L22 29L26.134 32L28 32V4C28 1.791 26.209 0 24 0Z" />
                </svg>
              </div>
              {/* 標題&編號 */}
              <div>
                <p style={{ fontWeight: 'bold', fontSize: '20px' }}>置物櫃預約訂單</p>
                <p style={{ fontSize: '14px' }}>訂單編號 {order.orderNo}</p>
              </div>
            </div>
          

          {/* 內容明細區 */}
          <div className="receipt-body">
            <p className="receipt-row">
              <span className="receipt-label">站點</span>
              <span className="receipt-value">{order.station.name}</span>
            </p>
            <p className="receipt-row">
              <span className="receipt-label">櫃位</span>
              <span className="receipt-value">{order.zone.name} · {order.locker.code}({order.locker.sizeName} {sizeLabel})</span>
            </p>
            <p className="receipt-row">
              <span className="receipt-label">計費方式</span>
              <span className="receipt-value">{mode}</span>
            </p>
            <p className="receipt-row">
              <span className="receipt-label">開始</span>
              <span className="receipt-value">{fmt(order.start)}</span>
            </p>
            <p className="receipt-row mb-lg">
              <span className="receipt-label">結束</span>
              <span className="receipt-value">{fmt(order.end)}</span>
            </p>

            <div className="price-calc-box">
              <p className="receipt-row mb-sm">
                <span className="receipt-label">{order.billableHours} 小時 × ${order.pricePerHour}</span>
                <span className="receipt-value">${order.amount}</span>
              </p>
              <hr style={{
                  border: 'none',
                  borderTop: '1.5px solid #7da6c3',
                  margin: '10px 20px 0px 0px',
                }} />
              <p className="price-highlight-row">
                <span className="auto-charge-text"> 總價格 </span>
                <span className="price-amount">${order.amount}</span>
              </p>
              <p className="price-desc">
                目前不會扣款,僅綁定付款方式。
              </p>
            </div>
            
            {/* 支付方式選擇區 */}
            <div className="payment-section">
              <label className="payment-label">
                選擇付款方式
              </label>
              <div className="payment-list">
                {paymentMethods.map((method) => (
                  <button
                    key={method.id}
                    disabled={!method.available}
                    onClick={() => setSelectedPay(method.id)}
                    className={`payment-item ${selectedPay === method.id ? 'active' : ''} ${!method.available ? 'disabled' : ''}`}
                  >
                    <span className="payment-item-left">
                      <span className="radio-circle">
                        {selectedPay === method.id && <span className="radio-dot" />}
                      </span>
                      <span className="payment-name">{method.name}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* 取消政策警告框 */}
            <div className="warning-box">
              <WarningIcon size={22} />
              <div>
                <p style={{ fontWeight: 'bold', fontSize: '14px', margin: '0 0 4px 0', color: 'var(--text)' }}>
                  取消與付款政策
                </p>
                <p style={{ fontSize: '12px', color: 'var(--text-muted)', lineHeight: '1.5', margin: 0 }}>
                  租借時間開始前 24 小時取消可享全額退款；若於 24 小時內取消或逾期未使用，恕不退款。系統將於【租借時間開始後】自動扣款。
                </p>
              </div>
            </div>

            {/* 確認按鈕 */}
            <button className="pay-btn" onClick={handleStartPayment}>
              {`確認並綁定付款方式 ($${order.amount})`}
            </button>

            {/* 取消並返回 */}
            <div style={{ textAlign: 'center' }}>
              <button className="cancel-btn" onClick={handleCancelOrder} disabled={isCancelling}>
                {isCancelling ? '取消中...' : '取消訂單並返回'}
              </button>
            </div>
          </div>
        </div>
      </main>

      {/* PaymentModal，並傳入 secondsLeft */}
      <PaymentModal
        isOverlayVisible={isOverlayVisible}
        isModalOpen={isModalOpen}
        isProcessing={isProcessing}
        selectedPay={selectedPay}
        qrValue={payQrValue}
        amount={order.amount}
        secondsLeft={secondsLeft}
        onCancel={() => setIsModalOpen(false)}
        onComplete={handleCompletePayment}
        
      />
    </div>
  )
}