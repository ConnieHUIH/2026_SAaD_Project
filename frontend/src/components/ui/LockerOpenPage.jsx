import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import useSvg from '../../utils/useSvg'

const SUCCESS_SVG_URL = 'https://raw.githubusercontent.com/ConnieHUIH/2026-saad-demo-assets/main/demo/unlocking-animated.svg'
const ORDER_RE = /^[A-Za-z0-9-]{6,40}$/
const CODE_RE = /^\d{6}$/

export default function LockerOpenPage() {
  const [searchParams] = useSearchParams()
  const orderNo = searchParams.get('orderNo')
  const code = searchParams.get('code')

  const [status, setStatus] = useState('loading') // loading | success | error
  const [message, setMessage] = useState('正在驗證開櫃憑證...')
  const svg = useSvg(SUCCESS_SVG_URL, status === 'success')
  const fired = useRef(false) // 防止 StrictMode / 重新渲染造成同一次掃描送出兩次

  useEffect(() => {
    if (fired.current) return
    fired.current = true

    if (!orderNo || !code || !ORDER_RE.test(orderNo) || !CODE_RE.test(code)) {
      setStatus('error')
      setMessage('無效的開櫃連結')
      return
    }

    // 開櫃碼不要留在網址列(歷史紀錄、截圖、預覽軟體都會看到)
    window.history.replaceState(null, '', `/locker-open?orderNo=${encodeURIComponent(orderNo)}`)

    fetch(`/api/reservations/${encodeURIComponent(orderNo)}/unlock`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accessCode: code })
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}))
        if (res.ok) { setStatus('success'); setMessage(data.message || '櫃門已開啟') }
        else { setStatus('error'); setMessage(data.detail || '無法開啟櫃門') }
      })
      .catch(() => {
        setStatus('error')
        setMessage('網路連線異常，無法連接置物櫃系統')
      })
  }, [orderNo, code])

  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: '24px', backgroundColor: 'var(--bg)' }}>
      <div style={{ maxWidth: '380px', width: '100%', textAlign: 'center', padding: '32px 24px',
                    borderRadius: '16px', background: 'var(--card-bg)', color: 'var(--text)',
                    boxShadow: '0 4px 16px rgba(0,0,0,0.06)' }}>
        {status === 'loading' && <p style={{ color: 'var(--text-muted)' }}>{message}</p>}

        {status === 'success' && (
          <>
            {svg
              ? <img src={svg} alt="櫃門已開啟" width="160" height="160" style={{ margin: '0 auto 12px', display: 'block' }} />
              : <div style={{ fontSize: '19px', color: '#67e44b', fontWeight:'bold' }}>✓</div>}
            <p style={{ fontSize: '19px', color: '#67e44b', fontWeight:'bold', marginBottom: '8px' }}>{message}</p>
            <p style={{ fontSize: '14px', color: 'var(--text-muted)' }}>訂單編號：{orderNo}</p>
          </>
        )}

        {/* 失敗(含時段外):只有文字，不載入任何圖檔 */}
        {status === 'error' && (
          <p style={{ fontSize: '16px', color: '#dc3545', fontWeight: 'bold' }}>{message}</p>
        )}
      </div>
    </div>
  )
}