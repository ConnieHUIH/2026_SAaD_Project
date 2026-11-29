import { useState, useEffect } from 'react'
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
import { apiRequest, checkLogin } from '../../utils/auth'
import './AdminPage.css'

// 資料每 30 秒自動更新一次（逾時、取件等狀態會隨時間改變）
const REFRESH_MS = 30 * 1000

// 一次抓齊後台需要的資料（全部都要管理者帳號，見 backend/admin.py）
async function loadAdminData() {
  const paths = {
    stations: '/api/stations',
    lockers: '/api/admin/lockers',
    orders: '/api/admin/orders',
    storage: '/api/admin/storage',
    users: '/api/admin/users',
    settings: '/api/admin/settings',
    logs: '/api/admin/logs?limit=30',
  }
  const keys = Object.keys(paths)
  const results = await Promise.all(keys.map((k) => apiRequest(paths[k])))
  const failed = results.find((r) => !r.ok)
  if (failed) return { ok: false, status: failed.status, message: failed.message }
  return { ok: true, data: Object.fromEntries(keys.map((k, i) => [k, results[i].data])) }
}

export default function AdminPage() {
  const navigate = useNavigate()

  // 權限：checking 確認中 / denied 不是管理者 / ok
  const [access, setAccess] = useState('checking')
  const [admin, setAdmin] = useState(null)

  // 預設頁籤為「櫃位監控」工作台
  const [activeTab, setActiveTab] = useState('lockers')
  const [selectedStation, setSelectedStation] = useState('all')

  // 後端資料（載入前 data 是 null）
  const [data, setData] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [reloadKey, setReloadKey] = useState(0) // 加 1 就重新抓一次
  const reload = () => setReloadKey((k) => k + 1)

  // Toast 訊息提示
  const [toastMessage, setToastMessage] = useState('')

  const showToast = (msg) => {
    setToastMessage(msg)
    setTimeout(() => {
      setToastMessage('')
    }, 3500)
  }

  // 1. 確認是管理者：沒登入帶去登入頁（登入後回到這裡），不是管理者顯示沒有權限
  useEffect(() => {
    let alive = true
    checkLogin().then((user) => {
      if (!alive) return
      if (!user) {
        navigate('/login', { replace: true, state: { from: '/admin' } })
      } else if (user.role !== 'admin') {
        setAccess('denied')
      } else {
        setAdmin(user)
        setAccess('ok')
      }
    })
    return () => { alive = false }
  }, [navigate])

  // 2. 載入資料，之後每 30 秒更新
  useEffect(() => {
    if (access !== 'ok') return
    let alive = true
    loadAdminData().then((res) => {
      if (!alive) return
      if (res.ok) {
        setData(res.data)
        setLoadError('')
      } else if (res.status === 401) {
        navigate('/login', { replace: true, state: { from: '/admin' } })
      } else if (res.status === 403) {
        setAccess('denied')
      } else {
        setLoadError(res.message)
      }
    })
    return () => { alive = false }
  }, [access, reloadKey, navigate])

  useEffect(() => {
    if (access !== 'ok') return
    const timer = setInterval(() => setReloadKey((k) => k + 1), REFRESH_MS)
    return () => clearInterval(timer)
  }, [access])

  // 呼叫會改資料的 API：成功就重新整理並回傳 true；失敗顯示後端的錯誤訊息並回傳 false
  const act = async (path, method, body) => {
    const res = await apiRequest(path, { method, body })
    if (!res.ok) {
      showToast(res.message)
      return false
    }
    reload()
    return res.data || true
  }

  const stores = data?.stations?.length ? data.stations : STORES
  const lockers = data?.lockers || []
  const orders = data?.orders || []
  const overdueItems = data?.storage || []
  const users = data?.users || []
  const settings = data?.settings || null
  const logs = data?.logs || []

  // 櫃位維護切換
  const handleToggleMaintenance = (lockerId) => {
    const locker = lockers.find((l) => l.id === lockerId)
    return act(`/api/admin/lockers/${lockerId}/maintenance`, 'POST', {
      maintenance: locker?.status !== 'maintenance',
    })
  }

  // 緊急開櫃（系統沒有接真的櫃子，後端只記在操作紀錄）
  const handleEmergencyUnlock = (lockerId, reason, operatorName) =>
    act(`/api/admin/lockers/${lockerId}/emergency-unlock`, 'POST', { reason, operatorName })

  // 移出保管：後端建立保管案號、訂單改為移出保管、櫃位釋出
  const handleExecuteMoveToStorage = ({ locker, sealNo, itemDesc, inspectorName }) =>
    act(`/api/admin/lockers/${locker.id}/move-to-storage`, 'POST', {
      sealNo,
      itemDescription: itemDesc,
      inspectorName,
    })

  // 取消訂單並釋出櫃位
  const handleCancelOrder = (orderNo) => act(`/api/admin/orders/${orderNo}/cancel`, 'POST')

  // 旅客領回保管品結案
  const handleProcessClaim = (storageId, remark) =>
    act(`/api/admin/storage/${storageId}/claim`, 'POST', { remark })

  // 會員權限切換（不能改自己、至少保留一位管理者：後端會擋）
  const handleToggleRole = (userId) => {
    const user = users.find((u) => u.id === userId)
    return act(`/api/admin/users/${userId}`, 'PATCH', { role: user?.role === 'admin' ? 'user' : 'admin' })
  }

  // 會員停權／恢復
  const handleToggleStatus = (userId) => {
    const user = users.find((u) => u.id === userId)
    return act(`/api/admin/users/${userId}`, 'PATCH', {
      status: user?.status === 'active' ? 'suspended' : 'active',
    })
  }

  // 儲存設定
  const handleSaveSettings = (newSettings) => act('/api/admin/settings', 'PUT', newSettings)

  // 可以移出保管的櫃位數與維修數量
  const overdueCount = lockers.filter((l) => l.canMoveToStorage).length
  const maintenanceCount = lockers.filter((l) => l.status === 'maintenance').length
  const activeOrderCount = orders.filter((o) => o.status === 'in_use' || o.status === 'paid').length

  if (access !== 'ok') {
    return (
      <div className="admin-page">
        <main style={{ maxWidth: '480px', margin: '120px auto', padding: '0 20px', textAlign: 'center' }}>
          {access === 'checking' ? (
            <p>確認管理者權限中…</p>
          ) : (
            <div className="admin-card" style={{ alignItems: 'center', gap: '16px' }}>
              <h2 style={{ margin: 0 }}>沒有權限</h2>
              <p style={{ margin: 0, color: 'var(--text-muted)' }}>管理者後台只有管理者帳號可以進入。</p>
              <button className="btn-primary-admin" onClick={() => navigate('/')}>返回首頁</button>
            </div>
          )}
        </main>
      </div>
    )
  }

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
                <span style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: loadError ? '#dc3545' : '#28a745' }}></span>
                <span>系統連線：{loadError ? '連線異常' : '正常運作中'}</span>
              </div>
              <div>登入管理者：{admin?.name}（{admin?.email}）</div>
              <div>同步頻率：每 30 秒自動更新</div>
            </div>
          </div>
        </aside>

        {/* 中間欄：主要管理工作台（替代地圖區域） */}
        <section className="admin-center-view">
          {loadError && (
            <div className="admin-card" style={{ borderColor: '#dc3545', color: '#dc3545' }}>
              無法載入後台資料：{loadError}
              <button className="btn-secondary-admin" style={{ alignSelf: 'flex-start' }} onClick={reload}>重新載入</button>
            </div>
          )}
          {!data && !loadError && <div className="admin-card">載入後台資料中…</div>}

          {data && activeTab === 'lockers' && (
            <LockersTab
              stations={stores}
              lockers={lockers}
              selectedStation={selectedStation}
              onStationChange={setSelectedStation}
              onToggleMaintenance={handleToggleMaintenance}
              onEmergencyUnlock={handleEmergencyUnlock}
              onMoveToStorage={() => setActiveTab('overdue')}
              settings={settings}
              showToast={showToast}
            />
          )}

          {data && activeTab === 'dashboard' && (
            <DashboardTab
              stations={stores}
              lockers={lockers}
              orders={orders}
              overdueItems={overdueItems}
              logs={logs}
              settings={settings}
              selectedStation={selectedStation}
              onNavigateTab={setActiveTab}
            />
          )}

          {data && activeTab === 'orders' && (
            <OrdersTab
              stations={stores}
              orders={orders}
              selectedStation={selectedStation}
              onStationChange={setSelectedStation}
              onCancelOrder={handleCancelOrder}
              showToast={showToast}
            />
          )}

          {data && activeTab === 'overdue' && (
            <OverdueTab
              overdueItems={overdueItems}
              lockers={lockers}
              stations={stores}
              selectedStation={selectedStation}
              onProcessClaim={handleProcessClaim}
              onExecuteMoveToStorage={handleExecuteMoveToStorage}
              settings={settings}
              showToast={showToast}
            />
          )}

          {data && activeTab === 'users' && (
            <UsersTab
              users={users}
              currentUserId={admin?.id}
              onToggleRole={handleToggleRole}
              onToggleStatus={handleToggleStatus}
              showToast={showToast}
            />
          )}

          {data && activeTab === 'settings' && (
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
