import React, { useState, useEffect } from 'react'
import AdminSidebar from './components/AdminSidebar'
import AdminHeader from './components/AdminHeader'
import DashboardTab from './components/DashboardTab'
import LockersTab from './components/LockersTab'
import OrdersTab from './components/OrdersTab'
import OverdueTab from './components/OverdueTab'
import UsersTab from './components/UsersTab'
import SettingsTab from './components/SettingsTab'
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
  const [activeTab, setActiveTab] = useState('dashboard')
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)

  // 業務資料狀態
  const [stations, setStations] = useState(INITIAL_STATIONS)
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
          setStations(data)
        }
      })
      .catch(() => {
        // 後端未開啟時使用初始資料
      })
  }, [])

  // 櫃位維修切換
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

  // 執行移出保管處置（從櫃位視窗直接移出）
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
      stationName: stations.find((s) => s.id === locker.stationId)?.name || '捷運站',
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

  // 手動重整數據
  const handleRefresh = () => {
    showToast('已更新取得各站點與櫃位最新即時狀態！')
  }

  const overdueCount = lockers.filter((l) => l.status === 'overdue' || (l.overdueHours && l.overdueHours >= 24)).length
  const activeOrderCount = orders.filter((o) => o.status === 'in_use' || o.status === 'paid').length
  const maintenanceCount = lockers.filter((l) => l.status === 'maintenance').length

  return (
    <div className="admin-container">
      {/* 側邊導航欄 */}
      <AdminSidebar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
        overdueCount={overdueCount}
        activeOrderCount={activeOrderCount}
        maintenanceCount={maintenanceCount}
      />

      {/* 右側主頁面區 */}
      <div className="admin-main">
        {/* 頂部 Header */}
        <AdminHeader activeTab={activeTab} onRefresh={handleRefresh} />

        {/* 內容區塊 */}
        <main className="admin-content">
          {activeTab === 'dashboard' && (
            <DashboardTab
              stations={stations}
              lockers={lockers}
              orders={orders}
              overdueItems={overdueItems}
              onNavigateTab={setActiveTab}
            />
          )}

          {activeTab === 'lockers' && (
            <LockersTab
              stations={stations}
              lockers={lockers}
              onToggleMaintenance={handleToggleMaintenance}
              onEmergencyUnlock={handleEmergencyUnlock}
              onMoveToStorage={(locker) => {
                setActiveTab('overdue')
              }}
              showToast={showToast}
            />
          )}

          {activeTab === 'orders' && (
            <OrdersTab
              stations={stations}
              orders={orders}
              onCancelOrder={handleCancelOrder}
              onMoveToStorageFromOrder={(order) => {
                setActiveTab('overdue')
              }}
              showToast={showToast}
            />
          )}

          {activeTab === 'overdue' && (
            <OverdueTab
              overdueItems={overdueItems}
              lockers={lockers}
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
        </main>
      </div>

      {/* 操作成功 Toast 提示 */}
      {toastMessage && (
        <div className="admin-toast">
          <span>✅</span>
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  )
}
