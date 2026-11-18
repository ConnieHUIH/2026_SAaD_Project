import React from 'react'

export default function DashboardTab({
  stations,
  lockers,
  orders,
  overdueItems,
  onNavigateTab,
}) {
  // 統計數值計算
  const totalLockers = lockers.length
  const inUseCount = lockers.filter((l) => l.status === 'in_use').length
  const paidCount = lockers.filter((l) => l.status === 'paid').length
  const maintenanceCount = lockers.filter((l) => l.status === 'maintenance').length
  const overdueCount = lockers.filter((l) => l.status === 'overdue').length
  const availableCount = lockers.filter((l) => l.status === 'available').length

  const occupancyRate = totalLockers > 0
    ? Math.round(((inUseCount + paidCount) / totalLockers) * 100)
    : 0

  // 營收統計
  const todayRevenue = orders
    .filter((o) => o.status !== 'cancelled' && o.status !== 'expired')
    .reduce((sum, o) => sum + (o.amount || 0) + (o.extraAmount || 0), 0)

  // 各站使用率計算
  const stationStats = stations.map((st) => {
    const stationLockers = lockers.filter((l) => l.stationId === st.id)
    const total = stationLockers.length
    const busy = stationLockers.filter((l) => l.status === 'in_use' || l.status === 'paid' || l.status === 'overdue').length
    const rate = total > 0 ? Math.round((busy / total) * 100) : 0
    return {
      ...st,
      total,
      busy,
      rate,
    }
  })

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* 異常警告橫幅 (若有逾期超過 24 小時的櫃位) */}
      {overdueCount > 0 && (
        <div
          style={{
            backgroundColor: 'rgba(220, 53, 69, 0.08)',
            border: '1px solid #dc3545',
            borderRadius: '12px',
            padding: '14px 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '16px',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span style={{ fontSize: '24px' }}>⚠️</span>
            <div>
              <strong style={{ color: '#dc3545', fontSize: '15px' }}>
                捷運規定注意：目前有 {overdueCount} 格置物櫃逾期超過 24 小時未取
              </strong>
              <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: 'var(--text-muted)' }}>
                依臺北捷運置物櫃規章，存放逾 24 小時未取件者，管理單位應會同站務員將物品移出保管並登記封條。
              </p>
            </div>
          </div>
          <button
            className="btn-danger-admin"
            style={{ padding: '8px 16px', fontSize: '13px' }}
            onClick={() => onNavigateTab('overdue')}
          >
            前往移出保管處理 ➔
          </button>
        </div>
      )}

      {/* 頂部 5 大關鍵 KPI 卡片 */}
      <div className="kpi-grid">
        {/* KPI 1 */}
        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-title">總置物櫃數量</span>
            <div className="kpi-icon-box" style={{ backgroundColor: 'rgba(125, 166, 195, 0.15)', color: '#7da6c3' }}>
              🗄️
            </div>
          </div>
          <div className="kpi-value-row">
            <span className="kpi-value">{totalLockers}</span>
            <span className="kpi-subtext">格在線</span>
          </div>
          <div className="kpi-footer">
            <span style={{ color: 'var(--text-muted)' }}>分佈於 4 大捷運站點</span>
          </div>
        </div>

        {/* KPI 2 */}
        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-title">即時使用率</span>
            <div className="kpi-icon-box" style={{ backgroundColor: 'rgba(40, 167, 69, 0.15)', color: '#28a745' }}>
              📈
            </div>
          </div>
          <div className="kpi-value-row">
            <span className="kpi-value">{occupancyRate}%</span>
            <span className="kpi-subtext">{inUseCount + paidCount} 格使用中</span>
          </div>
          <div className="kpi-footer">
            <span className="kpi-trend-up">▲ 較昨日同期 +8%</span>
          </div>
        </div>

        {/* KPI 3 */}
        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-title">今日累計預約</span>
            <div className="kpi-icon-box" style={{ backgroundColor: 'rgba(23, 162, 184, 0.15)', color: '#17a2b8' }}>
              📋
            </div>
          </div>
          <div className="kpi-value-row">
            <span className="kpi-value">{orders.length}</span>
            <span className="kpi-subtext">筆訂單</span>
          </div>
          <div className="kpi-footer">
            <span style={{ color: 'var(--text-muted)' }}>正常履約率 96.8%</span>
          </div>
        </div>

        {/* KPI 4 */}
        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-title">今日累計營收</span>
            <div className="kpi-icon-box" style={{ backgroundColor: 'rgba(255, 193, 7, 0.15)', color: '#b06000' }}>
              💰
            </div>
          </div>
          <div className="kpi-value-row">
            <span className="kpi-value">NT$ {todayRevenue.toLocaleString()}</span>
          </div>
          <div className="kpi-footer">
            <span className="kpi-trend-up">含逾時加收費用</span>
          </div>
        </div>

        {/* KPI 5 */}
        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-title">維修與異常</span>
            <div className="kpi-icon-box" style={{ backgroundColor: 'rgba(220, 53, 69, 0.15)', color: '#dc3545' }}>
              🔧
            </div>
          </div>
          <div className="kpi-value-row">
            <span className="kpi-value" style={{ color: maintenanceCount > 0 ? '#dc3545' : 'inherit' }}>
              {maintenanceCount}
            </span>
            <span className="kpi-subtext">格維修待修</span>
          </div>
          <div className="kpi-footer">
            <span style={{ color: 'var(--text-muted)' }}>逾期未取：{overdueCount} 格</span>
          </div>
        </div>
      </div>

      {/* 兩欄佈局：左側站點使用率，右側即時事件與捷運營運指南 */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '20px' }}>
        {/* 左側：捷運站點使用率分佈 */}
        <div className="admin-card">
          <div className="admin-card-header">
            <h2 className="admin-card-title">
              <span>🚉</span> 各站點即時容量與使用率
            </h2>
            <button
              className="btn-secondary-admin"
              style={{ fontSize: '12px', padding: '5px 10px' }}
              onClick={() => onNavigateTab('lockers')}
            >
              檢視所有櫃位 ➔
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {stationStats.map((st) => {
              const fillColor =
                st.rate > 80 ? '#dc3545' : st.rate > 50 ? '#7da6c3' : '#28a745'
              return (
                <div key={st.id} className="station-stat-item">
                  <div className="station-stat-meta">
                    <div>
                      <span className="station-stat-name">{st.name}</span>
                      <span style={{ fontSize: '12px', color: 'var(--text-muted)', marginLeft: '8px' }}>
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
              marginTop: '10px',
              padding: '14px',
              backgroundColor: 'var(--bg)',
              borderRadius: '8px',
              display: 'flex',
              justifyContent: 'space-around',
              textAlign: 'center',
            }}
          >
            <div>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>大格置物櫃 (20元/時)</div>
              <div style={{ fontSize: '18px', fontWeight: 'bold', color: 'var(--text)', marginTop: '4px' }}>
                {lockers.filter((l) => l.size === 'large' && (l.status === 'in_use' || l.status === 'paid')).length} / {lockers.filter((l) => l.size === 'large').length}
              </div>
            </div>
            <div style={{ borderRight: '1px solid var(--border)' }}></div>
            <div>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>小格置物櫃 (10元/時)</div>
              <div style={{ fontSize: '18px', fontWeight: 'bold', color: 'var(--text)', marginTop: '4px' }}>
                {lockers.filter((l) => l.size === 'small' && (l.status === 'in_use' || l.status === 'paid')).length} / {lockers.filter((l) => l.size === 'small').length}
              </div>
            </div>
            <div style={{ borderRight: '1px solid var(--border)' }}></div>
            <div>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>目前閒置可用</div>
              <div style={{ fontSize: '18px', fontWeight: 'bold', color: '#28a745', marginTop: '4px' }}>
                {availableCount} 格
              </div>
            </div>
          </div>
        </div>

        {/* 右側：即時活動紀錄與捷運營運規範指引 */}
        <div className="admin-card">
          <div className="admin-card-header">
            <h2 className="admin-card-title">
              <span>🔔</span> 站務即時動態與處置紀錄
            </h2>
            <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>自動每 30 秒輪巡</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div
              style={{
                display: 'flex',
                gap: '12px',
                padding: '10px 12px',
                backgroundColor: 'var(--bg)',
                borderRadius: '8px',
                borderLeft: '4px solid #dc3545',
              }}
            >
              <div style={{ fontSize: '16px' }}>🚨</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: '13px', fontWeight: '600' }}>
                  台北車站 1區 L005 逾期未取超過 26 小時
                </div>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
                  顧客：黃建智（0933-555-777），已符合官方強制移出保管資格。
                </div>
                <div style={{ fontSize: '11px', color: '#dc3545', marginTop: '4px' }}>
                  系統已寄發逾時催領通知簡訊
                </div>
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                gap: '12px',
                padding: '10px 12px',
                backgroundColor: 'var(--bg)',
                borderRadius: '8px',
                borderLeft: '4px solid #28a745',
              }}
            >
              <div style={{ fontSize: '16px' }}>📦</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: '13px', fontWeight: '600' }}>
                  柯先生 已完成台北車站 L007 現場開櫃放入物品
                </div>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
                  訂單編號 TR-20261117-0031，預約至 21:30。
                </div>
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                gap: '12px',
                padding: '10px 12px',
                backgroundColor: 'var(--bg)',
                borderRadius: '8px',
                borderLeft: '4px solid #7da6c3',
              }}
            >
              <div style={{ fontSize: '16px' }}>💳</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: '13px', fontWeight: '600' }}>
                  吳佩珍 線上完成付款（台北車站 2區 S022）
                </div>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
                  LINE Pay 支付 NT$ 40，密碼 662910 已核發。
                </div>
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                gap: '12px',
                padding: '10px 12px',
                backgroundColor: 'var(--bg)',
                borderRadius: '8px',
                borderLeft: '4px solid #ffc107',
              }}
            >
              <div style={{ fontSize: '16px' }}>🔧</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: '13px', fontWeight: '600' }}>
                  台北車站 L003 電子鎖感應報修
                </div>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
                  已設為維修中，工務人員排定 16:30 到場檢測。
                </div>
              </div>
            </div>
          </div>

          {/* 捷運規範小筆記 */}
          <div
            style={{
              padding: '12px',
              borderRadius: '8px',
              backgroundColor: 'rgba(125, 166, 195, 0.1)',
              border: '1px dashed #7da6c3',
              fontSize: '12px',
              lineHeight: '1.6',
            }}
          >
            <strong>📌 臺北捷運置物櫃營運備忘：</strong>
            <ul style={{ paddingLeft: '18px', margin: '4px 0 0 0' }}>
              <li>單次預約最長 24 小時；逾期未滿 1 小時以 1 小時計費。</li>
              <li>存放逾 24 小時未取，管理單位應會同會勘開櫃將物品移出保管。</li>
              <li>移出保管之物品自移出日起逾 30 日未領回者，依法公告銷毀或拍賣。</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}
