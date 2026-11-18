import React, { useState } from 'react'

export default function OrdersTab({
  stations,
  orders,
  onCancelOrder,
  onMoveToStorageFromOrder,
  showToast,
}) {
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedStation, setSelectedStation] = useState('all')
  const [selectedStatus, setSelectedStatus] = useState('all')
  const [selectedOrder, setSelectedOrder] = useState(null)

  // 訂單狀態過濾
  const filteredOrders = orders.filter((o) => {
    if (selectedStation !== 'all' && o.stationId !== selectedStation) return false
    if (selectedStatus !== 'all' && o.status !== selectedStatus) return false
    if (searchTerm.trim()) {
      const q = searchTerm.trim().toLowerCase()
      const matchOrderNo = o.orderNo.toLowerCase().includes(q)
      const matchUser = o.userName && o.userName.toLowerCase().includes(q)
      const matchPhone = o.phone && o.phone.toLowerCase().includes(q)
      const matchLocker = o.lockerCode && o.lockerCode.toLowerCase().includes(q)
      if (!matchOrderNo && !matchUser && !matchPhone && !matchLocker) return false
    }
    return true
  })

  // 狀態標籤
  const getStatusBadge = (status) => {
    switch (status) {
      case 'in_use':
        return <span className="admin-tag tag-in_use">● 使用中</span>
      case 'paid':
        return <span className="admin-tag tag-paid">● 已付款待放</span>
      case 'completed':
        return <span className="admin-tag tag-completed">✓ 已完成取件</span>
      case 'moved':
        return <span className="admin-tag tag-moved">📦 已移出保管</span>
      case 'pending_payment':
        return <span className="admin-tag tag-paid">⏳ 待付款保留</span>
      case 'cancelled':
        return <span className="admin-tag tag-maintenance">✕ 已取消</span>
      default:
        return <span className="admin-tag">{status}</span>
    }
  }

  // 付款方式名稱
  const getPaymentMethodName = (pm) => {
    switch (pm) {
      case 'creditCard':
        return '信用卡'
      case 'linePay':
        return 'LINE Pay'
      case 'easyWallet':
        return '悠遊付'
      case 'taiwanPay':
        return '台灣Pay'
      default:
        return pm || '線上支付'
    }
  }

  const handleCancel = (order) => {
    if (window.confirm(`確定要取消訂單【${order.orderNo}】並進行退款註記嗎？`)) {
      onCancelOrder(order.orderNo)
      showToast(`訂單【${order.orderNo}】已成功取消並釋出櫃位！`)
      setSelectedOrder(null)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* 搜尋與篩選列 */}
      <div className="admin-card" style={{ padding: '18px 20px' }}>
        <div className="admin-toolbar">
          <div className="admin-search-box">
            <span>🔍</span>
            <input
              type="text"
              placeholder="搜尋訂單編號、顧客姓名、電話或櫃號..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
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
              <option value="all">所有站點</option>
              {stations.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>

            <select
              className="admin-select"
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
            >
              <option value="all">所有訂單狀態</option>
              <option value="in_use">使用中 (進行中)</option>
              <option value="paid">已付款待放</option>
              <option value="completed">已完成取件</option>
              <option value="moved">已移出保管</option>
              <option value="pending_payment">待付款</option>
              <option value="cancelled">已取消</option>
            </select>
          </div>
        </div>
      </div>

      {/* 訂單表格卡片 */}
      <div className="admin-card">
        <div className="admin-card-header">
          <h2 className="admin-card-title">
            <span>📝</span> 預約訂單列表
            <span style={{ fontSize: '13px', fontWeight: 'normal', color: 'var(--text-muted)', marginLeft: '8px' }}>
              （共 {filteredOrders.length} 筆訂單）
            </span>
          </h2>
        </div>

        <div className="admin-table-wrapper">
          <table className="admin-table">
            <thead>
              <tr>
                <th>訂單編號</th>
                <th>顧客資料</th>
                <th>站點與櫃位</th>
                <th>尺寸</th>
                <th>預約時段</th>
                <th>金額</th>
                <th>支付方式</th>
                <th>狀態</th>
                <th style={{ textAlign: 'center' }}>操作</th>
              </tr>
            </thead>
            <tbody>
              {filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan="9" style={{ textAlign: 'center', padding: '36px', color: 'var(--text-muted)' }}>
                    查無符合條件的預約訂單
                  </td>
                </tr>
              ) : (
                filteredOrders.map((order) => (
                  <tr key={order.orderNo}>
                    <td style={{ fontFamily: 'monospace', fontWeight: 600 }}>{order.orderNo}</td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{order.userName}</div>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{order.phone}</div>
                    </td>
                    <td>
                      <div>{order.stationName}</div>
                      <div style={{ fontSize: '12px', color: '#7da6c3', fontWeight: 600 }}>
                        {order.zone} • {order.lockerCode}
                      </div>
                    </td>
                    <td>
                      <span className={`locker-size-pill size-${order.size}`}>
                        {order.size === 'large' ? '大格' : '小格'}
                      </span>
                    </td>
                    <td>
                      <div style={{ fontSize: '12px' }}>{order.startTime}</div>
                      <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>至 {order.endTime}</div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>NT$ {order.amount + (order.extraAmount || 0)}</div>
                      {order.extraAmount > 0 && (
                        <div style={{ fontSize: '10px', color: '#dc3545' }}>
                          含逾時 NT${order.extraAmount}
                        </div>
                      )}
                    </td>
                    <td>
                      <span style={{ fontSize: '12px' }}>{getPaymentMethodName(order.paymentMethod)}</span>
                    </td>
                    <td>{getStatusBadge(order.status)}</td>
                    <td style={{ textAlign: 'center' }}>
                      <button
                        className="btn-secondary-admin"
                        style={{ fontSize: '12px', padding: '4px 8px' }}
                        onClick={() => setSelectedOrder(order)}
                      >
                        檢視明細
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 訂單明細彈窗 */}
      {selectedOrder && (
        <div className="modal-overlay" onClick={() => setSelectedOrder(null)}>
          <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">
                <span>📋</span> 訂單詳細資訊：{selectedOrder.orderNo}
              </h3>
              <button className="modal-close-btn" onClick={() => setSelectedOrder(null)}>
                ✕
              </button>
            </div>

            <div className="modal-body">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                <div>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>顧客姓名：</span>
                  <div style={{ fontWeight: 600 }}>{selectedOrder.userName}</div>
                </div>
                <div>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>聯絡手機：</span>
                  <div>{selectedOrder.phone}</div>
                </div>
                <div>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>預約站點：</span>
                  <div>{selectedOrder.stationName} ({selectedOrder.zone})</div>
                </div>
                <div>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>置物櫃號：</span>
                  <div style={{ fontWeight: 700, color: '#7da6c3' }}>
                    {selectedOrder.lockerCode} ({selectedOrder.size === 'large' ? '大格' : '小格'})
                  </div>
                </div>
                <div>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>預約開始：</span>
                  <div>{selectedOrder.startTime}</div>
                </div>
                <div>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>預約結束：</span>
                  <div>{selectedOrder.endTime}</div>
                </div>
                <div>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>基礎租金：</span>
                  <div>NT$ {selectedOrder.amount}</div>
                </div>
                <div>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>逾時補差額：</span>
                  <div style={{ color: selectedOrder.extraAmount > 0 ? '#dc3545' : 'inherit', fontWeight: 600 }}>
                    NT$ {selectedOrder.extraAmount || 0}
                  </div>
                </div>
              </div>

              {selectedOrder.accessCode && (
                <div style={{ padding: '14px', backgroundColor: 'var(--bg)', borderRadius: '10px', textAlign: 'center', border: '1px dashed #7da6c3' }}>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>顧客專屬一次性開櫃密碼</div>
                  <div style={{ fontSize: '24px', fontWeight: 'bold', letterSpacing: '4px', color: '#007bff', marginTop: '4px', fontFamily: 'monospace' }}>
                    {selectedOrder.accessCode}
                  </div>
                </div>
              )}

              {selectedOrder.note && (
                <div style={{ padding: '10px', backgroundColor: 'var(--bg)', borderRadius: '8px', fontSize: '13px' }}>
                  <strong>備註紀錄：</strong> {selectedOrder.note}
                </div>
              )}
            </div>

            <div className="modal-footer">
              {(selectedOrder.status === 'in_use' || selectedOrder.status === 'paid') && (
                <button className="btn-danger-admin" onClick={() => handleCancel(selectedOrder)}>
                  取消訂單與退費
                </button>
              )}
              {selectedOrder.status === 'in_use' && selectedOrder.isOverdue && (
                <button
                  className="btn-warning-admin"
                  onClick={() => {
                    onMoveToStorageFromOrder(selectedOrder)
                    setSelectedOrder(null)
                  }}
                >
                  📦 登記移出保管
                </button>
              )}
              <button className="btn-secondary-admin" onClick={() => setSelectedOrder(null)}>
                關閉
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
