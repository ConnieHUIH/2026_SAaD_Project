import React, { useState } from 'react'

export default function SettingsTab({ settings, onSaveSettings, showToast }) {
  const [formData, setFormData] = useState({ ...settings })

  const handleChange = (field, value) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }))
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    onSaveSettings(formData)
    showToast('系統營運參數與費率規則已成功儲存並同步至全站！')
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
                    max="48"
                    value={formData.maxBookingHours}
                    onChange={(e) => handleChange('maxBookingHours', Number(e.target.value))}
                    required
                  />
                  <span>小時 (捷運官方規定上限 24H)</span>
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
