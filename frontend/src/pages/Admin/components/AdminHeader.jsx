import React, { useState, useEffect } from 'react'
import ThemeToggle from '../../../components/ui/ThemeToggle'
import { getCurrentUser, logout } from '../../../utils/auth'
import { useNavigate } from 'react-router-dom'

const TAB_TITLES = {
  dashboard: { title: '營運總覽與即時監控', icon: '📊' },
  lockers: { title: '櫃位狀態與維護控制', icon: '🗄️' },
  orders: { title: '預約訂單與歷程管理', icon: '📝' },
  overdue: { title: '逾期移出與保管管理（北捷規章）', icon: '🚨' },
  users: { title: '會員與系統權限管理', icon: '👥' },
  settings: { title: '費率規則與營運參數設定', icon: '⚙️' },
}

export default function AdminHeader({ activeTab, onRefresh }) {
  const navigate = useNavigate()
  const [nowTime, setNowTime] = useState('')
  const user = getCurrentUser() || { name: '管理者', email: 'admin@test.com', role: 'admin' }

  useEffect(() => {
    const update = () => {
      const d = new Date()
      const pad = (n) => String(n).padStart(2, '0')
      const timeStr = `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
      setNowTime(timeStr)
    }
    update()
    const timer = setInterval(update, 1000)
    return () => clearInterval(timer)
  }, [])

  const currentTabInfo = TAB_TITLES[activeTab] || { title: '管理者後台', icon: '⚙️' }

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  return (
    <header className="admin-header">
      {/* 標題與即時在線指示 */}
      <div className="admin-header-left">
        <h1 className="admin-header-title">
          <span>{currentTabInfo.icon}</span>
          <span>{currentTabInfo.title}</span>
        </h1>
        <div className="admin-status-pill">
          <span className="admin-status-dot"></span>
          <span>服務正常連線中</span>
        </div>
      </div>

      {/* 右側資訊工具 */}
      <div className="admin-header-right">
        {/* 手動重整資料 */}
        {onRefresh && (
          <button
            className="btn-secondary-admin"
            style={{ padding: '6px 10px', fontSize: '12px' }}
            onClick={onRefresh}
            title="重新同步最新即時數據"
          >
            🔄 重新整理
          </button>
        )}

        {/* 即時時間 */}
        <div className="admin-time-badge" title="伺服器即時時間 (台北時間)">
          <span>🕒</span>
          <span>{nowTime || '連線中...'}</span>
        </div>

        {/* 深淺色主題切換 */}
        <ThemeToggle />

        {/* 管理者資訊與登出 */}
        <div className="admin-user-badge">
          <div className="admin-avatar">
            {user.name ? user.name[0].toUpperCase() : 'A'}
          </div>
          <div className="admin-user-info">
            <span className="admin-user-name">{user.name}</span>
            <span className="admin-user-role">系統管理員</span>
          </div>
          <button
            onClick={handleLogout}
            style={{
              background: 'transparent',
              border: 'none',
              cursor: 'pointer',
              color: 'var(--text-muted)',
              fontSize: '12px',
              marginLeft: '4px',
              padding: '2px 4px',
              borderRadius: '4px',
            }}
            title="登出管理者帳號"
          >
            登出
          </button>
        </div>
      </div>
    </header>
  )
}
