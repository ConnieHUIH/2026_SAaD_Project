import { useState } from 'react'

// 分鐘 → 「X 小時 Y 分」或「Y 分鐘」
const fmtDuration = (min) => {
  const m = Math.max(0, Math.floor(min || 0))
  return m < 60 ? `${m} 分鐘` : `${Math.floor(m / 60)} 小時 ${m % 60} 分`
}

export default function OverdueTab({
  overdueItems,
  lockers,
  stations,
  selectedStation,
  onProcessClaim,
  onExecuteMoveToStorage,
  settings,
  showToast,
}) {
  // 規則數字從後台設定來（系統設定改了這裡跟著變）
  const maxDays = settings?.maxStorageDays ?? 30
  const feePerDay = settings?.storageFeePerDay ?? 100

  const [activeSubTab, setActiveSubTab] = useState('storage') // 'storage' (保管清單) | 'alerts' (待處置逾期櫃)
  const [claimModalItem, setClaimModalItem] = useState(null)
  const [claimRemark, setClaimRemark] = useState('本人出示身分證件核驗無誤，現場結清款項並領回。')

  // 移出保管彈窗
  const [moveModalLocker, setMoveModalLocker] = useState(null)
  const [sealNo, setSealNo] = useState(() => `SEAL-${Math.floor(10000 + Math.random() * 90000)}`)
  const [itemDesc, setItemDesc] = useState('行李箱乙只及隨身物品')
  const [inspectorName, setInspectorName] = useState('台北捷運站務督導員 #8812')

  // 可以移出保管的櫃位：已過預約結束時間、東西還在櫃子裡（後端判斷，見 canMoveToStorage）
  const overdueLockers = lockers.filter((l) => {
    if (selectedStation && selectedStation !== 'all' && l.stationId !== selectedStation) return false
    return l.canMoveToStorage
  })

  // 執行領回（後端結算費用並結案）
  const handleConfirmClaim = async () => {
    if (!claimModalItem) return
    const result = await onProcessClaim(claimModalItem.storageId, claimRemark)
    if (result) {
      showToast(`保管品【${claimModalItem.storageId}】已辦理領回並結案，結算 NT$ ${result.totalFee}。`)
      setClaimModalItem(null)
    }
  }

  // 執行移出保管登記
  const handleConfirmMove = async () => {
    if (!moveModalLocker) return
    const result = await onExecuteMoveToStorage({
      locker: moveModalLocker,
      sealNo,
      itemDesc,
      inspectorName,
    })
    if (result) {
      showToast(`已將置物櫃【${moveModalLocker.code}】物品移出保管（案號 ${result.storageId}），櫃位已釋出！`)
      setMoveModalLocker(null)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* 捷運法規政策規範卡 */}
      <div
        style={{
          backgroundColor: 'rgba(234, 124, 28, 0.08)',
          border: '1px solid #ea7c1c',
          borderRadius: '10px',
          padding: '14px 18px',
          display: 'flex',
          flexDirection: 'column',
          gap: '6px',
        }}
      >
        <strong style={{ fontSize: '15px', color: '#ea7c1c' }}>
          臺北捷運置物櫃逾期與代保管法規處置規範：
        </strong>
        <p style={{ margin: 0, fontSize: '13px', color: 'var(--text)', lineHeight: '1.6' }}>
          1. 依臺北捷運置物櫃使用規章：租期（含 1 分鐘取件緩衝）已過仍未取物者，管理單位得會同站務員將物品移出保管，櫃位立即釋出供他人預約。<br />
          2. 移出保管之物品自移出日起由捷運公司代為保管最多 <strong>{maxDays} 天</strong>，每日加收保管費 <strong>NT$ {feePerDay}</strong>（不滿一天以一天計）。<br />
          3. 移出保管逾 {maxDays} 天仍未領回者，捷運公司將依法公告並依民法及大眾捷運法移送銷毀或拍賣處分。
        </p>
      </div>

      {/* 分頁按鈕與統計列 */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button
            className={activeSubTab === 'storage' ? 'btn-primary-admin' : 'btn-secondary-admin'}
            onClick={() => setActiveSubTab('storage')}
          >
            捷運站務保管庫清單 ({overdueItems.filter((i) => i.status === 'stored').length} 件保管中)
          </button>
          <button
            className={activeSubTab === 'alerts' ? 'btn-primary-admin' : 'btn-secondary-admin'}
            onClick={() => setActiveSubTab('alerts')}
          >
            逾期待移出櫃位 ({overdueLockers.length} 格待處置)
          </button>
        </div>
      </div>

      {/* 子分頁 1：保管清單 */}
      {activeSubTab === 'storage' && (
        <div className="admin-card">
          <div className="admin-card-header">
            <h2 className="admin-card-title">
              <span>保管中物品清單（移出管制表）</span>
            </h2>
            <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
              旅客領回時請查驗身分證件並收取累積保管費
            </span>
          </div>

          <div className="admin-table-wrapper">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>保管案號</th>
                  <th>原預約訂單 / 櫃號</th>
                  <th>旅客姓名 / 聯絡電話</th>
                  <th>移出時間與保管天數 (上限30日)</th>
                  <th>封條號碼與物品描述</th>
                  <th>累計應繳費用</th>
                  <th>狀態</th>
                  <th style={{ textAlign: 'center' }}>操作處置</th>
                </tr>
              </thead>
              <tbody>
                {overdueItems.length === 0 ? (
                  <tr>
                    <td colSpan="8" style={{ textAlign: 'center', padding: '36px', color: 'var(--text-muted)' }}>
                      目前保管庫內無任何移出保管物品
                    </td>
                  </tr>
                ) : (
                  overdueItems.map((item) => {
                    const daysRemaining = Math.max(0, item.maxDays - item.daysStored)
                    const percent = Math.min(100, Math.round((item.daysStored / item.maxDays) * 100))
                    const totalPayable = (item.totalStorageFee || 0) + (item.originalExtraFee || 0)

                    return (
                      <tr key={item.storageId}>
                        <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>{item.storageId}</td>
                        <td>
                          <div style={{ fontSize: '12px' }}>{item.orderNo}</div>
                          <div style={{ fontWeight: 600, color: '#7da6c3' }}>
                            {item.stationName} {item.zone} • {item.lockerCode}
                          </div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600 }}>{item.userName}</div>
                          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{item.phone}</div>
                        </td>
                        <td style={{ minWidth: '180px' }}>
                          <div style={{ fontSize: '12px' }}>移出日：{item.movedAt}</div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '4px' }}>
                            <div className="progress-track" style={{ flex: 1 }}>
                              <div
                                className="progress-fill"
                                style={{
                                  width: `${percent}%`,
                                  backgroundColor: percent > 80 ? '#dc3545' : '#ea7c1c',
                                }}
                              ></div>
                            </div>
                            <span style={{ fontSize: '11px', fontWeight: 600, whiteSpace: 'nowrap' }}>
                              已保管 {item.daysStored} 天 (餘 {daysRemaining} 天)
                            </span>
                          </div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600, fontSize: '12px' }}>封條：{item.sealNo}</div>
                          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{item.itemDescription}</div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 700, color: '#dc3545' }}>NT$ {totalPayable}</div>
                          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                            含逾時NT${item.originalExtraFee} + 保管NT${item.totalStorageFee}
                          </div>
                        </td>
                        <td>
                          {item.status === 'stored' ? (
                            <span className="admin-tag tag-overdue">保管中</span>
                          ) : (
                            <span className="admin-tag tag-available">已領回結案</span>
                          )}
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          {item.status === 'stored' ? (
                            <button
                              className="btn-warning-admin"
                              style={{ fontSize: '12px', padding: '5px 10px' }}
                              onClick={() => setClaimModalItem(item)}
                            >
                              辦理領回作業
                            </button>
                          ) : (
                            <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>已完成領回</span>
                          )}
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 子分頁 2：待移出處置之櫃位 */}
      {activeSubTab === 'alerts' && (
        <div className="admin-card">
          <div className="admin-card-header">
            <h2 className="admin-card-title" style={{ color: '#dc3545' }}>
              <span>逾期未取櫃位清單（待站務人員執行開櫃移出）</span>
            </h2>
          </div>

          {overdueLockers.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px', color: '#28a745' }}>
              目前全線置物櫃均無逾期未取之櫃位，營運正常。
            </div>
          ) : (
            <div className="admin-table-wrapper">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>櫃號 / 規格</th>
                    <th>所在捷運站點</th>
                    <th>租用人 / 電話</th>
                    <th>關聯訂單編號</th>
                    <th>逾期時間長度</th>
                    <th>站務處置作業</th>
                  </tr>
                </thead>
                <tbody>
                  {overdueLockers.map((locker) => (
                    <tr key={locker.id}>
                      <td>
                        <span style={{ fontWeight: 700, fontSize: '15px' }}>{locker.code}</span>
                        <span className="locker-size-pill" style={{ marginLeft: '6px' }}>
                          {locker.size === 'large' ? '大格' : '小格'}
                        </span>
                      </td>
                      <td>
                        <div>{stations.find((s) => s.id === locker.stationId)?.name || '台北車站'}</div>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{locker.zone}</div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{locker.currentUser || '未知姓名'}</div>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{locker.userPhone || '無電話紀錄'}</div>
                      </td>
                      <td style={{ fontFamily: 'monospace' }}>{locker.orderNo || '無'}</td>
                      <td>
                        <span className="admin-tag tag-overdue">
                          已寄放 {fmtDuration(locker.storedMinutes)}（逾期 {fmtDuration(locker.overdueMinutes)}）
                        </span>
                      </td>
                      <td>
                        <button
                          className="btn-danger-admin"
                          onClick={() => {
                            setSealNo(`SEAL-${Math.floor(10000 + Math.random() * 90000)}`)
                            setMoveModalLocker(locker)
                          }}
                        >
                          執行移出保管處置（釋出櫃位）
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* 移出保管登記彈窗 */}
      {moveModalLocker && (
        <div className="modal-overlay" onClick={() => setMoveModalLocker(null)}>
          <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title" style={{ color: '#dc3545' }}>
                站務人員移出保管處置登記（法規程序）
              </h3>
              <button className="modal-close-btn" onClick={() => setMoveModalLocker(null)}>
                ✕
              </button>
            </div>

            <div className="modal-body">
              <div style={{ padding: '10px 12px', backgroundColor: 'rgba(220, 53, 69, 0.08)', borderRadius: '8px', borderLeft: '4px solid #dc3545', fontSize: '13px' }}>
                依北捷規定，逾期未取櫃位開櫃移出時，應黏貼封條並詳細登載物品特徵及會同人姓名。
              </div>

              <div className="modal-field">
                <label>目標移出置物櫃</label>
                <input
                  type="text"
                  value={`${moveModalLocker.code} (${moveModalLocker.size === 'large' ? '大格' : '小格'}) - 租客：${moveModalLocker.currentUser || '現場顧客'}`}
                  disabled
                />
              </div>

              <div className="modal-field">
                <label>捷運官方封條編號 (自動編碼 / 手動核對)</label>
                <input
                  type="text"
                  value={sealNo}
                  onChange={(e) => setSealNo(e.target.value)}
                  placeholder="如 SEAL-88231"
                  required
                />
              </div>

              <div className="modal-field">
                <label>物品外觀特徵與描述 (行李箱顏色、包款外型等)</label>
                <textarea
                  rows={3}
                  value={itemDesc}
                  onChange={(e) => setItemDesc(e.target.value)}
                  placeholder="例：黑色 28 吋硬殼行李箱乙只，附藍色行李吊牌"
                  required
                />
              </div>

              <div className="modal-field">
                <label>會勘站務督導人員姓名 / 員工編號</label>
                <input
                  type="text"
                  value={inspectorName}
                  onChange={(e) => setInspectorName(e.target.value)}
                  placeholder="請輸入站務督導員姓名與員工代號"
                  required
                />
              </div>
            </div>

            <div className="modal-footer">
              <button className="btn-secondary-admin" onClick={() => setMoveModalLocker(null)}>
                取消返回
              </button>
              <button className="btn-danger-admin" onClick={handleConfirmMove}>
                確認封條移出並釋出置物櫃
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 辦理領回結案彈窗 */}
      {claimModalItem && (
        <div className="modal-overlay" onClick={() => setClaimModalItem(null)}>
          <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">
                保管物品領回審核與結算（案號：{claimModalItem.storageId}）
              </h3>
              <button className="modal-close-btn" onClick={() => setClaimModalItem(null)}>
                ✕
              </button>
            </div>

            <div className="modal-body">
              <div style={{ padding: '12px', backgroundColor: 'var(--bg)', borderRadius: '8px', border: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <div><strong>封條號碼：</strong> {claimModalItem.sealNo}</div>
                <div><strong>物品特徵：</strong> {claimModalItem.itemDescription}</div>
                <div><strong>登記旅客：</strong> {claimModalItem.userName} ({claimModalItem.phone})</div>
                <div><strong>已保管天數：</strong> {claimModalItem.daysStored} 天</div>
                <div style={{ color: '#dc3545', fontWeight: 'bold', fontSize: '15px', marginTop: '4px' }}>
                  應收結算總費用：NT$ {(claimModalItem.totalStorageFee || 0) + (claimModalItem.originalExtraFee || 0)}
                </div>
                <small style={{ color: 'var(--text-muted)' }}>
                  含逾時費用 NT${claimModalItem.originalExtraFee} + 代保管費用 NT${claimModalItem.totalStorageFee}
                </small>
              </div>

              <div className="modal-field">
                <label>領回核驗備註 (身分證明查驗與繳款收據登記)</label>
                <textarea
                  rows={3}
                  value={claimRemark}
                  onChange={(e) => setClaimRemark(e.target.value)}
                  placeholder="核驗身分證件無誤，現金/電子票證現場結清發還"
                />
              </div>
            </div>

            <div className="modal-footer">
              <button className="btn-secondary-admin" onClick={() => setClaimModalItem(null)}>
                取消返回
              </button>
              <button className="btn-primary-admin" onClick={handleConfirmClaim}>
                確認結清款項並結案發還
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
