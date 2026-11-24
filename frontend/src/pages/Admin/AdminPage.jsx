import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import ThemeToggle from '../../components/ui/ThemeToggle'
import UserProfile from '../../components/ui/UserProfile'
import DashboardTab from './components/DashboardTab'
import LockersTab from './components/LockersTab'
import OrdersTab from './components/OrdersTab'
import OverdueTab from './components/OverdueTab'
import UsersTab from './components/UsersTab'
import SettingsTab from './components/SettingsTab'
import { STORES } from '../../data/stores'
import { getAvailable, getTotal, getStatus, getLargeAvailable, getSmallAvailable, LEVELS } from '../../utils/lockers'
import {
  INITIAL_STATIONS,
  INITIAL_LOCKERS,
  INITIAL_ORDERS,
  INITIAL_OVERDUE_STORAGE,
  INITIAL_USERS,
  INITIAL_SETTINGS,
} from './mockData'
import './AdminPage.css'

export default function AdminPage() {
  const navigate = useNavigate()

  // 預設頁籤為「櫃位監控」工作台
  const [activeTab, setActiveTab] = useState('lockers')
  const [selectedStation, setSelectedStation] = useState('all')

  // 站點資料：以 STORES 為基準
  const [stores, setStores] = useState(STORES)

  // 業務資料狀態
  const [lockers, setLockers] = useState(INITIAL_LOCKERS)
  const [orders, setOrders] = useState(INITIAL_ORDERS)
  const [overdueItems, setOverdueItems] = useState(INITIAL_OVERDUE_STORAGE)
  const [users, setUsers] = useState(INITIAL_USERS)
  const [settings, setSettings] = useState(INITIAL_SETTINGS)

  // Toast 訊息提示
  const [toastMessage, setToastMessage] = useState('')

  const showToast = (msg) => {
    setToastMessage(msg)
    setTimeout(() => {
      setToastMessage('')
    }, 3500)
  }

  // 嘗試從後端 API 取得真實車站資訊（若後端啟動時）
  useEffect(() => {
    fetch('/api/stations')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return res.json()
      })
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          setStores(data)
        }
      })
      .catch(() => {
        // 連不上時沿用 STORES
      })
  }, [])

  // 櫃位維護切換
  const handleToggleMaintenance = (lockerId) => {
    setLockers((prev) =>
      prev.map((l) => {
        if (l.id === lockerId) {
          const nextStatus = l.status === 'maintenance' ? 'available' : 'maintenance'
          return {
            ...l,
            status: nextStatus,
            note: nextStatus === 'maintenance' ? '站務管理員手動標記維修' : null,
          }
        }
        return l
      })
    )
  }

  // 緊急開櫃
  const handleEmergencyUnlock = (lockerId, reason, operatorName) => {
    console.info(`[緊急開櫃稽核] 置物櫃 ID: ${lockerId}, 原因: ${reason}, 站務員: ${operatorName}`)
  }

  // 執行移出保管處置（依北捷官方規章建立封條編號、代保管30天紀錄）
  const handleExecuteMoveToStorage = ({ locker, sealNo, itemDesc, inspectorName }) => {
    const d = new Date()
    const pad = (n) => String(n).padStart(2, '0')
    const nowStr = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`

    const newStorageId = `MRT-STG-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${Math.floor(10 + Math.random() * 90)}`

    const newStorageItem = {
      storageId: newStorageId,
      orderNo: locker.orderNo || `AUTO-MV-${locker.code}`,
      userName: locker.currentUser || '現場顧客',
      phone: locker.userPhone || '無電話紀錄',
      stationName: stores.find((s) => s.id === locker.stationId)?.name || '台北車站',
      zone: locker.zone || '主區',
      lockerCode: locker.code,
      size: locker.size,
      movedAt: nowStr,
      sealNo: sealNo || `SEAL-${Math.floor(10000 + Math.random() * 90000)}`,
      itemDescription: itemDesc || '行李與寄存物品',
      daysStored: 0,
      maxDays: 30,
      storageFeePerDay: settings.storageFeePerDay || 100,
      totalStorageFee: 0,
      originalExtraFee: (locker.overdueHours || 24) * 20,
      status: 'stored',
      inspectorName,
    }

    // 1. 保管清單新增
    setOverdueItems((prev) => [newStorageItem, ...prev])

    // 2. 櫃位重設為可用
    setLockers((prev) =>
      prev.map((l) => {
        if (l.id === locker.id) {
          return {
            ...l,
            status: 'available',
            currentUser: null,
            userPhone: null,
            orderNo: null,
            startTime: null,
            endTime: null,
            accessCode: null,
            overdueHours: 0,
            note: `物品已於 ${nowStr} 由站務人員移出保管 (單號 ${newStorageId})`,
          }
        }
        return l
      })
    )

    // 3. 關聯訂單改為 moved
    if (locker.orderNo) {
      setOrders((prev) =>
        prev.map((o) => {
          if (o.orderNo === locker.orderNo) {
            return { ...o, status: 'moved', note: `物品逾24H移出保管，封條號 ${newStorageItem.sealNo}` }
          }
          return o
        })
      )
    }
  }

  // 取消訂單並釋出櫃位
  const handleCancelOrder = (orderNo) => {
    const targetOrder = orders.find((o) => o.orderNo === orderNo)
    setOrders((prev) =>
      prev.map((o) => (o.orderNo === orderNo ? { ...o, status: 'cancelled' } : o))
    )
    if (targetOrder && targetOrder.lockerCode) {
      setLockers((prev) =>
        prev.map((l) => {
          if (l.code === targetOrder.lockerCode && l.stationId === targetOrder.stationId) {
            return {
              ...l,
              status: 'available',
              currentUser: null,
              userPhone: null,
              orderNo: null,
            }
          }
          return l
        })
      )
    }
  }

  // 旅客領回保管品結案
  const handleProcessClaim = (storageId, remark) => {
    setOverdueItems((prev) =>
      prev.map((item) =>
        item.storageId === storageId
          ? { ...item, status: 'claimed', claimedBy: remark }
          : item
      )
    )
  }

  // 會員權限切換
  const handleToggleRole = (userId) => {
    setUsers((prev) =>
      prev.map((u) => {
        if (u.id === userId) {
          return { ...u, role: u.role === 'admin' ? 'user' : 'admin' }
        }
        return u
      })
    )
  }

  // 會員狀態切換
  const handleToggleStatus = (userId) => {
    setUsers((prev) =>
      prev.map((u) => {
        if (u.id === userId) {
          return { ...u, status: u.status === 'active' ? 'warning' : 'active' }
        }
        return u
      })
    )
  }

  // 儲存設定
  const handleSaveSettings = (newSettings) => {
    setSettings(newSettings)
  }

  // 待處置逾期櫃數量與維修數量
  const overdueCount = lockers.filter((l) => l.status === 'overdue' || (l.overdueHours && l.overdueHours >= 24)).length
  const maintenanceCount = lockers.filter((l) => l.status === 'maintenance').length
  const activeOrderCount = orders.filter((o) => o.status === 'in_use' || o.status === 'paid').length

  const legendRows = [
    { level: 0, text: '空位充裕 (剩餘 >50%)' },
    { level: 1, text: '櫃位稍滿 (剩餘 26–50%)' },
    { level: 2, text: '即將滿櫃 (剩餘 ≤25%)' },
    { level: 3, text: '已額滿' },
  ]

  return (
    <div className="admin-page">
      {/* 頂部標題列：與首頁一致的 WelcomeTitle 風格與右上角工具 */}
      <header className="admin-top-bar">
        <div className="admin-title-group">
          <h1>台北捷運置物櫃線上預約系統</h1>
          <p>管理者後台系統</p>
        </div>

        <div className="admin-top-tools">
          <button className="admin-btn-back" onClick={() => navigate('/')}>
            返回前台首頁
          </button>
          <ThemeToggle />
          <UserProfile />
        </div>
      </header>

      {/* 主體三欄：左側功能與圖例 / 中間工作台 / 右側站點監控 */}
      <main className="admin-main-grid">
        {/* 左欄：管理選單、站點篩選、圖例與系統資訊 */}
        <aside className="admin-sidebar-col">
          {/* 卡片 1：管理功能切換 */}
          <div className="admin-panel-card">
            <strong>管理功能</strong>
            <div className="admin-menu-list">
              <button
                className={`admin-menu-btn ${activeTab === 'lockers' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('lockers')}
              >
                <span>櫃位監控</span>
                {maintenanceCount > 0 && (
                  <span className="admin-menu-badge badge-warning">{maintenanceCount}維修</span>
                )}
              </button>

              <button
                className={`admin-menu-btn ${activeTab === 'dashboard' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('dashboard')}
              >
                <span>營運總覽</span>
              </button>

              <button
                className={`admin-menu-btn ${activeTab === 'orders' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('orders')}
              >
                <span>預約訂單</span>
                {activeOrderCount > 0 && (
                  <span className="admin-menu-badge badge-info">{activeOrderCount}筆</span>
                )}
              </button>

              <button
                className={`admin-menu-btn ${activeTab === 'overdue' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('overdue')}
              >
                <span>逾期保管</span>
                {overdueCount > 0 && (
                  <span className="admin-menu-badge badge-danger">{overdueCount}逾期</span>
                )}
              </button>

              <button
                className={`admin-menu-btn ${activeTab === 'users' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('users')}
              >
                <span>會員管理</span>
              </button>

              <button
                className={`admin-menu-btn ${activeTab === 'settings' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('settings')}
              >
                <span>系統設定</span>
              </button>
            </div>

            {/* 快速站點下拉選單 */}
            <div style={{ marginTop: '12px', paddingTop: '10px', borderTop: '1px solid var(--border)' }}>
              <strong style={{ fontSize: '14px', marginBottom: '6px' }}>站點快選</strong>
              <select
                className="admin-select-field"
                value={selectedStation}
                onChange={(e) => setSelectedStation(e.target.value)}
              >
                <option value="all">全部站點 (全系統)</option>
                {stores.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* 卡片 2：剩餘空位與狀態圖例 (完全參照 InstructionModal) */}
          <div className="admin-panel-card">
            <strong>剩餘空位</strong>
            {legendRows.map((row) => (
              <p key={row.level} className="admin-legend-row">
                <span
                  className="admin-legend-dot"
                  style={{ backgroundColor: LEVELS[row.level].color }}
                />
                <span>{row.text}</span>
              </p>
            ))}
            <p className="admin-legend-row">
              <span className="admin-legend-dot" style={{ backgroundColor: '#6c757d' }} />
              <span>設備維護中</span>
            </p>
          </div>

          {/* 卡片 3：系統連線與權限 */}
          <div className="admin-panel-card">
            <strong>系統狀態</strong>
            <div style={{ fontSize: '13px', color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: '#28a745' }}></span>
                <span>系統連線：正常運作中</span>
              </div>
              <div>身分權限：捷運系統管理員</div>
              <div>同步頻率：即時輪詢</div>
            </div>
          </div>
        </aside>

        {/* 中間欄：主要管理工作台（替代地圖區域） */}
        <section className="admin-center-view">
          {activeTab === 'lockers' && (
            <LockersTab
              stations={stores}
              lockers={lockers}
              selectedStation={selectedStation}
              onStationChange={setSelectedStation}
              onToggleMaintenance={handleToggleMaintenance}
              onEmergencyUnlock={handleEmergencyUnlock}
              onMoveToStorage={() => setActiveTab('overdue')}
              showToast={showToast}
            />
          )}

          {activeTab === 'dashboard' && (
            <DashboardTab
              stations={stores}
              lockers={lockers}
              orders={orders}
              overdueItems={overdueItems}
              selectedStation={selectedStation}
              onNavigateTab={setActiveTab}
            />
          )}

          {activeTab === 'orders' && (
            <OrdersTab
              stations={stores}
              orders={orders}
              selectedStation={selectedStation}
              onStationChange={setSelectedStation}
              onCancelOrder={handleCancelOrder}
              onMoveToStorageFromOrder={() => setActiveTab('overdue')}
              showToast={showToast}
            />
          )}

          {activeTab === 'overdue' && (
            <OverdueTab
              overdueItems={overdueItems}
              lockers={lockers}
              stations={stores}
              selectedStation={selectedStation}
              onProcessClaim={handleProcessClaim}
              onExecuteMoveToStorage={handleExecuteMoveToStorage}
              showToast={showToast}
            />
          )}

          {activeTab === 'users' && (
            <UsersTab
              users={users}
              onToggleRole={handleToggleRole}
              onToggleStatus={handleToggleStatus}
              showToast={showToast}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsTab
              settings={settings}
              onSaveSettings={handleSaveSettings}
              showToast={showToast}
            />
          )}
        </section>

        {/* 右欄：站點監控清單 (與首頁 aside.home-stations 完全一致) */}
        <aside className="admin-stations-col">
          <div className="admin-stations-header">
            <strong>選擇站點</strong>
            <span>共 {stores.length} 站</span>
          </div>

          <div className="admin-stations-list">
            {stores.map((store) => {
              const isSelected = selectedStation === store.id
              const status = getStatus(store)
              const available = getAvailable(store)
              const total = getTotal(store)
              const large = getLargeAvailable(store)
              const small = getSmallAvailable(store)
              const percent = total ? Math.round((available / total) * 100) : 0

              return (
                <div
                  key={store.id}
                  className={`admin-station-card ${isSelected ? 'is-selected' : ''}`}
                  style={{ '--status-color': status.color }}
                  onClick={() => {
                    // 若已選中此站點，再次點擊取消篩選；否則選取該站點
                    setSelectedStation(isSelected ? 'all' : store.id)
                  }}
                >
                  <div className="admin-station-card-top">
                    <span className="admin-station-card-name">{store.name}</span>
                    <span className="admin-station-card-tag">{status.text}</span>
                  </div>

                  <div className="admin-station-card-line">{store.line}</div>

                  <div className="admin-station-card-bottom">
                    <span>
                      可用 <b>{available}</b> / {total}
                    </span>
                    <span>
                      大 {large} • 小 {small}
                    </span>
                  </div>

                  <div className="admin-station-card-bar">
                    <div
                      className="admin-station-card-fill"
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </aside>
      </main>

      {/* 操作成功 Toast 提示 */}
      {toastMessage && (
        <div className="admin-toast-banner">
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  )
}
