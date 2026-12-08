import { useState, useMemo } from 'react'
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Legend,
  AreaChart,
  Area,
} from 'recharts'

// 操作紀錄（admin_logs）的動作名稱
// 分鐘 → 「X 小時 Y 分」或「Y 分鐘」
const fmtDuration = (min) => {
  const m = Math.max(0, Math.floor(min || 0))
  return m < 60 ? `${m} 分鐘` : `${Math.floor(m / 60)} 小時 ${m % 60} 分`
}

const ACTION_TEXT = {
  locker_maintenance_on: '設為維修中',
  locker_maintenance_off: '解除維修',
  locker_emergency_unlock: '緊急開櫃',
  storage_move: '移出保管',
  storage_claim: '保管品領回結案',
  locker_maintenance_cancel: '維修取消預約並通知使用者',
  order_compensate: '補償調整租期／櫃位',
  notify_send: '發送通知給使用者',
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
const currentMonthString = () => {
  const d = new Date()
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
}
const getDaysInMonth = (yearMonth) => {
  const [y, m] = yearMonth.split('-').map(Number)
  if (!y || !m) return 31
  return new Date(y, m, 0).getDate()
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
  const [selectedMonth, setSelectedMonth] = useState(currentMonthString)
  const [monthlyTab, setMonthlyTab] = useState('service') // 'service' | 'orders' | 'revenue'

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

  // 月紀錄統計（選定月份，預設為本月）
  const targetMonth = selectedMonth || currentMonthString()
  const monthOrders = useMemo(
    () => activeOrders.filter((o) => (o.createdAt || '').startsWith(targetMonth)),
    [activeOrders, targetMonth]
  )

const monthStats = useMemo(() => {
    const total = monthOrders.length
    const used = monthOrders.filter((o) => o.status === 'completed').length
    const cancelled = monthOrders.filter((o) => o.status === 'cancelled').length
    const overdue = monthOrders.filter((o) => isOverdueOrder(o.status)).length
    const active = monthOrders.filter((o) => isActiveOrder(o.status)).length
    const revenue = monthOrders.reduce((sum, o) => sum + calcOrderRevenue(o), 0)

    const daysCount = getDaysInMonth(targetMonth)
    const dailySeries = Array.from({ length: daysCount }, (_, idx) => {
      const dayNum = idx + 1
      const dateStr = `${targetMonth}-${pad(dayNum)}`
      const rows = monthOrders.filter((o) => (o.createdAt || '').startsWith(dateStr))
      return {
        date: dateStr,
        label: `${pad(dayNum)}日`,
        total: rows.length,
        used: rows.filter((o) => o.status === 'completed').length,
        cancelled: rows.filter((o) => o.status === 'cancelled').length,
        overdue: rows.filter((o) => isOverdueOrder(o.status)).length,
        active: rows.filter((o) => isActiveOrder(o.status)).length,
        revenue: rows.reduce((sum, o) => sum + calcOrderRevenue(o), 0),
      }
    })

    const maxDayRevenueItem = dailySeries.reduce(
      (best, cur) => (cur.revenue > best.revenue ? cur : best),
      { label: '-', revenue: 0 }
    )
    const avgDailyRevenue = daysCount > 0 ? Math.round(revenue / daysCount) : 0

    // 24 小時尖峰時段統計（解析 YYYY-MM-DD HH:mm 或 ISO 時間字串中的小時）
    const hourCounts = Array(24).fill(0)
    monthOrders.forEach((o) => {
      const timeSource = o.createdAt || o.depositedAt || ''
      const match = timeSource.match(/(?:T|\s)(\d{2}):/)
      if (match) {
        const h = Number(match[1])
        if (h >= 0 && h < 24) hourCounts[h] += 1
      }
    })

    // 找出訂單量前 3 高的尖峰小時（僅在有訂單時標記）
    const rankedHours = hourCounts
      .map((count, hour) => ({ hour, count }))
      .filter((item) => item.count > 0)
      .sort((a, b) => b.count - a.count)

    const top3Hours = new Set(rankedHours.slice(0, 3).map((item) => item.hour))
    const peakHourItem = rankedHours[0] || { hour: null, count: 0 }

    const hourlySeries = hourCounts.map((count, hour) => ({
      hour,
      label: `${pad(hour)}:00`,
      rangeLabel: `${pad(hour)}:00 - ${pad(hour)}:59`,
      count,
      isPeak: top3Hours.has(hour),
    }))

    // 找出連續 3 小時訂單總和最高的熱門時段區間
    let bestWindowStart = 0
    let bestWindowCount = 0
    for (let h = 0; h < 24; h += 1) {
      const sum3 = hourCounts[h] + hourCounts[(h + 1) % 24] + hourCounts[(h + 2) % 24]
      if (sum3 > bestWindowCount) {
        bestWindowCount = sum3
        bestWindowStart = h
      }
    }

    return {
      total,
      used,
      cancelled,
      overdue,
      active,
      usedRate: calcRate(used, total),
      cancelledRate: calcRate(cancelled, total),
      overdueRate: calcRate(overdue, total),
      activeRate: calcRate(active, total),
      revenue,
      avgDailyRevenue,
      maxDayRevenueItem,
      dailySeries,
      hourlySeries,
      peakHourItem,
      peakShareRate: calcRate(peakHourItem.count, total),
      bestWindowLabel:
        bestWindowCount > 0
          ? `${pad(bestWindowStart)}:00 - ${pad((bestWindowStart + 3) % 24)}:00`
          : '-',
      bestWindowCount,
    }
  }, [monthOrders, targetMonth])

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
      title: `${l.stationName} ${l.zone} ${l.code} 已寄放 ${fmtDuration(l.storedMinutes)}、逾期 ${fmtDuration(l.overdueMinutes)} 未取`,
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

  const tabItems = [
    { key: 'service', label: '服務數據' },
    { key: 'orders', label: '訂單數量' },
    { key: 'revenue', label: '營收情況' },
    { key: 'peak', label: '尖峰時段' }
  ]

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
              捷運法規注意：目前有 {movableCount} 格置物櫃已逾期未取件
            </strong>
            <p style={{ margin: '2px 0 0 0', fontSize: '13px', color: 'var(--text-muted)' }}>
              依臺北捷運置物櫃規章，租期已過仍未取件者，管理單位應會同站務員將物品移出保管並登記封條。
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

      {/* 本日服務數據下方：月紀錄（Tab 切換：服務數據 / 訂單數量 / 營收情況） */}
      <div className="admin-card">
        <div className="admin-card-header" style={{ flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <h2 className="admin-card-title">月紀錄</h2>
            <div
              role="tablist"
              aria-label="月紀錄切換"
              style={{
                display: 'inline-flex',
                backgroundColor: 'var(--bg)',
                border: '1px solid var(--border)',
                borderRadius: '8px',
                padding: '3px',
                gap: '4px',
              }}
            >
              {tabItems.map((tab) => {
                const active = monthlyTab === tab.key
                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setMonthlyTab(tab.key)}
                    style={{
                      padding: '4px 12px',
                      borderRadius: '6px',
                      border: 'none',
                      fontSize: '12px',
                      fontWeight: active ? '600' : '400',
                      cursor: 'pointer',
                      backgroundColor: active ? '#7da6c3' : 'transparent',
                      color: active ? '#ffffff' : 'var(--text-muted)',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    {tab.label}
                  </button>
                )
              })}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <input
              type="month"
              value={targetMonth}
              max={currentMonthString()}
              onChange={(e) => setSelectedMonth(e.target.value || currentMonthString())}
              aria-label="選擇統計月份"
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
            {targetMonth !== currentMonthString() && (
              <button
                type="button"
                className="btn-secondary-admin"
                style={{ fontSize: '12px', padding: '4px 8px' }}
                onClick={() => setSelectedMonth(currentMonthString())}
              >
                回本月
              </button>
            )}
          </div>
        </div>

        {/* Tab 1：服務數據 */}
        {monthlyTab === 'service' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                gap: '10px',
              }}
            >
              <div style={{ backgroundColor: 'var(--bg)', border: '1px solid var(--border)', borderRadius: '8px', padding: '12px' }}>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>本月訂單總數</div>
                <div style={{ fontSize: '20px', fontWeight: 'bold', color: 'var(--text)', marginTop: '4px' }}>
                  {monthStats.total} <span style={{ fontSize: '12px', fontWeight: 'normal', color: 'var(--text-muted)' }}>筆</span>
                </div>
              </div>
              <div style={{ backgroundColor: 'var(--bg)', border: '1px solid var(--border)', borderRadius: '8px', padding: '12px' }}>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>本月使用率</div>
                <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#28a745', marginTop: '4px' }}>
                  {monthStats.usedRate}% <span style={{ fontSize: '12px', fontWeight: 'normal', color: 'var(--text-muted)' }}>({monthStats.used} 筆)</span>
                </div>
              </div>
              <div style={{ backgroundColor: 'var(--bg)', border: '1px solid var(--border)', borderRadius: '8px', padding: '12px' }}>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>本月取消率</div>
                <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#6c757d', marginTop: '4px' }}>
                  {monthStats.cancelledRate}% <span style={{ fontSize: '12px', fontWeight: 'normal', color: 'var(--text-muted)' }}>({monthStats.cancelled} 筆)</span>
                </div>
              </div>
              <div style={{ backgroundColor: 'var(--bg)', border: '1px solid var(--border)', borderRadius: '8px', padding: '12px' }}>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>本月逾期／逾時率</div>
                <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#dc3545', marginTop: '4px' }}>
                  {monthStats.overdueRate}% <span style={{ fontSize: '12px', fontWeight: 'normal', color: 'var(--text-muted)' }}>({monthStats.overdue} 筆)</span>
                </div>
              </div>
              <div style={{ backgroundColor: 'var(--bg)', border: '1px solid var(--border)', borderRadius: '8px', padding: '12px' }}>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>本月進行中</div>
                <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#7da6c3', marginTop: '4px' }}>
                  {monthStats.activeRate}% <span style={{ fontSize: '12px', fontWeight: 'normal', color: 'var(--text-muted)' }}>({monthStats.active} 筆)</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2：訂單數量 */}
        {monthlyTab === 'orders' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ width: '100%', height: '220px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthStats.dailySeries} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                  <Tooltip
                    formatter={(val, name) => [`${val} 筆`, name]}
                    labelFormatter={(label) => `${targetMonth} ${label}`}
                    contentStyle={{
                      backgroundColor: 'var(--card-bg)',
                      border: '1px solid var(--border)',
                      borderRadius: '8px',
                      color: 'var(--text)',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="used" name="使用數量" stackId="a" fill="#28a745" />
                  <Bar dataKey="active" name="進行數量" stackId="a" fill="#7da6c3" />
                  <Bar dataKey="cancelled" name="取消數量" stackId="a" fill="#6c757d" />
                  <Bar dataKey="overdue" name="逾期數量" stackId="a" fill="#dc3545" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* Tab 3：營收情況 */}
        {monthlyTab === 'revenue' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
                gap: '10px',
              }}
            >
              <div style={{ backgroundColor: 'var(--bg)', border: '1px solid var(--border)', borderRadius: '8px', padding: '12px' }}>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>本月累計營收</div>
                <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#28a745', marginTop: '4px' }}>
                  NT$ {monthStats.revenue.toLocaleString()}
                </div>
              </div>
              <div style={{ backgroundColor: 'var(--bg)', border: '1px solid var(--border)', borderRadius: '8px', padding: '12px' }}>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>本月日均營收</div>
                <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#7da6c3', marginTop: '4px' }}>
                  NT$ {monthStats.avgDailyRevenue.toLocaleString()}
                </div>
              </div>
              <div style={{ backgroundColor: 'var(--bg)', border: '1px solid var(--border)', borderRadius: '8px', padding: '12px' }}>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>單日最高營收</div>
                <div style={{ fontSize: '20px', fontWeight: 'bold', color: 'var(--text)', marginTop: '4px' }}>
                  NT$ {monthStats.maxDayRevenueItem.revenue.toLocaleString()}{' '}
                  <span style={{ fontSize: '12px', fontWeight: 'normal', color: 'var(--text-muted)' }}>
                    ({monthStats.maxDayRevenueItem.label})
                  </span>
                </div>
              </div>
            </div>

            <div style={{ width: '100%', height: '200px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthStats.dailySeries} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                  <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                  <Tooltip
                    formatter={(val) => [`NT$ ${Number(val).toLocaleString()}`, '當日營收']}
                    labelFormatter={(label) => `${targetMonth} ${label}`}
                    contentStyle={{
                      backgroundColor: 'var(--card-bg)',
                      border: '1px solid var(--border)',
                      borderRadius: '8px',
                      color: 'var(--text)',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    stroke="#7da6c3"
                    fill="rgba(125, 166, 195, 0.25)"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </div>

{/* Tab 4：尖峰時段 */}
        {monthlyTab === 'peak' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
                gap: '10px',
              }}
            >
              <div style={{ backgroundColor: 'var(--bg)', border: '1px solid var(--border)', borderRadius: '8px', padding: '12px' }}>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>最尖峰小時</div>
                <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#dc3545', marginTop: '4px' }}>
                  {monthStats.peakHourItem.hour !== null
                    ? `${pad(monthStats.peakHourItem.hour)}:00 - ${pad(monthStats.peakHourItem.hour)}:59`
                    : '尚無資料'}
                </div>
              </div>

              <div style={{ backgroundColor: 'var(--bg)', border: '1px solid var(--border)', borderRadius: '8px', padding: '12px' }}>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>尖峰單小時訂單數</div>
                <div style={{ fontSize: '20px', fontWeight: 'bold', color: 'var(--text)', marginTop: '4px' }}>
                  {monthStats.peakHourItem.count}{' '}
                  <span style={{ fontSize: '12px', fontWeight: 'normal', color: 'var(--text-muted)' }}>
                    筆（佔 {monthStats.peakShareRate}%）
                  </span>
                </div>
              </div>

              <div style={{ backgroundColor: 'var(--bg)', border: '1px solid var(--border)', borderRadius: '8px', padding: '12px' }}>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>最熱門連續 3 小時</div>
                <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#7da6c3', marginTop: '4px' }}>
                  {monthStats.bestWindowLabel}{' '}
                  {monthStats.bestWindowCount > 0 && (
                    <span style={{ fontSize: '12px', fontWeight: 'normal', color: 'var(--text-muted)' }}>
                      ({monthStats.bestWindowCount} 筆)
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div style={{ width: '100%', height: '220px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthStats.hourlySeries} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} interval={1} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                  <Tooltip
                    formatter={(val, _name, item) => [
                      `${val} 筆${item?.payload?.isPeak ? '（Top 3 尖峰）' : ''}`,
                      '訂單數量',
                    ]}
                    labelFormatter={(_label, payload) => payload?.[0]?.payload?.rangeLabel || ''}
                    contentStyle={{
                      backgroundColor: 'var(--card-bg)',
                      border: '1px solid var(--border)',
                      borderRadius: '8px',
                      color: 'var(--text)',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                    {monthStats.hourlySeries.map((entry) => (
                      <Cell
                        key={`hour-${entry.hour}`}
                        fill={entry.isPeak ? '#dc3545' : '#7da6c3'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      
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
              <li>租期已過仍未取，管理單位應會同會勘開櫃將物品移出保管。</li>
              <li>移出保管之物品自移出日起逾 {settings?.maxStorageDays} 日未領回者，依法公告銷毀或拍賣。</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}