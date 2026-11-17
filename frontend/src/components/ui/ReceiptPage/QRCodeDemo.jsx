import { QRCodeSVG } from 'qrcode.react'

const urldemo = 'https://raw.githubusercontent.com/ConnieHUIH/2026-saad-demo-assets/main/demo/demo-comfirm.jpg'

// isExpired: 已失效(取件完成、取消、過期)→ 整個 QR Code 暗掉並蓋上遮罩
// isInactive: 尚未生效(租期還沒開始)→ 變灰但不是失效,文字可自訂
export default function QRCodeDemo({
  value = urldemo,
  size = 128,
  isExpired = false,
  isInactive = false,
  inactiveText = '租借開始後生效'
}) {
  const disabled = isExpired || isInactive

  return (
    // 遮罩蓋住 QR Code
    <div style={{
      position: 'relative',
      display: 'inline-block',
      padding: '16px',
      background: '#fff',
      borderRadius: '8px'
    }}>
      {/* 失效或未生效時:變暗、變灰、不可掃 */}
      <div style={{
        filter: disabled ? 'grayscale(1) brightness(0.6)' : 'none',
        opacity: disabled ? 0.5 : 1,
        transition: 'all 0.2s'
      }}>
        <QRCodeSVG
          value={value}
          size={size}
          fgColor="#333333"
          bgColor="#ffffff"
        />
      </div>

      {/* 遮罩提示文字 */}
      {disabled && (
        <div style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          padding: '8px',
          fontWeight: 'bold',
          fontSize: '14px',
          color: isExpired ? '#d32f2f' : '#555',
          backgroundColor: 'rgba(255, 255, 255, 0.7)',
          borderRadius: '8px'
        }}>
          {isExpired ? '已失效 / 過期' : inactiveText}
        </div>
      )}
    </div>
  )
}