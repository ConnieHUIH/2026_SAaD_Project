import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { authHeader } from '../../utils/auth'   // 路徑依實際位置
import useSvg from '../../utils/useSvg'
import './ConfirmPayPage.css'

const PAY_SUCCESS_SVG_URL = 'https://raw.githubusercontent.com/ConnieHUIH/2026-saad-demo-assets/main/demo/payment-successful-animated.svg'

export default function ConfirmPayPage() {
  const [searchParams] = useSearchParams()
  const orderNo = searchParams.get('orderNo')
  const method = searchParams.get('method') || 'linePay'
  
  const navigate = useNavigate()
  const fired = useRef(false)   // 避免 StrictMode 讓付款送出兩次

  const [status, setStatus] = useState('loading')
  const [message, setMessage] = useState('正在確認付款...')
  const svg = useSvg(PAY_SUCCESS_SVG_URL, status === 'success')

  useEffect(() => {
    if (fired.current) return
    fired.current = true

    if (!orderNo) {
      setStatus('error')
      setMessage('無效的付款連結，缺少訂單編號')
      return
    }

    fetch(`/api/reservations/${encodeURIComponent(orderNo)}/pay`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeader() },
      body: JSON.stringify({ paymentMethod: method })
    })
      .then(async (res) => {
        // 手機沒登入 → 先登入，登入完回到這個付款連結
        if (res.status === 401) {
          navigate('/login', {
            state: { from: `/confirm-pay?orderNo=${encodeURIComponent(orderNo)}&method=${encodeURIComponent(method)}` }
          })
          return
        }
        const data = await res.json().catch(() => ({}))
        if (res.ok) { setStatus('success'); setMessage('付款已完成！') }
        else { setStatus('error'); setMessage(data.detail || '付款狀態更新失敗') }
      })
      .catch(() => {
        setStatus('error')
        setMessage('網路連線異常，無法更新付款狀態')
      })
  }, [orderNo, method, navigate])

  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: '10px', backgroundColor: 'var(--bg)' }}>
      <div style={{ maxWidth: '480px', width: '100%', textAlign: 'center', padding: '18px 16px',
                    borderRadius: '16px', background: 'var(--card-bg)', color: 'var(--text)',
                    boxShadow: '0 4px 16px rgba(0,0,0,0.06)' }}>
        {status === 'loading' && <p style={{ color: 'var(--text-muted)' }}>{message}</p>}
        {status === 'success' && (
          <>
            {svg ? (
              svg.trim().startsWith('blob:') ? (
                <img
                  src={svg}
                  alt="付款成功"
                  style={{
                    width: 'min(440px, 80vw)',
                    height: 'min(440px, 80vw)',
                    margin: '0 auto 2px',
                    display: 'block',
                    objectFit: 'contain'
                  }}
                />
              ) : (
                <div
                  className="confirm-svg-box"
                  style={{
                    width: 'min(440px, 80vw)',
                    height: 'min(440px, 80vw)',
                    margin: '0 auto 2px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    overflow: 'hidden'
                  }}
                  dangerouslySetInnerHTML={{ __html: svg }}
                />
              )
            ) : (
              <div style={{ fontSize: '28px', color: '#67e44b', margin: '6px 0' }}>✓</div>
            )}
            <p style={{ color: '#67e44b', fontSize: '20px', margin: '2px 0 4px' }}>
              {message}
            </p>
            <p style={{ fontSize: '14px', color: 'var(--text-muted)', margin: 0 }}>
              請回到電腦畫面繼續
            </p>
          </>
        )}
        {status === 'error' && (
          <p style={{ fontSize: '16px', color: '#dc3545', fontWeight: 'bold' }}>{message}</p>
        )}
      </div>
    </div>
  )
}