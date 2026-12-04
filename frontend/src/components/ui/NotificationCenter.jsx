import { useState, useEffect, useRef, useCallback } from 'react'
import { getCurrentUser, checkLogin, apiRequest, AUTH_CHANGE_EVENT } from '../../utils/auth'
import NotificationDetailModal from './NotificationDetailModal'
import './homepage/StationModal.css'   // 詳細視窗的按鈕沿用 StationModal 的樣式
import './NotificationCenter.css'

const POLL_INTERVAL = 5000

const fmtShort = (iso) => (iso || '').replace('T', ' ').slice(5, 16).replace('-', '/')

export default function NotificationCenter() {
  const [open, setOpen] = useState(false)
  const wrapperRef = useRef(null)
  const [user, setUser] = useState(getCurrentUser()) // null = 還沒登入
  const [tab, setTab] = useState('new')              // 'new' 新通知 | 'read' 已讀
  const [items, setItems] = useState([])
  const [selected, setSelected] = useState(null)
  const [marking, setMarking] = useState(false)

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

  const load = useCallback(async () => {
    const res = await apiRequest('/api/notifications')
    if (res.ok) setItems(res.data)
    else if (res.status === 401) setItems([])
  }, [])

  // 登入後定期向後端查詢(short polling);不能用 document.hidden 擋,背景視窗也要更新
  useEffect(() => {
    if (!user) { setItems([]); return }
    load()
    const timer = setInterval(load, POLL_INTERVAL)
    window.addEventListener('focus', load)
    window.addEventListener('locker-notifications-updated', load)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', load)
      window.removeEventListener('locker-notifications-updated', load)
    }
  }, [user, load])

  // 點到元件外面(空白處)就關閉小視窗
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

  const unread = items.filter((n) => !n.read)
  const read = items.filter((n) => n.read)
  const list = tab === 'new' ? unread : read

  // 點卡片:打開詳細視窗
  const handleSelect = (n) => {
    setSelected(n)
    setOpen(false)
  }

  // 按「已讀」:通知後端,卡片變回白色
  const handleMarkRead = async (n) => {
    if (marking) return
    setMarking(true)
    const res = await apiRequest(`/api/notifications/${n.id}/read`, { method: 'POST' })
    setMarking(false)
    if (res.ok) {
      setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)))
      setSelected(null)
    }
  }

  return (
    <div
      ref={wrapperRef}
      onClick={(e) => e.stopPropagation()} // 點這裡不要觸發「點空白取消選取」
      style={{ position: 'relative', display: 'inline-block' }}
    >
      <button
        onClick={() => setOpen(!open)}
        aria-label="通知中心"
        style={{
          position: 'relative',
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
        {/* 鈴鐺圖示:顏色跟 ThemeToggle 的圖示一致(深色 #f9f9f9 / 淺色 #1C274C),見 NotificationCenter.css 的 .nc-icon */}
        <svg className="nc-icon" width="20" height="20" viewBox="0 0 1024 1024"
             fill="currentColor" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <path d="M345.6 768v-42.688a38.4 38.4 0 1 1 76.8 0V768a89.6 89.6 0 0 0 179.2 0v-42.688a38.4 38.4 0 1 1 76.8 0V768a166.4 166.4 0 1 1-332.8 0z" />
          <path d="M512 89.6a123.776 123.776 0 0 1 121.216 99.072A336.96 336.96 0 0 1 806.4 469.312v125.12a132.224 132.224 0 0 0 65.792 97.472 38.4 38.4 0 0 1-18.816 71.808H170.688a38.4 38.4 0 0 1-18.944-71.808A132.416 132.416 0 0 0 217.6 594.112v-124.8-1.792a337.152 337.152 0 0 1 173.12-278.848A123.776 123.776 0 0 1 512 89.6z m0 76.8a46.976 46.976 0 0 0-46.976 46.912c0 0.768-0.192 1.6-0.256 2.432a38.016 38.016 0 0 1-2.432 11.264 37.76 37.76 0 0 1-1.664 3.648c-0.576 1.088-1.088 2.112-1.728 3.136a38.272 38.272 0 0 1-7.04 8.256 38.016 38.016 0 0 1-3.008 2.432c-1.088 0.768-2.24 1.408-3.392 2.048-0.768 0.448-1.536 1.088-2.432 1.536A260.288 260.288 0 0 0 294.4 470.272v127.04a38.72 38.72 0 0 1-0.32 4.608 209.024 209.024 0 0 1-29.888 84.992h495.616a209.152 209.152 0 0 1-29.952-84.992 39.872 39.872 0 0 1-0.256-4.608V470.272a260.352 260.352 0 0 0-148.672-222.208 38.464 38.464 0 0 1-22.016-34.752A46.976 46.976 0 0 0 512 166.336z" />
        </svg>
        {/* 有未讀通知時顯示小紅點 */}
        {user && unread.length > 0 && <span className="nc-dot" />}
      </button>

      {open && (
        <div className="nc-panel">
          {!user ? (
            <p className="nc-empty">請先進行登入</p>
          ) : (
            <>
              <div className="nc-tabs">
                <button className={`nc-tab ${tab === 'new' ? 'active' : ''}`} onClick={() => setTab('new')}>
                  新通知{unread.length > 0 ? ` (${unread.length})` : ''}
                </button>
                <button className={`nc-tab ${tab === 'read' ? 'active' : ''}`} onClick={() => setTab('read')}>
                  已讀
                </button>
              </div>

              {list.length === 0 ? (
                <p className="nc-empty">{tab === 'new' ? '目前沒有新通知' : '沒有已讀通知'}</p>
              ) : (
                <div className="nc-list">
                  {list.map((n) => (
                    <button
                      key={n.id}
                      className={`nc-card ${n.read ? '' : 'unread'}`}
                      onClick={() => handleSelect(n)}
                    >
                      <span className="nc-card-title">{n.title}</span>
                      <span className="nc-card-time">{fmtShort(n.createdAt)}</span>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* 詳細內容:出現在畫面中央 */}
      <NotificationDetailModal
        notification={selected}
        onClose={() => setSelected(null)}
        onMarkRead={handleMarkRead}
        marking={marking}
      />
    </div>
  )
}