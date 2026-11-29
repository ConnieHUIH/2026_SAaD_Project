import QRCodeDemo from './QRCodeDemo'
import './PaymentModal.css'
import PaymentTimer from '../../ui/PaymentTimer'

export default function PaymentModal({
  isOverlayVisible,
  isModalOpen,
  isProcessing,
  selectedPay,
  qrValue,        // 由 ReceiptPage 算好傳入
  amount,
  secondsLeft,
  onCancel,
  onComplete
}) {
  return (
    <>
      {/* 1. 全螢幕半透明遮罩 */}
      {isOverlayVisible && (
        <div className="pay-overlay">
          <div className="pay-spinner pay-spinner-light" />
          <h2 className="pay-overlay-title">請停留在頁面中，請勿關閉視窗</h2>
          <p className="pay-overlay-text">正在為您建立安全加密交易通道...</p>
        </div>
      )}

      {/* 2. 付款 Modal 視窗 */}
      {isModalOpen && (
        <div className="pay-modal-backdrop">
          <div className="pay-modal-box">
            {isProcessing ? (
              <div className="pay-processing">
                <div className="pay-spinner pay-spinner-blue" />
                <h3 className="pay-processing-title">付款處理中...</h3>
                <p className="pay-processing-text">正在向 {selectedPay} 確認交易結果，請稍候</p>
              </div>
            ) : (
              <div>
                <span className="pay-badge">{selectedPay} 付款</span>
                <div style={{ marginBottom: '12px' }}>
                  <PaymentTimer secondsLeft={secondsLeft} />
                </div>
                <h3 className="pay-title">請使用手機完成付款</h3>
                <p className="pay-desc">
                  請打開 {selectedPay} App 掃描下方 QR Code，或點擊下方按鈕模擬完成付款。
                </p>

                <div className="pay-qr">
                  {qrValue && <QRCodeDemo value={qrValue} size={140} />}
                </div>

                <p className="pay-amount">
                  應付金額：<span className="pay-amount-value">${amount} NTD</span>
                </p>

                <div className="pay-actions">
                  <button className="pay-cancel" onClick={onCancel}>取消</button>
                  <button className="pay-complete" onClick={onComplete}>模擬完成付款 ✓</button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  )
}