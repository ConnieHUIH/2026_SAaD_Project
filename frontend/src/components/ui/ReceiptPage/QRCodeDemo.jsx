import { QRCodeSVG } from 'qrcode.react'

// 示範網址:匯出給各頁面使用,掃描後會看到對應的示意圖
export const DEMO_URL_CONFIRM = 'https://raw.githubusercontent.com/ConnieHUIH/2026-saad-demo-assets/main/demo/payment-successful-animated.svg'
export const DEMO_URL_LOCKER_OPEN = 'https://raw.githubusercontent.com/ConnieHUIH/2026-saad-demo-assets/main/demo/unlocking-animated.svg'

// isExpired: 已"失效"(取件完成、取消、過期)
// isInactive: 尚未生效(租期還沒開始、未失效)
export default function QRCodeDemo({
  value = DEMO_URL_CONFIRM,
  size = 180,
  isExpired = false,
  isInactive = false,
  inactiveText = '租借開始後生效'
}) {
  const disabled = isExpired || isInactive

  return (
    // 遮罩蓋住 QR Code
    <div style={{
      position: 'relative',
      display: 'block',
      padding: '16px',
      background: '#fff',
      borderRadius: '8px'
    }}>
      {/* 失效或未生效時:變暗、變灰、不可掃 */}
      <div style={{
        filter: disabled ? 'grayscale(1) brightness(0.5)' : 'none',
        opacity: disabled ? 0.5 : 1,
        transition: 'all 0.2s',
        lineHeight: '0px'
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
          whiteSpace: 'pre-line',  // 讓 \n 變成換行
          padding: '8px',
          fontWeight: 'bold',
          fontSize: '14px',
          color: isExpired ? '#d32f2f' : '#555',
          backgroundColor: 'rgba(255, 255, 255, 0.7)',
          borderRadius: '8px'
        }}>
          {isExpired ? '已逾期失效' : inactiveText}
        </div>
      )}
    </div>
  )
}