import React, { useState } from 'react'

export default function OverdueTab({
  overdueItems,
  lockers,
  onProcessClaim,
  onExecuteMoveToStorage,
  showToast,
}) {
  const [activeSubTab, setActiveSubTab] = useState('storage') // 'storage' (保管清單) | 'alerts' (待處置逾期櫃)
  const [claimModalItem, setClaimModalItem] = useState(null)
  const [claimRemark, setClaimRemark] = useState('本人出示身分證件核驗無誤，現場結清款項並領回。')

  // 移出保管彈窗
  const [moveModalLocker, setMoveModalLocker] = useState(null)
  const [sealNo, setSealNo] = useState(`SEAL-${Math.floor(10000 + Math.random() * 90000)}`)
  const [itemDesc, setItemDesc] = useState('行李箱乙只及隨身物品')
  const [inspectorName, setInspectorName] = useState('台北捷運站務督導員 #8812')

  // 找出目前所有逾期櫃位
  const overdueLockers = lockers.filter((l) => l.status === 'overdue' || (l.overdueHours && l.overdueHours >= 24))

  // 執行領回
  const handleConfirmClaim = () => {
    if (!claimModalItem) return
    onProcessClaim(claimModalItem.storageId, claimRemark)
    showToast(`保管品【${claimModalItem.storageId}】已成功辦理領回並結案！`)
    setClaimModalItem(null)
  }

  // 執行移出保管登記
  const handleConfirmMove = () => {
    if (!moveModalLocker) return
    onExecuteMoveToStorage({
      locker: moveModalLocker,
      sealNo,
      itemDesc,
      inspectorName,
    })
    showToast(`已成功將置物櫃【${moveModalLocker.code}】物品移出保管，櫃位已重置為空閒可租借！`)
    setMoveModalLocker(null)
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* 捷運法規政策提示卡 */}
      <div
        style={{
          backgroundColor: 'rgba(234, 124, 28, 0.08)',
          border: '1px solid #ea7c1c',
          borderRadius: '12px',
          padding: '16px 20px',
          display: 'flex',
          alignItems: 'flex-start',
          gap: '14px',
        }}
      >
        <span style={{ fontSize: '26px' }}>📜</span>
        <div style={{ flex: 1, fontSize: '13px', lineHeight: '1.6' }}>
          <strong style={{ fontSize: '15px', color: '#ea7c1c' }}>臺北捷運置物櫃逾期法規處置規範：</strong>
          <p style={{ margin: '4px 0 0 0', color: 'var(--text)' }}>
            1. 官方規定：「置物櫃存放逾 24 小時，管理單位得會同站務員將物品移出保管，櫃位釋出供他人使用。」<br />
            2. 移出保管之物品自移出日起，捷運公司代為保管最多 <strong>30 天</strong>，每日加收保管費 <strong>NT$ 100</strong>。<br />
            3. 逾 30 天仍未領回者，捷運公司將依法公告並依民法及捷運相關法規處理（銷毀或移送拍賣）。
          </p>
        </div>
      </div>

      {/* 分頁按鈕與統計列 */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button
            className={activeSubTab === 'storage' ? 'btn-primary-admin' : 'btn-secondary-admin'}
            onClick={() => setActiveSubTab('storage')}
          >
            📦 捷運站務保管庫清單 ({overdueItems.filter((i) => i.status === 'stored').length} 件保管中)
          </button>
          <button
            className={activeSubTab === 'alerts' ? 'btn-primary-admin' : 'btn-secondary-admin'}
            onClick={() => setActiveSubTab('alerts')}
          >
            🚨 逾24小時待移出櫃位 ({overdueLockers.length} 格待處置)
          </button>
        </div>
      </div>

      {/* 子分頁 1：保管清單 */}
      {activeSubTab === 'storage' && (
        <div className="admin-card">
          <div className="admin-card-header">
            <h2 className="admin-card-title">
              <span>📦</span> 保管中物品清單（移出管制表）
            </h2>
          </div>

          <div className="admin-table-wrapper">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>保管案號</th>
                  <th>原預約訂單 / 櫃號</th>
                  <th>旅客姓名 / 電話</th>
                  <th>移出時間與保管天數 (上限30日)</th>
                  <th>封條號碼與物品描述</th>
                  <th>累計應繳費用</th>
                  <th>狀態</th>
                  <th style={{ textAlign: 'center' }}>操作</th>
                </tr>
              </thead>
              <tbody>
                {overdueItems.length === 0 ? (
                  <tr>
                    <td colSpan="8" style={{ textAlign: 'center', padding: '36px', color: 'var(--text-muted)' }}>
                      目前保管庫內無任何移出物品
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
                          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{item.phone}</div>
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
                          <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                            含逾時NT${item.originalExtraFee} + 保管費NT${item.totalStorageFee}
                          </div>
                        </td>
                        <td>
                          {item.status === 'stored' ? (
                            <span className="admin-tag tag-overdue">● 保管中</span>
                          ) : (
                            <span className="admin-tag tag-available">✓ 已結算領回</span>
                          )}
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          {item.status === 'stored' ? (
                            <button
                              className="btn-warning-admin"
                              style={{ fontSize: '12px', padding: '5px 10px' }}
                              onClick={() => setClaimModalItem(item)}
                            >
                              旅客前來領回 ➔
                            </button>
                          ) : (
                            <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>領回結案</span>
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
              <span>⚠️</span> 逾 24 小時未取櫃位清單（待站務人員執行開櫃移出）
            </h2>
          </div>

          {overdueLockers.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px', color: '#28a745' }}>
              🎉 目前全線捷運置物櫃均無逾期 24 小時之櫃位！
            </div>
          ) : (
            <div className="admin-table-wrapper">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>櫃號 / 尺寸</th>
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
                        <span className={`locker-size-pill size-${locker.size}`} style={{ marginLeft: '6px' }}>
                          {locker.size === 'large' ? '大格' : '小格'}
                        </span>
                      </td>
                      <td>
                        <div>{locker.stationName || '台北車站'}</div>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{locker.zone}</div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{locker.currentUser || '未知姓名'}</div>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{locker.userPhone || '無電話紀錄'}</div>
                      </td>
                      <td style={{ fontFamily: 'monospace' }}>{locker.orderNo || '無'}</td>
                      <td>
                        <span className="admin-tag tag-overdue">
                          ⚠️ 逾期已達 {locker.overdueHours || 24} 小時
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
                          📦 執行移出保管處置（釋出櫃位）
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

      {/* 旅客前來領回結算彈窗 */}
      {claimModalItem && (
        <div className="modal-overlay" onClick={() => setClaimModalItem(null)}>
          <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">
                <span>🎫</span> 辦理保管品領回與費用結清
              </h3>
              <button className="modal-close-btn" onClick={() => setClaimModalItem(null)}>
                ✕
              </button>
            </div>

            <div className="modal-body">
              <div style={{ padding: '12px', backgroundColor: 'var(--bg)', borderRadius: '8px', fontSize: '13px' }}>
                <div><strong>保管案號：</strong> {claimModalItem.storageId}</div>
                <div><strong>原櫃號：</strong> {claimModalItem.stationName} • {claimModalItem.lockerCode}</div>
                <div><strong>寄存人：</strong> {claimModalItem.userName} ({claimModalItem.phone})</div>
                <div><strong>封條代碼：</strong> {claimModalItem.sealNo}</div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '14px', backgroundColor: 'rgba(40, 167, 69, 0.1)', borderRadius: '8px', border: '1px solid #28a745' }}>
                <span style={{ fontWeight: 600 }}>現場應繳補收總額：</span>
                <span style={{ fontSize: '20px', fontWeight: 'bold', color: '#28a745' }}>
                  NT$ {(claimModalItem.totalStorageFee || 0) + (claimModalItem.originalExtraFee || 0)}
                </span>
              </div>

              <div className="modal-field">
                <label>領回核驗與備註紀錄</label>
                <textarea
                  rows="3"
                  value={claimRemark}
                  onChange={(e) => setClaimRemark(e.target.value)}
                />
              </div>
            </div>

            <div className="modal-footer">
              <button className="btn-secondary-admin" onClick={() => setClaimModalItem(null)}>
                取消
              </button>
              <button className="btn-primary-admin" onClick={handleConfirmClaim}>
                確認已收款並交付物品結案
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 移出保管登記彈窗 */}
      {moveModalLocker && (
        <div className="modal-overlay" onClick={() => setMoveModalLocker(null)}>
          <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title" style={{ color: '#dc3545' }}>
                <span>📦</span> 執行移出保管登記與櫃位釋出
              </h3>
              <button className="modal-close-btn" onClick={() => setMoveModalLocker(null)}>
                ✕
              </button>
            </div>

            <div className="modal-body">
              <div style={{ padding: '10px', backgroundColor: 'rgba(220, 53, 69, 0.08)', borderRadius: '8px', fontSize: '13px', color: '#dc3545' }}>
                執行此操作將把置物櫃【{moveModalLocker.code}】狀態重設為<strong>【空閒可租借】</strong>，並自動建立保管庫單號。
              </div>

              <div className="modal-field">
                <label>保管專用防偽封條號碼</label>
                <input
                  type="text"
                  value={sealNo}
                  onChange={(e) => setSealNo(e.target.value)}
                  placeholder="請輸入封條號碼"
                />
              </div>

              <div className="modal-field">
                <label>移出物品特徵外觀描述</label>
                <input
                  type="text"
                  value={itemDesc}
                  onChange={(e) => setItemDesc(e.target.value)}
                  placeholder="例如：米白色 24 吋行李箱、黑色背包"
                />
              </div>

              <div className="modal-field">
                <label>執行站務人員 / 員編</label>
                <input
                  type="text"
                  value={inspectorName}
                  onChange={(e) => setInspectorName(e.target.value)}
                />
              </div>
            </div>

            <div className="modal-footer">
              <button className="btn-secondary-admin" onClick={() => setMoveModalLocker(null)}>
                取消
              </button>
              <button className="btn-danger-admin" onClick={handleConfirmMove}>
                確認移出並釋出櫃位
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
