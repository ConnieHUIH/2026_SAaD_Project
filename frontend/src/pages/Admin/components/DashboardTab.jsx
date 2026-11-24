// 操作紀錄（admin_logs）的動作名稱
const ACTION_TEXT = {
  locker_maintenance_on: '設為維修中',
  locker_maintenance_off: '解除維修',
  locker_emergency_unlock: '緊急開櫃',
  storage_move: '移出保管',
  storage_claim: '保管品領回結案',
  order_cancel: '取消訂單',
  user_role: '變更會員權限',
  user_status: '變更會員狀態',
  settings_update: '修改系統設定',
}

const pad = (n) => String(n).padStart(2, '0')
const todayString = () => {
  const d = new Date()
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export default function DashboardTab({
  stations,
  lockers,
  orders,
  logs,
  settings,
  selectedStation,
  onNavigateTab,
}) {
  const threshold = settings?.autoMoveThresholdHours ?? 24

  // 篩選站點資料（若有選定特定站點）
  const activeLockers = selectedStation && selectedStation !== 'all'
    ? lockers.filter((l) => l.stationId === selectedStation)
    : lockers

  const activeOrders = selectedStation && selectedStation !== 'all'
    ? orders.filter((o) => o.stationId === selectedStation)
    : orders

  // 統計數值計算
  const totalLockers = activeLockers.length
  const inUseCount = activeLockers.filter((l) => l.status === 'in_use').length
  const paidCount = activeLockers.filter((l) => l.status === 'paid').length
  const maintenanceCount = activeLockers.filter((l) => l.status === 'maintenance').length
  const overdueCount = activeLockers.filter((l) => l.status === 'overdue').length
  const movableCount = activeLockers.filter((l) => l.canMoveToStorage).length // 可以移出保管的
  const availableCount = activeLockers.filter((l) => l.status === 'available').length

  const occupancyRate = totalLockers > 0
    ? Math.round(((inUseCount + paidCount) / totalLockers) * 100)
    : 0

  // 今日統計：今天建立的訂單（不含取消、逾時未付款）；營收只算已付款的
  const today = todayString()
  const todayOrders = activeOrders.filter(
    (o) => (o.createdAt || '').startsWith(today) && o.status !== 'cancelled' && o.status !== 'expired'
  )
  const todayRevenue = todayOrders
    .filter((o) => o.status !== 'pending_payment')
    .reduce((sum, o) => sum + (o.amount || 0) + (o.extraAmount || 0), 0)

  // 正常履約率：已結束的訂單中，準時取件（沒有逾時費）的比例
  const finishedOrders = activeOrders.filter((o) => ['completed', 'moved', 'missed'].includes(o.status))
  const onTimeOrders = finishedOrders.filter((o) => o.status === 'completed' && !o.extraAmount)
  const fulfilmentRate = finishedOrders.length
    ? Math.round((onTimeOrders.length / finishedOrders.length) * 1000) / 10
    : null

  // 即時動態：可移出保管的櫃位（最上面），加上最近的付款、寄物、取件與管理者操作
  const lockerById = Object.fromEntries(lockers.map((l) => [l.id, l]))
  const targetLabel = (target) => {
    const [kind, id] = (target || '').split(':')
    if (kind === 'locker') {
      const l = lockerById[Number(id)]
      return l ? `${l.stationName} ${l.zone} ${l.code}` : target
    }
    if (kind === 'order') return `訂單 ${id}`
    if (kind === 'storage') return `保管案號 ${id}`
    if (kind === 'user') return '會員'
    return '系統設定'
  }
  const alerts = activeLockers
    .filter((l) => l.canMoveToStorage)
    .map((l) => ({
      key: `alert-${l.id}`,
      color: '#dc3545',
      at: l.endTime,
      title: `${l.stationName} ${l.zone} ${l.code} 寄放已 ${l.storedHours} 小時未取`,
      sub: `租用人：${l.currentUser || '未知'}，已符合移出保管資格。`,
    }))
  const events = []
  activeOrders.forEach((o) => {
    const place = `${o.stationName} ${o.zone} ${o.lockerCode}`
    if (o.paidAt) {
      events.push({ key: `paid-${o.orderNo}`, color: '#7da6c3', at: o.paidAt,
        title: `${o.userName} 完成付款（${place}）`, sub: `訂單 ${o.orderNo}，NT$ ${o.amount}` })
    }
    if (o.depositedAt) {
      events.push({ key: `in-${o.orderNo}`, color: '#28a745', at: o.depositedAt,
        title: `${o.userName} 開櫃放入物品（${place}）`, sub: `預約至 ${o.endTime}` })
    }
    if (o.pickedUpAt && o.status === 'completed') {
      events.push({ key: `out-${o.orderNo}`, color: '#6c757d', at: o.pickedUpAt,
        title: `${o.userName} 取件完成（${place}）`,
        sub: o.extraAmount ? `逾時加收 NT$ ${o.extraAmount}` : '準時取件' })
    }
  })
  ;(logs || []).forEach((g, i) => {
    events.push({ key: `log-${i}`, color: '#ffc107', at: (g.at || '').slice(0, 16),
      title: `${g.admin || '管理者'} ${ACTION_TEXT[g.action] || g.action}（${targetLabel(g.target)}）`,
      sub: g.detail || '' })
  })
  events.sort((a, b) => (b.at || '').localeCompare(a.at || ''))
  const feed = [...alerts, ...events.slice(0, 8)]

  // 各站使用率計算
  const stationStats = stations.map((st) => {
    const stLockers = lockers.filter((l) => l.stationId === st.id)
    const total = stLockers.length
    const busy = stLockers.filter((l) => l.status === 'in_use' || l.status === 'paid' || l.status === 'overdue').length
    const rate = total > 0 ? Math.round((busy / total) * 100) : 0
    return {
      ...st,
      total,
      busy,
      rate,
    }
  })

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* 異常警告橫幅 (若有逾期超過 24 小時的櫃位) */}
      {movableCount > 0 && (
        <div
          style={{
            backgroundColor: 'rgba(220, 53, 69, 0.08)',
            border: '1px solid #dc3545',
            borderRadius: '10px',
            padding: '12px 18px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            flexWrap: 'wrap',
          }}
        >
          <div>
            <strong style={{ color: '#dc3545', fontSize: '14px', display: 'block' }}>
              捷運法規注意：目前有 {movableCount} 格置物櫃寄放超過 {threshold} 小時未取件
            </strong>
            <p style={{ margin: '2px 0 0 0', fontSize: '13px', color: 'var(--text-muted)' }}>
              依臺北捷運置物櫃規章，存放逾 {threshold} 小時未取件者，管理單位應會同站務員將物品移出保管並登記封條。
            </p>
          </div>
          <button
            className="btn-danger-admin"
            style={{ padding: '6px 14px', fontSize: '13px' }}
            onClick={() => onNavigateTab('overdue')}
          >
            前往移出保管處理
          </button>
        </div>
      )}

      {/* 頂部 5 大關鍵 KPI 卡片 */}
      <div className="kpi-grid">
        {/* KPI 1 */}
        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-title">總置物櫃數量</span>
            <span className="kpi-tag" style={{ backgroundColor: 'rgba(125, 166, 195, 0.15)', color: '#7da6c3' }}>
              在線總量
            </span>
          </div>
          <div className="kpi-value-row">
            <span className="kpi-value">{totalLockers}</span>
            <span className="kpi-subtext">格</span>
          </div>
          <div className="kpi-footer">
            <span>分佈於 {stations.length} 個捷運站點</span>
          </div>
        </div>

        {/* KPI 2 */}
        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-title">即時使用率</span>
            <span className="kpi-tag" style={{ backgroundColor: 'rgba(40, 167, 69, 0.15)', color: '#28a745' }}>
              使用中
            </span>
          </div>
          <div className="kpi-value-row">
            <span className="kpi-value">{occupancyRate}%</span>
            <span className="kpi-subtext">{inUseCount + paidCount} 格佔用</span>
          </div>
          <div className="kpi-footer">
            <span className="kpi-trend-up">空閒可租：{availableCount} 格</span>
          </div>
        </div>

        {/* KPI 3 */}
        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-title">今日累計預約</span>
            <span className="kpi-tag" style={{ backgroundColor: 'rgba(23, 162, 184, 0.15)', color: '#17a2b8' }}>
              訂單數
            </span>
          </div>
          <div className="kpi-value-row">
            <span className="kpi-value">{todayOrders.length}</span>
            <span className="kpi-subtext">筆訂單</span>
          </div>
          <div className="kpi-footer">
            <span>{fulfilmentRate === null ? '尚無已結束的訂單' : `正常履約率 ${fulfilmentRate}%`}</span>
          </div>
        </div>

        {/* KPI 4 */}
        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-title">今日累計營收</span>
            <span className="kpi-tag" style={{ backgroundColor: 'rgba(255, 193, 7, 0.15)', color: '#b06000' }}>
              營收額
            </span>
          </div>
          <div className="kpi-value-row">
            <span className="kpi-value">NT$ {todayRevenue.toLocaleString()}</span>
          </div>
          <div className="kpi-footer">
            <span>含逾時加收費用</span>
          </div>
        </div>

        {/* KPI 5 */}
        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-title">設備維修與異常</span>
            <span className="kpi-tag" style={{ backgroundColor: 'rgba(220, 53, 69, 0.15)', color: '#dc3545' }}>
              異常項目
            </span>
          </div>
          <div className="kpi-value-row">
            <span className="kpi-value" style={{ color: maintenanceCount > 0 ? '#dc3545' : 'inherit' }}>
              {maintenanceCount}
            </span>
            <span className="kpi-subtext">格維修中</span>
          </div>
          <div className="kpi-footer">
            <span>逾期未取：{overdueCount} 格</span>
          </div>
        </div>
      </div>

      {/* 兩欄區塊：左側站點使用率，右側即時處置日誌 */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '16px' }}>
        {/* 左側：捷運站點使用率分佈 */}
        <div className="admin-card">
          <div className="admin-card-header">
            <h2 className="admin-card-title">
              <span>各站點即時容量與使用率</span>
            </h2>
            <button
              className="btn-secondary-admin"
              style={{ fontSize: '12px', padding: '4px 10px' }}
              onClick={() => onNavigateTab('lockers')}
            >
              檢視所有櫃位
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {stationStats.map((st) => {
              const fillColor =
                st.rate > 80 ? '#dc3545' : st.rate > 50 ? '#7da6c3' : '#28a745'
              const isCurrent = selectedStation === st.id

              return (
                <div
                  key={st.id}
                  className="station-stat-item"
                  style={isCurrent ? { backgroundColor: 'rgba(125, 166, 195, 0.08)', borderRadius: '6px', padding: '6px 8px' } : {}}
                >
                  <div className="station-stat-meta">
                    <div>
                      <span className="station-stat-name">{st.name}</span>
                      <span style={{ fontSize: '12px', color: 'var(--text-muted)', marginLeft: '6px' }}>
                        ({st.line})
                      </span>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <span className="station-stat-rate" style={{ color: fillColor }}>
                        {st.rate}%
                      </span>
                      <span style={{ fontSize: '12px', color: 'var(--text-muted)', marginLeft: '6px' }}>
                        ({st.busy} / {st.total} 格)
                      </span>
                    </div>
                  </div>
                  <div className="progress-track">
                    <div
                      className="progress-fill"
                      style={{
                        width: `${Math.min(st.rate, 100)}%`,
                        backgroundColor: fillColor,
                      }}
                    ></div>
                  </div>
                </div>
              )
            })}
          </div>

          {/* 尺寸櫃位即時統計 */}
          <div
            style={{
              marginTop: '6px',
              padding: '12px',
              backgroundColor: 'var(--bg)',
              borderRadius: '8px',
              display: 'flex',
              justifyContent: 'space-around',
              textAlign: 'center',
            }}
          >
            <div>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>大格櫃位 ({settings?.largePricePerHour}元/時)</div>
              <div style={{ fontSize: '16px', fontWeight: 'bold', color: 'var(--text)', marginTop: '2px' }}>
                {activeLockers.filter((l) => l.size === 'large' && (l.status === 'in_use' || l.status === 'paid')).length} / {activeLockers.filter((l) => l.size === 'large').length}
              </div>
            </div>
            <div style={{ borderRight: '1px solid var(--border)' }}></div>
            <div>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>小格櫃位 ({settings?.smallPricePerHour}元/時)</div>
              <div style={{ fontSize: '16px', fontWeight: 'bold', color: 'var(--text)', marginTop: '2px' }}>
                {activeLockers.filter((l) => l.size === 'small' && (l.status === 'in_use' || l.status === 'paid')).length} / {activeLockers.filter((l) => l.size === 'small').length}
              </div>
            </div>
            <div style={{ borderRight: '1px solid var(--border)' }}></div>
            <div>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>目前閒置可用</div>
              <div style={{ fontSize: '16px', fontWeight: 'bold', color: '#28a745', marginTop: '2px' }}>
                {availableCount} 格
              </div>
            </div>
          </div>
        </div>

        {/* 右側：即時活動紀錄與捷運營運規範指引 */}
        <div className="admin-card">
          <div className="admin-card-header">
            <h2 className="admin-card-title">
              <span>站務即時動態與處置紀錄</span>
            </h2>
            <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>每 30 秒自動更新</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {feed.length === 0 && (
              <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>目前還沒有任何動態</div>
            )}
            {feed.map((ev) => (
              <div
                key={ev.key}
                style={{
                  display: 'flex',
                  gap: '10px',
                  padding: '8px 12px',
                  backgroundColor: 'var(--bg)',
                  borderRadius: '8px',
                  borderLeft: `4px solid ${ev.color}`,
                }}
              >
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: '13px', fontWeight: '600' }}>{ev.title}</div>
                  {ev.sub && (
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>{ev.sub}</div>
                  )}
                  {ev.at && (
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>{ev.at}</div>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* 捷運規範小筆記 */}
          <div
            style={{
              padding: '10px 12px',
              borderRadius: '8px',
              backgroundColor: 'rgba(125, 166, 195, 0.08)',
              border: '1px dashed #7da6c3',
              fontSize: '12px',
              lineHeight: '1.6',
            }}
          >
            <strong style={{ color: '#7da6c3' }}>臺北捷運置物櫃營運規範備忘：</strong>
            <ul style={{ paddingLeft: '18px', margin: '4px 0 0 0' }}>
              <li>單次預約最長 {settings?.maxBookingHours} 小時；逾期未滿 1 小時以 1 小時計費。</li>
              <li>存放逾 {threshold} 小時未取，管理單位應會同會勘開櫃將物品移出保管。</li>
              <li>移出保管之物品自移出日起逾 {settings?.maxStorageDays} 日未領回者，依法公告銷毀或拍賣。</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}
