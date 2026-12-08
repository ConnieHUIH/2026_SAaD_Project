import { useState } from 'react'

export default function SettingsTab({ settings, onSaveSettings, showToast }) {
  const [formData, setFormData] = useState({ ...settings })

  const handleChange = (field, value) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }))
  }

  // 存到後端（價格、付款保留時間、單次上限會影響之後的新訂單；範圍不對時後端會回錯誤訊息）
  const handleSubmit = async (e) => {
    e.preventDefault()
    const saved = await onSaveSettings(formData)
    if (saved) {
      setFormData({ ...saved })
      showToast('系統營運參數與費率規則已儲存，之後的新訂單會照新設定計算！')
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <form onSubmit={handleSubmit}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '16px' }}>
          {/* 左欄：費率與租金規則 */}
          <div className="admin-card">
            <div className="admin-card-header">
              <h2 className="admin-card-title">
                <span>置物櫃租賃費率設定（依北捷標準）</span>
              </h2>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div className="modal-field">
                <label>大格置物櫃費率 (每小時 / 新台幣)</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <input
                    type="number"
                    min="0"
                    value={formData.largePricePerHour}
                    onChange={(e) => handleChange('largePricePerHour', Number(e.target.value))}
                    required
                  />
                  <span>元 / 小時</span>
                </div>
                <small style={{ color: 'var(--text-muted)' }}>官方標準：大格可放 29 吋行李箱，20 元／小時</small>
              </div>

              <div className="modal-field">
                <label>小格置物櫃費率 (每小時 / 新台幣)</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <input
                    type="number"
                    min="0"
                    value={formData.smallPricePerHour}
                    onChange={(e) => handleChange('smallPricePerHour', Number(e.target.value))}
                    required
                  />
                  <span>元 / 小時</span>
                </div>
                <small style={{ color: 'var(--text-muted)' }}>官方標準：小格可放 20 吋登機箱，10 元／小時</small>
              </div>

              <div className="modal-field">
                <label>移出保管每日保管費 (新台幣)</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <input
                    type="number"
                    min="0"
                    value={formData.storageFeePerDay}
                    onChange={(e) => handleChange('storageFeePerDay', Number(e.target.value))}
                    required
                  />
                  <span>元 / 每日</span>
                </div>
                <small style={{ color: 'var(--text-muted)' }}>物品移出保管自移出日起每日收取，領回時結清</small>
              </div>
            </div>
          </div>

          {/* 右欄：捷運安全規範與時間時限設定 */}
          <div className="admin-card">
            <div className="admin-card-header">
              <h2 className="admin-card-title">
                <span>捷運安全時限與營運參數</span>
              </h2>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div className="modal-field">
                <label>單次預約最長時間上限 (小時)</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <input
                    type="number"
                    min="1"
                    max="24"
                    value={formData.maxBookingHours}
                    onChange={(e) => handleChange('maxBookingHours', Number(e.target.value))}
                    required
                  />
                  <span>小時 (捷運官方規定上限 24H)</span>
                </div>
              </div>

              <div className="modal-field">
                <label>下單後付款保留時間 (分鐘)</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <input
                    type="number"
                    min="1"
                    max="60"
                    value={formData.paymentHoldMinutes}
                    onChange={(e) => handleChange('paymentHoldMinutes', Number(e.target.value))}
                    required
                  />
                  <span>分鐘內沒付款，訂單自動失效並釋出櫃位</span>
                </div>
              </div>

              <div className="modal-field">
                <label>免費取消緩衝時間 (分鐘)</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <input
                    type="number"
                    min="0"
                    max="60"
                    value={formData.freeCancellationMinutes}
                    onChange={(e) => handleChange('freeCancellationMinutes', Number(e.target.value))}
                    required
                  />
                  <span>分鐘 (在此時間內取消全額退款)</span>
                </div>
              </div>

              <div className="modal-field">
                <label>移出保管前簡訊催領提前通知 (小時)</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <input
                    type="number"
                    min="1"
                    max="12"
                    value={formData.warningNoticeHoursBeforeStorage}
                    onChange={(e) => handleChange('warningNoticeHoursBeforeStorage', Number(e.target.value))}
                    required
                  />
                  <span>小時前發送簡訊與 APP 推播</span>
                </div>
              </div>

              <div className="modal-field">
                <label>通知中心：租借開始前提醒 (分鐘)</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <input
                    type="number"
                    min="5"
                    max="180"
                    value={formData.notifyBeforeStartMinutes}
                    onChange={(e) => handleChange('notifyBeforeStartMinutes', Number(e.target.value))}
                    required
                  />
                  <span>分鐘前，在使用者的通知中心提醒「租借即將開始」</span>
                </div>
              </div>

              <div className="modal-field">
                <label>通知中心：租借結束前提醒 (分鐘)</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <input
                    type="number"
                    min="5"
                    max="180"
                    value={formData.notifyBeforeEndMinutes}
                    onChange={(e) => handleChange('notifyBeforeEndMinutes', Number(e.target.value))}
                    required
                  />
                  <span>分鐘前，提醒「租借即將結束，請準時取物」</span>
                </div>
              </div>

              <p style={{ margin: 0, fontSize: '12px', color: 'var(--text-muted)' }}>
                ※ 免費取消與簡訊通知目前只儲存設定值，系統還沒有串接退款與簡訊服務。
              </p>
              <p style={{ margin: 0, fontSize: '12px', color: 'var(--text-muted)' }}>
                ※ 逾期未取的警告通知，會在租借結束＋1 分鐘取件緩衝後自動送出。
              </p>
            </div>
          </div>
        </div>

        {/* 儲存按鈕 */}
        <div style={{ marginTop: '16px', display: 'flex', justifyContent: 'flex-end' }}>
          <button type="submit" className="btn-primary-admin" style={{ padding: '10px 24px', fontSize: '15px' }}>
            儲存並套用營運設定
          </button>
        </div>
      </form>
    </div>
  )
}
