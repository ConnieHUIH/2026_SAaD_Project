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
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <form onSubmit={handleSubmit}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: '20px' }}>
          {/* 左欄：費率與租金規則 */}
          <div className="admin-card">
            <div className="admin-card-header">
              <h2 className="admin-card-title">
                <span>💰</span> 置物櫃租賃費率設定（依北捷標準）
              </h2>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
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
                <span>⏱️</span> 捷運安全時限與營運參數
              </h2>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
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
                <label>下單未付款自動釋出時限 (分鐘)</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <input
                    type="number"
                    min="1"
                    max="60"
                    value={formData.paymentHoldMinutes}
                    onChange={(e) => handleChange('paymentHoldMinutes', Number(e.target.value))}
                    required
                  />
                  <span>分鐘 (超過自動取消釋出櫃位)</span>
                </div>
              </div>

              <div className="modal-field">
                <label>移出保管品最長保存天數 (日)</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <input
                    type="number"
                    min="7"
                    max="90"
                    value={formData.maxStorageDays}
                    onChange={(e) => handleChange('maxStorageDays', Number(e.target.value))}
                    required
                  />
                  <span>日 (官方規定：逾 30 日未領取依法銷毀/拍賣)</span>
                </div>
              </div>

              <div className="modal-field">
                <label>捷運站務緊急通報專線</label>
                <input
                  type="text"
                  value={formData.emergencyHotline}
                  onChange={(e) => handleChange('emergencyHotline', e.target.value)}
                />
              </div>
            </div>
          </div>
        </div>

        {/* 儲存按鈕 */}
        <div style={{ marginTop: '20px', display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
          <button
            type="button"
            className="btn-secondary-admin"
            onClick={() => setFormData({ ...settings })}
          >
            重置回目前設定
          </button>
          <button type="submit" className="btn-primary-admin" style={{ padding: '10px 24px' }}>
            💾 儲存營運設定變更
          </button>
        </div>
      </form>
    </div>
  )
}
