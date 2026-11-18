import React from 'react'
import { useNavigate } from 'react-router-dom'

export default function AdminSidebar({
  activeTab,
  onTabChange,
  collapsed,
  onToggleCollapse,
  overdueCount = 0,
  activeOrderCount = 0,
  maintenanceCount = 0,
}) {
  const navigate = useNavigate()

  const navItems = [
    {
      id: 'dashboard',
      label: '營運總覽',
      icon: '📊',
      desc: 'KPI與站點即時動態',
    },
    {
      id: 'lockers',
      label: '櫃位監控',
      icon: '🗄️',
      desc: '狀態切換與緊急開櫃',
      badge: maintenanceCount > 0 ? `${maintenanceCount}維修` : null,
      badgeType: 'warning',
    },
    {
      id: 'orders',
      label: '預約訂單',
      icon: '📝',
      desc: '訂單查詢與明細稽核',
      badge: activeOrderCount > 0 ? `${activeOrderCount}` : null,
      badgeType: 'info',
    },
    {
      id: 'overdue',
      label: '移出保管',
      icon: '🚨',
      desc: '逾24小時處置與保管記錄',
      badge: overdueCount > 0 ? `${overdueCount}` : null,
      badgeType: 'danger',
    },
    {
      id: 'users',
      label: '會員管理',
      icon: '👥',
      desc: '使用者清單與權限',
    },
    {
      id: 'settings',
      label: '系統設定',
      icon: '⚙️',
      desc: '費率規則與營運參數',
    },
  ]

  return (
    <aside className={`admin-sidebar ${collapsed ? 'collapsed' : ''}`}>
      {/* 品牌商標標題列 */}
      <div className="admin-sidebar-header">
        <div className="admin-brand" onClick={() => onTabChange('dashboard')} style={{ cursor: 'pointer' }}>
          <div className="admin-logo-icon">M</div>
          {!collapsed && (
            <div className="admin-brand-text">
              <span className="admin-brand-title">台北捷運置物櫃</span>
              <span className="admin-brand-subtitle">管理後台系統 v1.0</span>
            </div>
          )}
        </div>
        <button
          className="admin-collapse-btn"
          onClick={onToggleCollapse}
          title={collapsed ? '展開側邊欄' : '收合側邊欄'}
        >
          {collapsed ? '▶' : '◀'}
        </button>
      </div>

      {/* 選單列表 */}
      <nav className="admin-nav">
        {navItems.map((item) => {
          const isActive = activeTab === item.id
          return (
            <button
              key={item.id}
              className={`admin-nav-item ${isActive ? 'active' : ''}`}
              onClick={() => onTabChange(item.id)}
              title={collapsed ? `${item.label} (${item.desc})` : undefined}
            >
              <span className="admin-nav-icon">{item.icon}</span>
              {!collapsed && (
                <>
                  <span>{item.label}</span>
                  {item.badge && (
                    <span className={`admin-nav-badge badge-${item.badgeType}`}>
                      {item.badge}
                    </span>
                  )}
                </>
              )}
            </button>
          )
        })}
      </nav>

      {/* 底部功能連結 */}
      <div className="admin-sidebar-footer">
        <button
          className="admin-back-btn"
          onClick={() => navigate('/')}
          title="回前台預約系統"
        >
          <span>⬅</span>
          {!collapsed && <span>返回前台首頁</span>}
        </button>
      </div>
    </aside>
  )
}
