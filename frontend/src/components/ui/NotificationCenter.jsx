import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { getCurrentUser, logout, checkLogin, AUTH_CHANGE_EVENT } from '../../utils/auth'


export default function NotificatiobCenter(notification, onClose, onActionClick) {
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const wrapperRef = useRef(null)
  const [user, setUser] = useState(getCurrentUser()) // null = 還沒登入

  // 打開頁面時跟後端確認登入是否還有效(過期就自動變回未登入)
  useEffect(() => {
    checkLogin().then(setUser)
  }, [])

  // 在別的頁面登入、登出、改名字時,這裡跟著更新
  useEffect(() => {
    const sync = () => setUser(getCurrentUser())
    window.addEventListener(AUTH_CHANGE_EVENT, sync)
    return () => window.removeEventListener(AUTH_CHANGE_EVENT, sync)
  }, [])

  const handleLogout = async () => {
    await logout()
    setUser(null)
    navigate('/')
  }

  // 沒登入:只有「登入 / 註冊」;登入後:個人檔案、預約查看、登出
  const items = user
    ? [
        <p>新通知</p>,
        <p>已讀</p>
      ]
    : [
        <p>請先進行登入</p>
      ]

  // 點到元件外面(空白處)就關閉選單
  useEffect(() => {
    if (!open) return
    const handleClickOutside = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [open])

  return (
    <div
      ref={wrapperRef}
      onClick={(e) => e.stopPropagation()} // 點這裡不要觸發「點空白取消選取」
      style={{ position: 'relative', display: 'inline-block' }}
    >
      <button
        onClick={() => setOpen(!open)}
        aria-label="使用者"
        style={{
          display: 'flex',
          alignItems: 'center',
          width: '40px',
          height: '40px',
          borderRadius: '50%',
          justifyContent: 'center',
          boxSizing: 'border-box',
          backgroundColor: 'var(--card-bg)',
          color: '#7da6c3',
          border: '1px solid var(--border)',
          boxShadow: '0 2px 6px #7da6c3',
          cursor: 'pointer',
          padding: 0
        }}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none"
             stroke="currentColor" strokeWidth="1.6"
             strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="8" r="4" />
          <path d="M4.51555 7C3.55827 8.4301 3 10.1499 3 12C3 16.9706 7.02944 21 12 21C16.9706 21 21 16.9706 21 12C21 7.02944 16.9706 3 12 3V6M12 12L8 8" />
        </svg>
      </button>

      {open && (
        <div style={{
          position: 'absolute',
          top: '78px',
          right: 0,
          width: '160px',
          backgroundColor: 'var(--card-bg)',
          border: '1px solid #7da6c3',
          borderRadius: '12px',
          boxShadow: '0 4px 12px #7da6c3',
          padding: '6px',
          display: 'flex',
          flexDirection: 'column',
          gap: '4px',
          zIndex: 1000
        }}>
          {/* 登入後在最上面顯示名字 */}
          {items.map((item) => (
            <button
              key={item.label}
              className="btn-secondary"
              style={{ width: '100%', borderRadius: '8px', height: '36px' }}
              onClick={() => {
                setOpen(false)
                item.action()
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}