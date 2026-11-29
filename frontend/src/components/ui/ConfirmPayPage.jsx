import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import useSvg from '../../utils/useSvg'

const PAY_SUCCESS_SVG_URL = 'https://raw.githubusercontent.com/ConnieHUIH/2026-saad-demo-assets/main/demo/payment-successful-animated.svg'

export default function ConfirmPayPage() {
  const [searchParams] = useSearchParams()
  const orderNo = searchParams.get('orderNo')
  const method = searchParams.get('method') || 'linePay'

  const [status, setStatus] = useState('loading')
  const [message, setMessage] = useState('正在確認付款...')
  const svg = useSvg(PAY_SUCCESS_SVG_URL, status === 'success')

  useEffect(() => {
    if (!orderNo) {
      setStatus('error')
      setMessage('無效的付款連結，缺少訂單編號')
      return
    }
    let alive = true
    fetch(`/api/reservations/${encodeURIComponent(orderNo)}/pay`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paymentMethod: method })
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}))
        if (!alive) return
        if (res.ok) { setStatus('success'); setMessage('付款已完成！') }
        else { setStatus('error'); setMessage(data.detail || '付款狀態更新失敗') }
      })
      .catch(() => {
        if (alive) { setStatus('error'); setMessage('網路連線異常，無法更新付款狀態') }
      })
    return () => { alive = false }
  }, [orderNo, method])

  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: '24px', backgroundColor: 'var(--bg)' }}>
      <div style={{ maxWidth: '380px', width: '100%', textAlign: 'center', padding: '32px 24px',
                    borderRadius: '16px', background: 'var(--card-bg)', color: 'var(--text)',
                    boxShadow: '0 4px 16px rgba(0,0,0,0.06)' }}>
        {status === 'loading' && <p style={{ color: 'var(--text-muted)' }}>{message}</p>}
        {status === 'success' && (
          <>
            {svg
              ? <div style={{ width: '160px', height: '160px', margin: '0 auto 12px' }}
                     dangerouslySetInnerHTML={{ __html: svg }} />
              : <div style={{ fontSize: '19px', color: '#67e44b' }}>✓</div>}
            <p style={{ color: '#67e44b', fontSize: '19px',  marginBottom: '8px' }}>{message}</p>
            <p style={{ fontSize: '14px', color: 'var(--text-muted)' }}>請回到電腦畫面繼續</p>
          </>
        )}
        {status === 'error' && (
          <p style={{ fontSize: '16px', color: '#dc3545', fontWeight: 'bold' }}>{message}</p>
        )}
      </div>
    </div>
  )
}