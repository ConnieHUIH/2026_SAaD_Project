import { useState } from 'react'
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
} from 'recharts'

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

const calcRate = (part, total) => (total > 0 ? Math.round((part / total) * 1000) / 10 : 0)

// 逾期分類：涵蓋「逾期未使用」（missed / expired）與「逾時未取件」（overdue / moved）
const isOverdueOrder = (status) =>
  ['missed', 'expired', 'overdue', 'moved'].includes(status)

// 進行中分類：已付款 + 使用中
const isActiveOrder = (status) =>
  ['paid', 'in_use'].includes(status)

// 營收計算：排除取消與尚未付款
const calcOrderRevenue = (o) => {
  if (!o || o.status === 'cancelled' || o.status === 'pending_payment') return 0
  return (o.amount || 0) + (o.extraAmount || 0)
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
  const [selectedDate, setSelectedDate] = useState(todayString)
  const threshold = settings?.autoMoveThresholdHours ?? 24

  // 篩選站點資料（若有選定特定站點）
  const activeLockers = selectedStation && selectedStation !== 'all'
    ? lockers.filter((l) => l.stationId === selectedStation)
    : lockers

  const activeOrders = selectedStation && selectedStation !== 'all'
    ? orders.filter((o) => o.stationId === selectedStation)
    : orders

  // 頂端 4 項訂單統計
  const totalOrderCount = activeOrders.length
  const usedCount = activeOrders.filter((o) => o.status === 'completed').length
  const cancelledCount = activeOrders.filter((o) => o.status === 'cancelled').length
  const overdueOrderCount = activeOrders.filter((o) => isOverdueOrder(o.status)).length
  const inProgressOrderCount = activeOrders.filter((o) => isActiveOrder(o.status)).length

  const usedRate = calcRate(usedCount, totalOrderCount)
  const cancelledRate = calcRate(cancelledCount, totalOrderCount)
  const overdueRate = calcRate(overdueOrderCount, totalOrderCount)
  const inProgressRate = calcRate(inProgressOrderCount, totalOrderCount)

  // 選定日期的服務數據（預設為今日）
  const targetDate = selectedDate || todayString()
  const dayOrders = activeOrders.filter((o) => (o.createdAt || '').startsWith(targetDate))
  const dayUsedCount = dayOrders.filter((o) => o.status === 'completed').length
  const dayCancelledCount = dayOrders.filter((o) => o.status === 'cancelled').length
  const dayOverdueCount = dayOrders.filter((o) => isOverdueOrder(o.status)).length
  const dayActiveCount = dayOrders.filter((o) => isActiveOrder(o.status)).length

  const donutData = [
    { name: '使用數量', value: dayUsedCount, color: '#28a745' },
    { name: '取消數量', value: dayCancelledCount, color: '#6c757d' },
    { name: '逾期數量', value: dayOverdueCount, color: '#dc3545' },
    { name: '進行數量', value: dayActiveCount, color: '#7da6c3' },
  ]
  const donutTotal = donutData.reduce((acc, item) => acc + item.value, 0)
  const hasDonutData = donutTotal > 0

  // 營收情況：選定日期累計營收 vs 總累計營收
  const dayRevenue = dayOrders.reduce((sum, o) => sum + calcOrderRevenue(o), 0)
  const totalRevenue = activeOrders.reduce((sum, o) => sum + calcOrderRevenue(o), 0)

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

  const availableCount = activeLockers.filter((l) => l.status === 'available').length

  // 警示與即時動態
  const movableCount = activeLockers.filter((l) => l.canMoveToStorage).length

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
      events.push({
        key: `paid-${o.orderNo}`,
        color: '#7da6c3',
        at: o.paidAt,
        title: `${o.userName} 完成付款（${place}）`,
        sub: `訂單 ${o.orderNo}，NT$ ${o.amount}`,
      })
    }
    if (o.depositedAt) {
      events.push({
        key: `in-${o.orderNo}`,
        color: '#28a745',
        at: o.depositedAt,
        title: `${o.userName} 開櫃放入物品（${place}）`,
        sub: `預約至 ${o.endTime}`,
      })
    }
    if (o.pickedUpAt && o.status === 'completed') {
      events.push({
        key: `out-${o.orderNo}`,
        color: '#6c757d',
        at: o.pickedUpAt,
        title: `${o.userName} 取件完成（${place}）`,
        sub: o.extraAmount ? `逾時加收 NT$ ${o.extraAmount}` : '準時取件',
      })
    }
  })

  ;(logs || []).forEach((g, i) => {
    events.push({
      key: `log-${i}`,
      color: '#ffc107',
      at: (g.at || '').slice(0, 16),
      title: `${g.admin || '管理者'} ${ACTION_TEXT[g.action] || g.action}（${targetLabel(g.target)}）`,
      sub: g.detail || '',
    })
  })

  events.sort((a, b) => (b.at || '').localeCompare(a.at || ''))
  const feed = [...alerts, ...events.slice(0, 8)]

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* 異常警告橫幅 */}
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

      {/* 頂端 4 張 KPI 卡片（由左至右） */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
          gap: '12px',
        }}
      >
        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-title">總使用率&amp;數量</span>
            <span className="kpi-tag" style={{ backgroundColor: 'rgba(40, 167, 69, 0.15)', color: '#28a745' }}>
              已完成取件
            </span>
          </div>
          <div className="kpi-value-row">
            <span className="kpi-value" style={{ color: '#28a745' }}>{usedRate}%</span>
            <span className="kpi-subtext">{usedCount} / {totalOrderCount} 筆</span>
          </div>
          <div className="kpi-footer">已完成取件 ÷ 訂單數</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-title">總取消率&amp;數量</span>
            <span className="kpi-tag" style={{ backgroundColor: 'rgba(108, 117, 125, 0.15)', color: '#6c757d' }}>
              已取消
            </span>
          </div>
          <div className="kpi-value-row">
            <span className="kpi-value" style={{ color: '#6c757d' }}>{cancelledRate}%</span>
            <span className="kpi-subtext">{cancelledCount} / {totalOrderCount} 筆</span>
          </div>
          <div className="kpi-footer">已取消 ÷ 訂單數</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-title">總逾期率&amp;數量</span>
            <span className="kpi-tag" style={{ backgroundColor: 'rgba(220, 53, 69, 0.15)', color: '#dc3545' }}>
              逾期／逾時
            </span>
          </div>
          <div className="kpi-value-row">
            <span className="kpi-value" style={{ color: '#dc3545' }}>{overdueRate}%</span>
            <span className="kpi-subtext">{overdueOrderCount} / {totalOrderCount} 筆</span>
          </div>
          <div className="kpi-footer">(逾期未使用 + 逾時未取件) ÷ 訂單數</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-title">總進行率&amp;數量</span>
            <span className="kpi-tag" style={{ backgroundColor: 'rgba(125, 166, 195, 0.18)', color: '#7da6c3' }}>
              進行中
            </span>
          </div>
          <div className="kpi-value-row">
            <span className="kpi-value">{inProgressRate}%</span>
            <span className="kpi-subtext">{inProgressOrderCount} / {totalOrderCount} 筆</span>
          </div>
          <div className="kpi-footer">(已付款 + 使用中) ÷ 訂單數</div>
        </div>
      </div>

      {/* 中段橫框：約 2/3 甜甜圈圖 + 約 1/3 營收情況 */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 1fr)',
          gap: '16px',
        }}
      >
        {/* 左側約 2/3：本日服務數據-訂單數量（含日期選擇器） */}
        <div className="admin-card">
          <div className="admin-card-header">
            <h2 className="admin-card-title">本日服務數據-訂單數量</h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <input
                type="date"
                value={targetDate}
                max={todayString()}
                onChange={(e) => setSelectedDate(e.target.value || todayString())}
                aria-label="選擇統計日期"
                style={{
                  height: '30px',
                  padding: '0 8px',
                  borderRadius: '6px',
                  border: '1px solid var(--border)',
                  backgroundColor: 'var(--bg)',
                  color: 'var(--text)',
                  fontSize: '12px',
                  fontFamily: 'inherit',
                  cursor: 'pointer',
                }}
              />
              {targetDate !== todayString() && (
                <button
                  type="button"
                  className="btn-secondary-admin"
                  style={{ fontSize: '12px', padding: '4px 8px' }}
                  onClick={() => setSelectedDate(todayString())}
                >
                  回今天
                </button>
              )}
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'minmax(200px, 240px) minmax(0, 1fr)',
              alignItems: 'center',
              gap: '16px',
              minHeight: '220px',
            }}
          >
            {/* 甜甜圈圖 + 正中央數字 */}
            <div style={{ position: 'relative', width: '100%', height: '210px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={hasDonutData ? donutData : [{ name: '尚無訂單', value: 1, color: '#e0e6ed' }]}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={58}
                    outerRadius={82}
                    paddingAngle={hasDonutData ? 2 : 0}
                    stroke="none"
                  >
                    {(hasDonutData ? donutData : [{ color: '#e0e6ed' }]).map((entry, idx) => (
                      <Cell key={`cell-${idx}`} fill={entry.color} />
                    ))}
                  </Pie>
                  {hasDonutData && (
                    <Tooltip
                      formatter={(val, name) => [`${val} 筆`, name]}
                      contentStyle={{
                        backgroundColor: 'var(--card-bg)',
                        border: '1px solid var(--border)',
                        borderRadius: '8px',
                        color: 'var(--text)',
                        fontSize: '13px',
                      }}
                    />
                  )}
                </PieChart>
              </ResponsiveContainer>

              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  pointerEvents: 'none',
                }}
              >
                <span style={{ fontSize: '26px', fontWeight: 'bold', color: 'var(--text)', lineHeight: 1.1 }}>
                  {dayOrders.length}
                </span>
                <span style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
                  {targetDate === todayString() ? '今日訂單' : '當日訂單'}
                </span>
              </div>
            </div>

            {/* 4 項數量明細對照 */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '10px' }}>
              {donutData.map((item) => (
                <div
                  key={item.name}
                  style={{
                    backgroundColor: 'var(--bg)',
                    border: '1px solid var(--border)',
                    borderRadius: '8px',
                    padding: '10px 12px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', color: 'var(--text-muted)' }}>
                    <span
                      style={{
                        width: '10px',
                        height: '10px',
                        borderRadius: '50%',
                        backgroundColor: item.color,
                        flexShrink: 0,
                      }}
                    />
                    <span>{item.name}</span>
                  </div>
                  <div style={{ fontSize: '20px', fontWeight: 'bold', color: 'var(--text)' }}>
                    {item.value} <span style={{ fontSize: '12px', fontWeight: 'normal', color: 'var(--text-muted)' }}>筆</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 右側約 1/3：營收情況 */}
        <div className="admin-card" style={{ justifyContent: 'space-between' }}>
          <div className="admin-card-header">
            <h2 className="admin-card-title">營收情況</h2>
            <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>含逾時加收</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', margin: 'auto 0' }}>
            <div
              style={{
                backgroundColor: 'var(--bg)',
                border: '1px solid var(--border)',
                borderRadius: '10px',
                padding: '14px 16px',
              }}
            >
              <div style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '6px' }}>
                本日累計營收{targetDate !== todayString() ? `（${targetDate}）` : ''}
              </div>
              <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#7da6c3' }}>
                NT$ {dayRevenue.toLocaleString()}
              </div>
            </div>

            <div
              style={{
                backgroundColor: 'var(--bg)',
                border: '1px solid var(--border)',
                borderRadius: '10px',
                padding: '14px 16px',
              }}
            >
              <div style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '6px' }}>
                總累計營收
              </div>
              <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#28a745' }}>
                NT$ {totalRevenue.toLocaleString()}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 下方兩欄：左側各站點即時容量與使用率，右側站務即時動態 */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '16px' }}>
        {/* 左側：各站點即時容量與使用率 */}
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

        {/* 右側：站務即時動態與捷運營運規範指引 */}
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