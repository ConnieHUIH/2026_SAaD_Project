import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { getCurrentUser, logout, checkLogin, AUTH_CHANGE_EVENT } from '../../utils/auth'

export default function UserProfile() {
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

  // 沒登入:只有「登入 / 註冊」;一般會員:個人檔案、預約查看、登出
  // 管理者帳號(role 是 admin):管理者後台、個人檔案、登出(管理者不能預約,所以沒有「預約查看」)
  // 其他人就算自己輸入 /admin 也會被擋(後端也會檢查)
  const isAdmin = user?.role === 'admin'
  const items = user
    ? [
        ...(isAdmin ? [{ label: '管理者後台', action: () => navigate('/admin') }] : []),
        { label: '個人檔案', action: () => navigate('/profile') },
        ...(isAdmin ? [] : [{ label: '預約查看', action: () => navigate('/orders') }]),
        { label: '登出', action: handleLogout }
      ]
    : [
        { label: '登入 / 註冊', action: () => navigate('/login') },
        { label: '管理者後台', action: () => navigate('/admin') }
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
          width: '60px',
          height: '60px',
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
        <svg width="30" height="30" viewBox="0 0 24 24" fill="none"
             stroke="currentColor" strokeWidth="1.6"
             strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="8" r="4" />
          <path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8" />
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
          {user && (
            <p style={{ padding: '6px 8px', fontSize: '13px', color: 'var(--text-muted)', textAlign: 'center' }}>
              {user.name}，你好
            </p>
          )}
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