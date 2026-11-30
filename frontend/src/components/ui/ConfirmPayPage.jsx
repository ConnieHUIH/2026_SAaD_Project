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

    const from = `/confirm-pay?orderNo=${encodeURIComponent(orderNo)}&method=${encodeURIComponent(method)}`

    const processPayment = async () => {
      try {
        // 1. 先確認手機是否已登入
        const authRes = await fetch('/api/auth/me', {
          method: 'GET',
          headers: {
            ...authHeader()
          }
        })
        
        console.log('auth/me status:', authRes.status)
        console.log('auth/me response:', await authRes.clone().text())

        // 未登入或登入憑證失效：導向登入頁
        if (authRes.status === 401) {
          navigate('/login', {
            state: { from },
            replace: true
          })
          return
        }

        // 其他登入確認錯誤
        if (!authRes.ok) {
          setStatus('error')
          setMessage('無法確認登入狀態，請稍後再試')
          return
        }

        // 2. 已登入，呼叫付款 API
        const res = await fetch(
          `/api/reservations/${encodeURIComponent(orderNo)}/pay`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...authHeader()
            },
            body: JSON.stringify({
              paymentMethod: method
            })
          }
        )

        const data = await res.json().catch(() => ({}))

        // 付款時登入狀態失效
        if (res.status === 401) {
          navigate('/login', {
            state: { from },
            replace: true
          })
          return
        }

        if (res.ok) {
          setStatus('success')
          setMessage('付款已完成！')
        } else {
          setStatus('error')
          setMessage(data.detail || '付款狀態更新失敗')
        }

      } catch (error) {
        setStatus('error')
        setMessage('網路連線異常，無法更新付款狀態')
      }
    }

    processPayment()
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