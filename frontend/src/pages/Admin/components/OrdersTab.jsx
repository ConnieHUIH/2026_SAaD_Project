import { useState } from 'react'

export default function OrdersTab({
  stations,
  orders,
  selectedStation,
  onStationChange,
  onCancelOrder,
  showToast,
  onSendNotice,
  onLoadCompensation,
  onCompensate,
}) {
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedStatus, setSelectedStatus] = useState('all')
  // 只記訂單編號，內容每次從最新的 orders 找（後台每 30 秒自動更新，視窗內容才不會過期）
  const [selectedOrderNo, setSelectedOrderNo] = useState(null)
  const selectedOrder = orders.find((o) => o.orderNo === selectedOrderNo) || null
  const setSelectedOrder = (order) => setSelectedOrderNo(order ? order.orderNo : null)

  // 櫃位被前一位佔用：延長租期／換櫃位
  const [compOrderNo, setCompOrderNo] = useState(null)
  const compOrder = orders.find((o) => o.orderNo === compOrderNo) || null
  const [compInfo, setCompInfo] = useState(null)
  const [compMinutes, setCompMinutes] = useState(0)
  const [compMode, setCompMode] = useState('extend')
  const [compLocker, setCompLocker] = useState('')
  const [compBusy, setCompBusy] = useState(false)

  // 發送通知彈窗
  const [noticeOrder, setNoticeOrder] = useState(null)
  const [noticeType, setNoticeType] = useState('')
  const [noticeText, setNoticeText] = useState('')
  const [sending, setSending] = useState(false)

  // 訂單狀態過濾
  const filteredOrders = orders.filter((o) => {
    if (selectedStation && selectedStation !== 'all' && o.stationId !== selectedStation) return false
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

  // 狀態標籤 (純文字)
  const getStatusBadge = (status) => {
    switch (status) {
      case 'in_use':
        return <span className="admin-tag tag-in_use">使用中</span>
      case 'paid':
        return <span className="admin-tag tag-paid">已付款待放</span>
      case 'completed':
        return <span className="admin-tag tag-completed">已完成取件</span>
      case 'moved':
        return <span className="admin-tag tag-moved">已移出保管</span>
      case 'pending_payment':
        return <span className="admin-tag tag-paid">待付款保留</span>
      case 'cancelled':
        return <span className="admin-tag tag-maintenance">已取消</span>
      case 'expired':
        return <span className="admin-tag tag-maintenance">逾時未付款</span>
      case 'missed':
        return <span className="admin-tag tag-maintenance">逾期未使用</span>
      default:
        return <span className="admin-tag">{status}</span>
    }
  }

  // 付款方式名稱
  const getPaymentMethodName = (pm) => {
    switch (pm) {
      case 'linePay':
        return 'LINE Pay'
      case 'easyWallet':
        return '悠遊付'
      case 'jkoPay':
        return '街口支付'
      case 'taiwanPay':
        return '台灣Pay'
      case 'wechatPay':
        return '微信支付'
      case 'alipay':
        return '支付寶'
      case 'piWallet':
        return 'Pi 拍錢包'
      case 'gamaPay':
        return '橘子支付'
      case 'allPay':
        return '歐付寶'
      case 'pxPayPlus':
        return '全盈 +PAY'
      default:
        return pm || '線上支付'
    }
  }

  const handleCancel = async (order) => {
    if (window.confirm(`確定要取消訂單【${order.orderNo}】並釋出櫃位嗎？`)) {
      if (await onCancelOrder(order.orderNo)) {
        showToast(`訂單【${order.orderNo}】已成功取消並釋出櫃位！`)
        setSelectedOrder(null)
      }
    }
  }

  const NOTICE_TYPES = [
    { value: 'ops', label: '營運通知', hint: '例如關站時間' },
    { value: 'storage', label: '寄物託管', hint: '例如寄物即將移出，請盡快領取' },
    { value: 'change', label: '預約變動', hint: '例如櫃位故障' },
    { value: 'other', label: '其他', hint: '' },
  ]
  const MAX_NOTICE = 500

  // ---- 補償：延長租期／換櫃位 ----
  const loadCompensation = async (orderNo, minutes) => {
    setCompBusy(true)
    const res = await onLoadCompensation(orderNo, minutes)
    setCompBusy(false)
    if (!res.ok) {
      showToast(res.message || '查詢失敗')
      return null
    }
    setCompInfo(res.data)
    setCompMinutes(res.data.minutes)
    // 不能延長（後面有人／超出營運時間）就預設改選換櫃位
    setCompMode((prev) => (!res.data.canExtend && prev === 'extend' ? 'move' : prev))
    setCompLocker((prev) =>
      res.data.candidates.some((c) => String(c.id) === String(prev)) ? prev : (res.data.candidates[0]?.id ?? ''))
    return res.data
  }

  const openCompensation = (order) => {
    setCompOrderNo(order.orderNo)
    setCompInfo(null)
    setCompMode('extend')
    setCompLocker('')
    loadCompensation(order.orderNo, 0)
  }

  const closeCompensation = () => {
    if (compBusy) return
    setCompOrderNo(null)
    setCompInfo(null)
  }

  const handleCompensate = async () => {
    if (compMode === 'move' && !compLocker) return showToast('請選擇要更換的櫃位')
    if (compMode === 'extend' && compMinutes < 1) return showToast('請輸入要延長的分鐘數')
    setCompBusy(true)
    const result = await onCompensate(compOrder.orderNo, {
      mode: compMode,
      extendMinutes: Number(compMinutes) || 0,
      lockerId: compMode === 'move' ? Number(compLocker) : null,
    })
    setCompBusy(false)
    if (result) {
      showToast(`已處理：${result.detail}，並通知使用者。`)
      setCompOrderNo(null)
      setSelectedOrder(null)
    }
  }

  const openNotice = (order) => {
    setNoticeOrder(order)
    setNoticeType('')
    setNoticeText('')
  }

  const closeNotice = () => {
    if (sending) return
    setNoticeOrder(null)
  }

  const handleSendNotice = async () => {
    if (!noticeType) return showToast('請選擇通知類別')
    if (!noticeText.trim()) return showToast('請輸入通知內容')
    setSending(true)
    const ok = await onSendNotice(noticeOrder.orderNo, noticeType, noticeText.trim())
    setSending(false)
    if (ok) {
      showToast(`已發送通知給 ${noticeOrder.userName}`)
      setNoticeOrder(null)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* 搜尋與篩選列 */}
      <div className="admin-card">
        <div className="admin-toolbar">
          <div className="admin-search-box">
            <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>搜尋</span>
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
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
            >
              <option value="all">所有訂單狀態</option>
              <option value="in_use">使用中</option>
              <option value="paid">已付款待放</option>
              <option value="completed">已完成取件</option>
              <option value="moved">已移出保管</option>
              <option value="cancelled">已取消</option>
            </select>
          </div>
        </div>
      </div>

      {/* 訂單資料表格 */}
      <div className="admin-card">
        <div className="admin-card-header">
          <h2 className="admin-card-title">
            <span>預約訂單清單</span>
            <span style={{ fontSize: '13px', fontWeight: 'normal', color: 'var(--text-muted)' }}>
              （共 {filteredOrders.length} 筆訂單）
            </span>
          </h2>
        </div>

        <div className="admin-table-wrapper">
          <table className="admin-table">
            <thead>
              <tr>
                <th>訂單編號</th>
                <th>預約站點 / 櫃號</th>
                <th>顧客姓名 / 電話</th>
                <th>預約使用時段</th>
                <th>金額 (含逾時)</th>
                <th>付款方式</th>
                <th>訂單狀態</th>
                <th>通知</th>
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
                filteredOrders.map((order) => {
                  const station = stations.find((s) => s.id === order.stationId)
                  return (
                    <tr key={order.id}>
                      <td style={{ fontFamily: 'monospace', fontWeight: 600 }}>{order.orderNo}</td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{station ? station.name : '捷運站'}</div>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                          {order.lockerCode} ({order.size === 'large' ? '大格' : '小格'})
                        </div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{order.userName}</div>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{order.phone}</div>
                      </td>
                      <td>
                        <div style={{ fontSize: '12px' }}>{order.startTime}</div>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>至 {order.endTime}</div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>NT$ {order.amount + (order.extraAmount || 0)}</div>
                        {order.extraAmount > 0 && (
                          <div style={{ fontSize: '11px', color: '#dc3545' }}>含逾時 NT${order.extraAmount}</div>
                        )}
                      </td>
                      <td>{getPaymentMethodName(order.paymentMethod)}</td>
                      <td>
                        {getStatusBadge(order.status)}
                        {order.blockedByPrevious && (
                          <div style={{ marginTop: '4px' }}>
                            <span className="admin-tag tag-overdue">櫃位被前一位佔用</span>
                          </div>
                        )}
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <button
                          className="btn-secondary-admin"
                          style={{ padding: '4px 10px', fontSize: '12px' }}
                          onClick={() => openNotice(order)}
                        >
                          寄信
                        </button>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <button
                          className="btn-secondary-admin"
                          style={{ padding: '4px 10px', fontSize: '12px' }}
                          onClick={() => setSelectedOrder(order)}
                        >
                          檢視明細
                        </button>
                      </td>
                    </tr>
                  )
                })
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
                訂單明細稽核：{selectedOrder.orderNo}
              </h3>
              <button className="modal-close-btn" onClick={() => setSelectedOrder(null)}>
                ✕
              </button>
            </div>

            <div className="modal-body">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>站點位置：</span>
                  <div style={{ fontWeight: 600 }}>
                    {stations.find((s) => s.id === selectedOrder.stationId)?.name}
                  </div>
                </div>
                <div>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>櫃位規格：</span>
                  <div style={{ fontWeight: 600 }}>
                    {selectedOrder.lockerCode} ({selectedOrder.size === 'large' ? '大格' : '小格'})
                  </div>
                </div>
                <div>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>顧客姓名：</span>
                  <div>{selectedOrder.userName}</div>
                </div>
                <div>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>聯絡電話：</span>
                  <div>{selectedOrder.phone}</div>
                </div>
                <div>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>付款方式：</span>
                  <div>{getPaymentMethodName(selectedOrder.paymentMethod)}</div>
                </div>
                <div>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>訂單狀態：</span>
                  <div>{getStatusBadge(selectedOrder.status)}</div>
                </div>
              </div>

              <div style={{ padding: '10px 12px', backgroundColor: 'var(--bg)', borderRadius: '8px', border: '1px solid var(--border)', fontSize: '13px' }}>
                <div><strong>建立時間：</strong> {selectedOrder.createdAt}</div>
                <div><strong>起租時間：</strong> {selectedOrder.startTime}</div>
                <div><strong>應還時間：</strong> {selectedOrder.endTime}</div>
                {selectedOrder.accessCode && (
                  <div style={{ marginTop: '4px' }}>
                    <strong>取件密碼：</strong>{' '}
                    <span style={{ fontFamily: 'monospace', fontSize: '15px', color: '#007bff', fontWeight: 'bold' }}>
                      {selectedOrder.accessCode}
                    </span>
                  </div>
                )}
                {selectedOrder.note && (
                  <div style={{ marginTop: '4px', color: '#ea7c1c' }}>
                    <strong>站務註記：</strong> {selectedOrder.note}
                  </div>
                )}
              </div>

              {selectedOrder.blockedByPrevious && (
                <div style={{ padding: '10px 12px', borderRadius: '8px', borderLeft: '4px solid #dc3545',
                              backgroundColor: 'rgba(220, 53, 69, 0.08)', fontSize: '13px' }}>
                  <strong style={{ color: '#dc3545' }}>櫃位被前一位使用者佔用：</strong>
                  預約時段已開始，但上一位逾時還沒取出物品，這位使用者目前無法開櫃。
                  <div style={{ marginTop: '8px' }}>
                    <button className="btn-warning-admin" onClick={() => openCompensation(selectedOrder)}>
                      補償處理（延長租期／換櫃位）
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="modal-footer">
              {(selectedOrder.status === 'in_use' || selectedOrder.status === 'paid') && (
                <button
                  className="btn-danger-admin"
                  style={{ marginRight: 'auto' }}
                  onClick={() => handleCancel(selectedOrder)}
                >
                  取消訂單並釋出櫃位
                </button>
              )}
              <button className="btn-secondary-admin" onClick={() => setSelectedOrder(null)}>
                關閉
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 補償處理彈窗 */}
      {compOrder && (
        <div className="modal-overlay" onClick={closeCompensation}>
          <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">補償處理：{compOrder.orderNo}</h3>
              <button className="modal-close-btn" onClick={closeCompensation}>
                ✕
              </button>
            </div>

            <div className="modal-body">
              {!compInfo ? (
                <div style={{ color: 'var(--text-muted)' }}>查詢中…</div>
              ) : (
                <>
                  <div style={{ fontSize: '13px' }}>
                    使用者 <strong>{compOrder.userName}</strong> 的預約時段已開始 <strong>{compInfo.lostMinutes}</strong> 分鐘，
                    但櫃位被前一位使用者佔用，無法開櫃。補償不另外收費，處理後會通知使用者。
                  </div>

                  <div className="modal-field">
                    <label>補償延長時間 (分鐘)</label>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <input
                        type="number"
                        min="0"
                        max="240"
                        value={compMinutes}
                        onChange={(e) => setCompMinutes(e.target.value)}
                        style={{ maxWidth: '110px' }}
                      />
                      <button
                        type="button"
                        className="btn-secondary-admin"
                        style={{ padding: '4px 10px', fontSize: '12px' }}
                        disabled={compBusy}
                        onClick={() => loadCompensation(compOrder.orderNo, Number(compMinutes) || 0)}
                      >
                        重新檢查
                      </button>
                      <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                        新結束時間：{compInfo.newEnd}（原 {compOrder.endTime}）
                      </span>
                    </div>
                  </div>

                  <label style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', opacity: compInfo.canExtend ? 1 : 0.55 }}>
                    <input
                      type="radio"
                      name="comp-mode"
                      checked={compMode === 'extend'}
                      disabled={!compInfo.canExtend}
                      onChange={() => setCompMode('extend')}
                    />
                    <span>
                      <strong>延長原櫃位的租期</strong>（這格後面沒有人預約時才可以）
                      {!compInfo.canExtend && (
                        <div style={{ fontSize: '12px', color: '#dc3545' }}>{compInfo.extendProblem}</div>
                      )}
                    </span>
                  </label>

                  <label style={{ display: 'flex', gap: '8px', alignItems: 'flex-start',
                                  opacity: compInfo.candidates.length ? 1 : 0.55 }}>
                    <input
                      type="radio"
                      name="comp-mode"
                      checked={compMode === 'move'}
                      disabled={!compInfo.candidates.length}
                      onChange={() => setCompMode('move')}
                    />
                    <span>
                      <strong>換到同站同尺寸的空櫃位</strong>（可一起延長上面設定的時間，0 分鐘就只換櫃位）
                      {compInfo.candidates.length ? (
                        <div style={{ marginTop: '6px' }}>
                          <select
                            className="admin-select"
                            value={compLocker}
                            disabled={compMode !== 'move'}
                            onChange={(e) => setCompLocker(e.target.value)}
                          >
                            {compInfo.candidates.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.code}（{c.zone}）
                              </option>
                            ))}
                          </select>
                        </div>
                      ) : (
                        <div style={{ fontSize: '12px', color: '#dc3545' }}>目前沒有空櫃位可換</div>
                      )}
                    </span>
                  </label>
                </>
              )}
            </div>

            <div className="modal-footer">
              <button className="btn-secondary-admin" onClick={closeCompensation} disabled={compBusy}>
                取消
              </button>
              <button
                className="btn-warning-admin"
                onClick={handleCompensate}
                disabled={compBusy || !compInfo || (!compInfo.canExtend && !compInfo.candidates.length)}
              >
                {compBusy ? '處理中...' : '確認處理並通知使用者'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 發送通知彈窗：訊息會出現在該訂單使用者的通知中心 */}
      {noticeOrder && (
        <div className="modal-overlay" onClick={closeNotice}>
          <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">通知發送</h3>
              <button className="modal-close-btn" onClick={closeNotice}>
                ✕
              </button>
            </div>

            <div className="modal-body">
              <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                收件人：<strong style={{ color: 'var(--text)' }}>{noticeOrder.userName}</strong>
                （訂單 {noticeOrder.orderNo}）
              </div>

              <div>
                <div style={{ fontSize: '13px', fontWeight: 600, marginBottom: '6px' }}>通知類別</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {NOTICE_TYPES.map((t) => (
                    <label
                      key={t.value}
                      title={t.hint}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '6px 12px',
                        borderRadius: '8px',
                        cursor: 'pointer',
                        fontSize: '13px',
                        border: `1px solid ${noticeType === t.value ? '#007bff' : 'var(--border)'}`,
                        backgroundColor: noticeType === t.value ? 'rgba(0,123,255,0.08)' : 'transparent',
                      }}
                    >
                      <input
                        type="radio"
                        name="notice-type"
                        value={t.value}
                        checked={noticeType === t.value}
                        onChange={() => setNoticeType(t.value)}
                      />
                      {t.label}
                    </label>
                  ))}
                </div>
                {noticeType && (
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '6px' }}>
                    {NOTICE_TYPES.find((t) => t.value === noticeType)?.hint}
                  </div>
                )}
              </div>

              <div>
                <div style={{ fontSize: '13px', fontWeight: 600, marginBottom: '6px' }}>通知內容</div>
                <textarea
                  value={noticeText}
                  onChange={(e) => setNoticeText(e.target.value.slice(0, MAX_NOTICE))}
                  rows={5}
                  placeholder="請輸入要通知使用者的內容..."
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    padding: '10px',
                    borderRadius: '8px',
                    border: '1px solid var(--border)',
                    backgroundColor: 'var(--bg)',
                    color: 'var(--text)',
                    fontSize: '14px',
                    fontFamily: 'inherit',
                    resize: 'vertical',
                  }}
                />
                <div style={{ fontSize: '12px', color: 'var(--text-muted)', textAlign: 'right' }}>
                  {noticeText.length} / {MAX_NOTICE}
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <button className="btn-secondary-admin" onClick={closeNotice} disabled={sending}>
                取消
              </button>
              <button
                className="btn-danger-admin"
                style={{ backgroundColor: '#007bff', borderColor: '#007bff' }}
                onClick={handleSendNotice}
                disabled={sending}
              >
                {sending ? '送出中...' : '送出'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
