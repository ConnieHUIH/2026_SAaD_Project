import React, { useState } from 'react'

export default function LockersTab({
  stations,
  lockers,
  onToggleMaintenance,
  onEmergencyUnlock,
  onMoveToStorage,
  showToast,
}) {
  const [selectedStation, setSelectedStation] = useState('all')
  const [selectedSize, setSelectedSize] = useState('all')
  const [selectedStatus, setSelectedStatus] = useState('all')
  const [searchCode, setSearchCode] = useState('')

  // 模態視窗狀態
  const [detailLocker, setDetailLocker] = useState(null)
  const [unlockModalLocker, setUnlockModalLocker] = useState(null)
  const [unlockReason, setUnlockReason] = useState('站務人員巡檢協助開櫃')
  const [operatorName, setOperatorName] = useState('台北捷運站務員 #8812')

  // 篩選邏輯
  const filteredLockers = lockers.filter((l) => {
    if (selectedStation !== 'all' && l.stationId !== selectedStation) return false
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

  // 狀態翻譯與顏色映射
  const getStatusBadge = (status) => {
    switch (status) {
      case 'available':
        return <span className="admin-tag tag-available">● 空閒中</span>
      case 'in_use':
        return <span className="admin-tag tag-in_use">● 使用中</span>
      case 'paid':
        return <span className="admin-tag tag-paid">● 已預約待放</span>
      case 'overdue':
        return <span className="admin-tag tag-overdue">⚠️ 逾期未取</span>
      case 'maintenance':
        return <span className="admin-tag tag-maintenance">🔧 維修中</span>
      default:
        return <span className="admin-tag">{status}</span>
    }
  }

  // 執行開櫃
  const handleConfirmUnlock = () => {
    if (!unlockModalLocker) return
    onEmergencyUnlock(unlockModalLocker.id, unlockReason, operatorName)
    showToast(`已成功對置物櫃【${unlockModalLocker.code}】送出開櫃指令！已記錄操作日誌。`)
    setUnlockModalLocker(null)
    setDetailLocker(null)
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* 頂部操作工具列 */}
      <div className="admin-card" style={{ padding: '18px 20px' }}>
        <div className="admin-toolbar">
          <div className="admin-search-box">
            <span>🔍</span>
            <input
              type="text"
              placeholder="搜尋櫃號 (如 L001)、租用人姓名或訂單編號..."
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
              value={selectedStation}
              onChange={(e) => setSelectedStation(e.target.value)}
            >
              <option value="all">所有站點 (全系統)</option>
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
              <option value="all">所有尺寸</option>
              <option value="large">大格 (20元/時)</option>
              <option value="small">小格 (10元/時)</option>
            </select>

            <select
              className="admin-select"
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
            >
              <option value="all">所有狀態</option>
              <option value="available">空閒中</option>
              <option value="in_use">使用中</option>
              <option value="paid">已預約待放</option>
              <option value="overdue">逾期未取</option>
              <option value="maintenance">維修中</option>
            </select>
          </div>
        </div>

        {/* 圖例說明 */}
        <div className="legend-bar" style={{ marginTop: '14px', paddingTop: '12px', borderTop: '1px solid var(--border)' }}>
          <span style={{ fontWeight: 600 }}>狀態圖例：</span>
          <div className="legend-item">
            <span style={{ width: 10, height: 10, borderRadius: '50%', backgroundColor: '#28a745' }}></span>
            <span>空閒中 ({lockers.filter((l) => l.status === 'available').length})</span>
          </div>
          <div className="legend-item">
            <span style={{ width: 10, height: 10, borderRadius: '50%', backgroundColor: '#7da6c3' }}></span>
            <span>使用中 ({lockers.filter((l) => l.status === 'in_use').length})</span>
          </div>
          <div className="legend-item">
            <span style={{ width: 10, height: 10, borderRadius: '50%', backgroundColor: '#ffc107' }}></span>
            <span>已預約 ({lockers.filter((l) => l.status === 'paid').length})</span>
          </div>
          <div className="legend-item">
            <span style={{ width: 10, height: 10, borderRadius: '50%', backgroundColor: '#ea7c1c' }}></span>
            <span>逾期未取 ({lockers.filter((l) => l.status === 'overdue').length})</span>
          </div>
          <div className="legend-item">
            <span style={{ width: 10, height: 10, borderRadius: '50%', backgroundColor: '#6c757d' }}></span>
            <span>維修中 ({lockers.filter((l) => l.status === 'maintenance').length})</span>
          </div>
          <span style={{ marginLeft: 'auto', fontSize: '12px', color: 'var(--text-muted)' }}>
            點擊任一櫃位可查看詳情、切換維修或發送開櫃指令
          </span>
        </div>
      </div>

      {/* 櫃位矩陣展示區 */}
      <div className="admin-card">
        <div className="admin-card-header">
          <h2 className="admin-card-title">
            <span>🗄️</span> 櫃位網格即時看板
            <span style={{ fontSize: '13px', fontWeight: 'normal', color: 'var(--text-muted)', marginLeft: '8px' }}>
              （共 {filteredLockers.length} 格符合條件）
            </span>
          </h2>
        </div>

        {filteredLockers.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--text-muted)' }}>
            查無符合條件的置物櫃位
          </div>
        ) : (
          <div className="locker-matrix-grid">
            {filteredLockers.map((locker) => {
              const station = stations.find((s) => s.id === locker.stationId)
              return (
                <div
                  key={locker.id}
                  className={`locker-cell-card status-${locker.status}`}
                  onClick={() => setDetailLocker(locker)}
                >
                  <div className="locker-cell-top">
                    <span className="locker-cell-code">{locker.code}</span>
                    <span className={`locker-size-pill size-${locker.size}`}>
                      {locker.size === 'large' ? '大格' : '小格'}
                    </span>
                  </div>

                  <div className="locker-cell-status">
                    {getStatusBadge(locker.status)}
                  </div>

                  <div className="locker-cell-desc">
                    {locker.status === 'in_use' && (
                      <span>👤 {locker.currentUser || '租用中'}</span>
                    )}
                    {locker.status === 'paid' && (
                      <span>⏳ 待開櫃放入</span>
                    )}
                    {locker.status === 'available' && (
                      <span style={{ color: '#28a745' }}>可隨時租借</span>
                    )}
                    {locker.status === 'overdue' && (
                      <span style={{ color: '#ea7c1c', fontWeight: 600 }}>逾期 {locker.overdueHours || 24}H</span>
                    )}
                    {locker.status === 'maintenance' && (
                      <span style={{ color: '#6c757d' }}>暫停服務</span>
                    )}
                  </div>

                  <div style={{ fontSize: '10px', color: 'var(--text-muted)', marginTop: '2px' }}>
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
                <span>🗄️</span> 置物櫃詳情：{detailLocker.code}（{detailLocker.size === 'large' ? '大格' : '小格'}）
              </h3>
              <button className="modal-close-btn" onClick={() => setDetailLocker(null)}>
                ✕
              </button>
            </div>

            <div className="modal-body">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>所屬捷運站：</span>
                  <div style={{ fontWeight: 600 }}>
                    {stations.find((s) => s.id === detailLocker.stationId)?.name || '捷運站'}
                  </div>
                </div>
                <div>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>安裝區域：</span>
                  <div style={{ fontWeight: 600 }}>{detailLocker.zone}</div>
                </div>
                <div>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>規格尺寸：</span>
                  <div>{detailLocker.size === 'large' ? '大格 (88x60cm, NT$20/hr)' : '小格 (34x60cm, NT$10/hr)'}</div>
                </div>
                <div>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>目前狀態：</span>
                  <div>{getStatusBadge(detailLocker.status)}</div>
                </div>
              </div>

              {detailLocker.status === 'maintenance' && detailLocker.note && (
                <div style={{ padding: '10px', backgroundColor: 'var(--bg)', borderRadius: '8px', borderLeft: '3px solid #6c757d' }}>
                  <strong>維修備註：</strong> {detailLocker.note}
                </div>
              )}

              {/* 若有預約/使用中資訊 */}
              {(detailLocker.status === 'in_use' || detailLocker.status === 'paid' || detailLocker.status === 'overdue') && (
                <div style={{ padding: '12px', backgroundColor: 'var(--bg)', borderRadius: '8px', border: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ fontWeight: 700, color: '#7da6c3', borderBottom: '1px solid var(--border)', paddingBottom: '6px' }}>
                    當前租用資訊
                  </div>
                  <div><strong>訂單編號：</strong> {detailLocker.orderNo || '無'}</div>
                  <div><strong>租用會員：</strong> {detailLocker.currentUser || '現場顧客'} ({detailLocker.userPhone || '無電話'})</div>
                  <div><strong>預約開始：</strong> {detailLocker.startTime || '---'}</div>
                  <div><strong>預約到期：</strong> {detailLocker.endTime || '---'}</div>
                  {detailLocker.accessCode && (
                    <div>
                      <strong>開櫃密碼：</strong>{' '}
                      <span style={{ fontFamily: 'monospace', fontSize: '15px', color: '#007bff', fontWeight: 'bold' }}>
                        {detailLocker.accessCode}
                      </span>
                    </div>
                  )}
                  {detailLocker.status === 'overdue' && (
                    <div style={{ color: '#dc3545', fontWeight: 600, marginTop: '4px' }}>
                      ⚠️ 已逾期 {detailLocker.overdueHours || 24} 小時！依官方規章可移出保管。
                    </div>
                  )}
                </div>
              )}

              {/* 捷運站務處置按鈕區 */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '8px' }}>
                <span style={{ fontSize: '13px', fontWeight: 600 }}>站務遠端控制：</span>
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                  {/* 維修切換按鈕 */}
                  {detailLocker.status === 'maintenance' ? (
                    <button
                      className="btn-primary-admin"
                      onClick={() => {
                        onToggleMaintenance(detailLocker.id)
                        showToast(`置物櫃【${detailLocker.code}】已恢復正常啟用狀態！`)
                        setDetailLocker(null)
                      }}
                    >
                      ✅ 解除維修（恢復開放預約）
                    </button>
                  ) : (
                    <button
                      className="btn-secondary-admin"
                      onClick={() => {
                        onToggleMaintenance(detailLocker.id)
                        showToast(`置物櫃【${detailLocker.code}】已標記為維修中，禁止顧客預約。`)
                        setDetailLocker(null)
                      }}
                    >
                      🔧 設為維修中
                    </button>
                  )}

                  {/* 緊急遠端開櫃 */}
                  <button
                    className="btn-warning-admin"
                    onClick={() => setUnlockModalLocker(detailLocker)}
                  >
                    ⚡ 強制遠端開櫃（站務用）
                  </button>

                  {/* 移出保管按鈕 */}
                  {detailLocker.status === 'overdue' && (
                    <button
                      className="btn-danger-admin"
                      onClick={() => {
                        onMoveToStorage(detailLocker)
                        setDetailLocker(null)
                      }}
                    >
                      📦 執行移出保管處置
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
              <h3 className="modal-title" style={{ color: '#b06000' }}>
                <span>⚡</span> 站務人員強制開櫃核可
              </h3>
              <button className="modal-close-btn" onClick={() => setUnlockModalLocker(null)}>
                ✕
              </button>
            </div>

            <div className="modal-body">
              <div style={{ padding: '12px', backgroundColor: 'rgba(255, 193, 7, 0.1)', borderRadius: '8px', borderLeft: '4px solid #ffc107', fontSize: '13px' }}>
                <strong>注意：</strong> 強制開櫃會直接向硬體中控發送開鎖訊號，此動作會被完整記入捷運站務稽核日誌。
              </div>

              <div className="modal-field">
                <label>目標置物櫃號</label>
                <input type="text" value={`${unlockModalLocker.code} (${unlockModalLocker.size === 'large' ? '大格' : '小格'})`} disabled />
              </div>

              <div className="modal-field">
                <label>操作站務人員身分 / 員編</label>
                <input
                  type="text"
                  value={operatorName}
                  onChange={(e) => setOperatorName(e.target.value)}
                  placeholder="請輸入站務人員姓名或員編"
                />
              </div>

              <div className="modal-field">
                <label>強制開櫃原因</label>
                <select
                  value={unlockReason}
                  onChange={(e) => setUnlockReason(e.target.value)}
                >
                  <option value="站務人員巡檢協助開櫃">站務人員巡檢協助開櫃</option>
                  <option value="顧客手機沒電/遺失密碼求助">顧客手機沒電/遺失密碼求助</option>
                  <option value="存放逾24小時依法移出保管">存放逾24小時依法移出保管</option>
                  <option value="鎖體故障或感應異常維修">鎖體故障或感應異常維修</option>
                  <option value="警察/消防單位會同查驗">警察/消防單位會同查驗</option>
                </select>
              </div>
            </div>

            <div className="modal-footer">
              <button className="btn-secondary-admin" onClick={() => setUnlockModalLocker(null)}>
                取消
              </button>
              <button className="btn-warning-admin" onClick={handleConfirmUnlock}>
                確認發送開櫃指令
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
