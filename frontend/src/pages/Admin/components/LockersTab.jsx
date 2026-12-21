import { useState } from 'react'

export default function LockersTab({
  stations,
  lockers,
  selectedStation,
  onStationChange,
  onToggleMaintenance,
  onEmergencyUnlock,
  onMoveToStorage,
  settings,
  showToast,
}) {
  // 價格從後台設定來（系統設定改了這裡跟著變）
  const largePrice = settings?.largePricePerHour
  const smallPrice = settings?.smallPricePerHour

  const [selectedSize, setSelectedSize] = useState('all')
  const [selectedStatus, setSelectedStatus] = useState('all')
  const [searchCode, setSearchCode] = useState('')

  // 模態視窗狀態
  // 詳細視窗只記櫃位 id，內容每次從最新的 lockers 找（以前存整包資料，後台自動更新時視窗不會跟著變）
  const [detailId, setDetailId] = useState(null)
  const detailLocker = lockers.find((l) => l.id === detailId) || null
  const setDetailLocker = (locker) => setDetailId(locker ? locker.id : null)
  const [unlockModalLocker, setUnlockModalLocker] = useState(null)
  const [unlockReason, setUnlockReason] = useState('站務人員例行巡檢開櫃')
  const [operatorName, setOperatorName] = useState('台北捷運站務員 #8812')

  // 分鐘 → 「X 小時 Y 分」或「Y 分鐘」
  const fmtDuration = (min) => {
    const m = Math.max(0, Math.floor(min || 0))
    return m < 60 ? `${m} 分鐘` : `${Math.floor(m / 60)} 小時 ${m % 60} 分`
  }

  // 篩選邏輯
  const filteredLockers = lockers.filter((l) => {
    if (selectedStation && selectedStation !== 'all' && l.stationId !== selectedStation) return false
    if (selectedSize !== 'all' && l.size !== selectedSize) return false
    if (selectedStatus !== 'all' && l.status !== selectedStatus) return false
    if (searchCode.trim()) {
      const q = searchCode.trim().toLowerCase()
      const matchCode = l.code.toLowerCase().includes(q)
      const matchUser = l.currentUser && l.currentUser.toLowerCase().includes(q)
      const matchOrder = l.orderNo && l.orderNo.toLowerCase().includes(q)
      if (!matchCode && !matchUser && !matchOrder) return false
    }
    return true
  })

  // 狀態翻譯與顏色映射 (純文字標籤，無貼圖)
  const getStatusBadge = (status) => {
    switch (status) {
      case 'available':
        return <span className="admin-tag tag-available">空閒中</span>
      case 'in_use':
        return <span className="admin-tag tag-in_use">使用中</span>
      case 'paid':
        return <span className="admin-tag tag-paid">已預約待放</span>
      case 'pending':
        return <span className="admin-tag tag-paid">保留待付款</span>
      case 'overdue':
        return <span className="admin-tag tag-overdue">逾期未取</span>
      case 'maintenance':
        return <span className="admin-tag tag-maintenance">維修中</span>
      default:
        return <span className="admin-tag">{status}</span>
    }
  }

  // 執行開櫃（後端記錄在操作紀錄；失敗時 AdminPage 會顯示錯誤訊息）
  const handleConfirmUnlock = async () => {
    if (!unlockModalLocker) return
    const result = await onEmergencyUnlock(unlockModalLocker.id, unlockReason, operatorName)
    if (result) {
      showToast(result.opened
        ? `置物櫃【${unlockModalLocker.code}】已開櫃：租用人 ${result.userName} 的畫面會跳出「櫃門開啟中」，按下關閉櫃門後才算關櫃。`
        : `置物櫃【${unlockModalLocker.code}】目前沒有租用人，已記錄在操作紀錄。`)
      setUnlockModalLocker(null)
      setDetailLocker(null)
    }
  }

  // 切換維修
  const handleMaintenance = async (locker) => {
    const turningOn = locker.status !== 'maintenance'
    if (turningOn && !window.confirm(
      `將【${locker.code}】設為維修中後，這格所有「尚未使用」的預約（含正在付款的）都會被取消，並通知使用者。確定嗎？`)) return
    const result = await onToggleMaintenance(locker.id)
    if (!result) return
    if (turningOn) {
      const cancelled = result.cancelledOrders || 0
      const inUse = result.inUseOrders || 0
      showToast(`置物櫃【${locker.code}】已設為維修中，暫停預約。` +
        (cancelled ? `已取消 ${cancelled} 筆預約並通知使用者。` : '') +
        (inUse ? `另有 ${inUse} 筆使用中（物品還在櫃內），請站務協助處理。` : ''))
    } else {
      showToast(`置物櫃【${locker.code}】已解除維修並開放預約！`)
    }
    setDetailLocker(null)
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* 頂部操作工具列 */}
      <div className="admin-card">
        <div className="admin-toolbar">
          <div className="admin-search-box">
            <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>搜尋</span>
            <input
              type="text"
              placeholder="搜尋櫃號 (如 L001)、租用人姓名或訂單號..."
              value={searchCode}
              onChange={(e) => setSearchCode(e.target.value)}
            />
            {searchCode && (
              <button
                onClick={() => setSearchCode('')}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
              >
                ✕
              </button>
            )}
          </div>

          <div className="admin-filter-group">
            <select
              className="admin-select"
              value={selectedStation || 'all'}
              onChange={(e) => onStationChange && onStationChange(e.target.value)}
            >
              <option value="all">所有捷運站點</option>
              {stations.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>

            <select
              className="admin-select"
              value={selectedSize}
              onChange={(e) => setSelectedSize(e.target.value)}
            >
              <option value="all">所有尺寸規格</option>
              <option value="large">大格 ({largePrice}元/時)</option>
              <option value="small">小格 ({smallPrice}元/時)</option>
            </select>

            <select
              className="admin-select"
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
            >
              <option value="all">所有櫃位狀態</option>
              <option value="available">空閒中</option>
              <option value="in_use">使用中</option>
              <option value="paid">已預約待放</option>
              <option value="pending">保留待付款</option>
              <option value="overdue">逾期未取</option>
              <option value="maintenance">維修中</option>
            </select>
          </div>
        </div>

        {/* 狀態簡易統計 */}
        <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', alignItems: 'center', fontSize: '13px', paddingTop: '8px', borderTop: '1px solid var(--border)' }}>
          <span style={{ color: 'var(--text-muted)' }}>快速篩選狀態：</span>
          <span style={{ color: '#28a745' }}>空閒中：{lockers.filter((l) => l.status === 'available').length}</span>
          <span style={{ color: '#7da6c3' }}>使用中：{lockers.filter((l) => l.status === 'in_use').length}</span>
          <span style={{ color: '#17a2b8' }}>已預約：{lockers.filter((l) => l.status === 'paid').length}</span>
          <span style={{ color: '#17a2b8' }}>保留待付款：{lockers.filter((l) => l.status === 'pending').length}</span>
          <span style={{ color: '#dc3545', fontWeight: 600 }}>逾期未取：{lockers.filter((l) => l.status === 'overdue').length}</span>
          <span style={{ color: '#6c757d' }}>維修待檢：{lockers.filter((l) => l.status === 'maintenance').length}</span>
        </div>
      </div>

      {/* 櫃位矩陣展示區 */}
      <div className="admin-card" style={{ flex: 1 }}>
        <div className="admin-card-header">
          <h2 className="admin-card-title">
            <span>置物櫃矩陣即時監控</span>
            <span style={{ fontSize: '13px', fontWeight: 'normal', color: 'var(--text-muted)' }}>
              （共 {filteredLockers.length} 格置物櫃）
            </span>
          </h2>
          <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
            點擊任一櫃位可檢視租用資訊、強制開櫃或設定維修
          </span>
        </div>

        {filteredLockers.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--text-muted)' }}>
            查無符合目前篩選條件的置物櫃
          </div>
        ) : (
          <div className="locker-matrix-grid">
            {filteredLockers.map((locker) => {
              const station = stations.find((s) => s.id === locker.stationId)
              return (
                <div
                  key={locker.id}
                  className="locker-cell-card"
                  onClick={() => setDetailLocker(locker)}
                >
                  <div className="locker-cell-top">
                    <span className="locker-cell-code">{locker.code}</span>
                    <span className="locker-size-pill">
                      {locker.size === 'large' ? '大格' : '小格'}
                    </span>
                  </div>

                  <div className="locker-cell-status">
                    {getStatusBadge(locker.status)}
                  </div>

                  <div className="locker-cell-desc">
                    {locker.status === 'in_use' && (
                      <span>租客：{locker.currentUser || '使用中'}</span>
                    )}
                    {locker.status === 'paid' && (
                      <span>待存入：{locker.currentUser || '已付款'}</span>
                    )}
                    {locker.status === 'pending' && (
                      <span>保留中：{locker.currentUser || '待付款'}</span>
                    )}
                    {locker.status === 'available' && (
                      <span style={{ color: '#28a745' }}>隨時可借</span>
                    )}
                    {locker.status === 'overdue' && (
                      <span style={{ color: '#dc3545', fontWeight: 600 }}>逾期 {locker.overdueHours}H</span>
                    )}
                    {locker.status === 'maintenance' && (
                      <span style={{ color: '#6c757d' }}>停機檢修</span>
                    )}
                  </div>

                  <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                    {station ? station.name : ''} {locker.zone}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* 櫃位詳細資訊與操作彈窗 */}
      {detailLocker && (
        <div className="modal-overlay" onClick={() => setDetailLocker(null)}>
          <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">
                置物櫃詳細資訊：{detailLocker.code}（{detailLocker.size === 'large' ? '大格' : '小格'}）
              </h3>
              <button className="modal-close-btn" onClick={() => setDetailLocker(null)}>
                ✕
              </button>
            </div>

            <div className="modal-body">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>所屬捷運站點：</span>
                  <div style={{ fontWeight: 600 }}>
                    {stations.find((s) => s.id === detailLocker.stationId)?.name || '捷運站'}
                  </div>
                </div>
                <div>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>配置區域：</span>
                  <div style={{ fontWeight: 600 }}>{detailLocker.zone}</div>
                </div>
                <div>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>規格尺寸：</span>
                  <div>{detailLocker.size === 'large' ? `大格 (88x60cm, NT$${largePrice}/hr)` : `小格 (34x60cm, NT$${smallPrice}/hr)`}</div>
                </div>
                <div>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>當前狀態：</span>
                  <div>{getStatusBadge(detailLocker.status)}</div>
                </div>
              </div>

              {detailLocker.status === 'maintenance' && detailLocker.note && (
                <div style={{ padding: '10px 12px', backgroundColor: 'var(--bg)', borderRadius: '8px', borderLeft: '3px solid #6c757d' }}>
                  <strong>維修備註：</strong> {detailLocker.note}
                </div>
              )}

              {/* 租用中與逾期資訊 */}
              {detailLocker.orderNo && (
                <div style={{ padding: '12px', backgroundColor: 'var(--bg)', borderRadius: '8px', border: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ fontWeight: 700, color: '#7da6c3', borderBottom: '1px solid var(--border)', paddingBottom: '6px' }}>
                    當前租用紀錄
                  </div>
                  <div><strong>關聯訂單編號：</strong> {detailLocker.orderNo || '無'}</div>
                  <div><strong>租用人姓名：</strong> {detailLocker.currentUser || '現場顧客'} ({detailLocker.userPhone || '無電話紀錄'})</div>
                  <div><strong>預約開始時間：</strong> {detailLocker.startTime || '---'}</div>
                  <div><strong>預約到期時間：</strong> {detailLocker.endTime || '---'}</div>
                  {detailLocker.accessCode && (
                    <div>
                      <strong>開櫃取物密碼：</strong>{' '}
                      <span style={{ fontFamily: 'monospace', fontSize: '15px', color: '#007bff', fontWeight: 'bold' }}>
                        {detailLocker.accessCode}
                      </span>
                    </div>
                  )}
                  {detailLocker.status === 'overdue' && (
                    <div style={{ color: '#dc3545', fontWeight: 600, marginTop: '4px' }}>
                      已超過預約結束時間 {fmtDuration(detailLocker.overdueMinutes)}（已寄放 {fmtDuration(detailLocker.storedMinutes)}）。
                      租期已過，可以移出保管。
                    </div>
                  )}
                </div>
              )}

              {/* 站務控制操作 */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '4px' }}>
                <span style={{ fontSize: '13px', fontWeight: 600 }}>站務處置與控制操作：</span>
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                  {detailLocker.status === 'maintenance' ? (
                    <button
                      className="btn-primary-admin"
                      onClick={() => handleMaintenance(detailLocker)}
                    >
                      解除維修（恢復開放）
                    </button>
                  ) : (
                    <button
                      className="btn-secondary-admin"
                      onClick={() => handleMaintenance(detailLocker)}
                    >
                      設為設備維修中
                    </button>
                  )}

                  <button
                    className="btn-warning-admin"
                    onClick={() => {
                      setUnlockReason(detailLocker.status === 'overdue' ? '逾期未取物' : '站務人員例行巡檢開櫃')
                      setUnlockModalLocker(detailLocker)
                    }}
                  >
                    站務強制遠端開櫃
                  </button>

                  {detailLocker.canMoveToStorage && (
                    <button
                      className="btn-danger-admin"
                      onClick={() => {
                        onMoveToStorage(detailLocker)
                        setDetailLocker(null)
                      }}
                    >
                      移出保管登記處置
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <button className="btn-secondary-admin" onClick={() => setDetailLocker(null)}>
                關閉
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 強制遠端開櫃確認彈窗 */}
      {unlockModalLocker && (
        <div className="modal-overlay" onClick={() => setUnlockModalLocker(null)}>
          <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title" style={{ color: '#ea7c1c' }}>
                站務人員強制開櫃核可登記
              </h3>
              <button className="modal-close-btn" onClick={() => setUnlockModalLocker(null)}>
                ✕
              </button>
            </div>

            <div className="modal-body">
              <div style={{ padding: '10px 12px', backgroundColor: 'rgba(234, 124, 28, 0.1)', borderRadius: '8px', borderLeft: '4px solid #ea7c1c', fontSize: '13px' }}>
                <strong>稽核說明：</strong> 強制開櫃將向鎖具發出解鎖訊號，此作業將自動記載於系統站務稽核日誌。
              </div>

              <div className="modal-field">
                <label>目標置物櫃號</label>
                <input type="text" value={`${unlockModalLocker.code} (${unlockModalLocker.size === 'large' ? '大格' : '小格'})`} disabled />
              </div>

              <div className="modal-field">
                <label>執行站務人員 / 員編代號</label>
                <input
                  type="text"
                  value={operatorName}
                  onChange={(e) => setOperatorName(e.target.value)}
                  placeholder="請輸入站務員姓名或員工編號"
                />
              </div>

              <div className="modal-field">
                <label>強制開櫃處置事由</label>
                <select
                  value={unlockReason}
                  onChange={(e) => setUnlockReason(e.target.value)}
                >
                  <option value="逾期未取物">逾期未取物</option>
                  <option value="站務人員例行巡檢開櫃">站務人員例行巡檢開櫃</option>
                  <option value="旅客遺失密碼/手機沒電現場求助">旅客遺失密碼/手機沒電現場求助</option>
                  <option value="鎖體機構感應異常或故障檢修">鎖體機構感應異常或故障檢修</option>
                  <option value="警消或公務單位依法會同檢查">警消或公務單位依法會同檢查</option>
                </select>
              </div>
            </div>

            <div className="modal-footer">
              <button className="btn-secondary-admin" onClick={() => setUnlockModalLocker(null)}>
                取消返回
              </button>
              <button className="btn-warning-admin" onClick={handleConfirmUnlock}>
                確認發送開櫃訊號
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
