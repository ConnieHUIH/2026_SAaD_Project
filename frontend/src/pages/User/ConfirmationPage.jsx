import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import InnerPageTopBar from '../../components/ui/InnerPageTopBar'
import StepBar from '../../components/ui/StepBar'

export default function ConfirmationPage() {
  const navigate = useNavigate()
  const location = useLocation()

  // 接收從 ReceiptPage 傳來的支付方式，若直接進入則預設顯示
  const payMethod = location.state?.payMethod || 'LINE Pay'

  useEffect(() => {
    window.scrollTo(0, 0)
   }, [])

  return (
    <div style={{ minHeight: '100vh', backgroundColor: 'var(--bg)' }}>
      
      {/* 1. 頂部導覽列 */}
      <InnerPageTopBar />

      {/* 2. 5 步驟進度條（推進至步驟 5：預約成功） */}
      <StepBar currentStep={5} />

      {/* 3. 中間預約成功主卡片（沿用 ReceiptPage 置中卡片與藍色陰影） */}
      <main style={{ maxWidth: '520px', margin: '40px auto', padding: '0 20px 60px' }}>
        <div style={{
          backgroundColor: 'var(--card-bg)',
          border: '1.5px solid var(--border)',
          borderRadius: '16px',
          boxShadow: '0 8px 24px rgba(125, 166, 195, 0.25)',
          overflow: 'hidden',
          color: 'var(--text)'
        }}>
          
          {/* 頂部狀態標題區（保留深色質感並加上成功勾選標誌） */}
          <div style={{
            backgroundColor: '#1a1a1a',
            color: '#fff',
            padding: '24px',
            textAlign: 'center'
          }}>
            <div style={{
              width: '52px',
              height: '52px',
              borderRadius: '50%',
              backgroundColor: '#7da6c3',
              color: '#fff',
              fontSize: '26px',
              fontWeight: 'bold',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 12px',
              boxShadow: '0 4px 12px rgba(125, 166, 195, 0.45)'
            }}>
              ✓
            </div>
            <div style={{ fontSize: '20px', fontWeight: 'bold', marginBottom: '4px' }}>
              預約成功！Booking Confirmed
            </div>
            <div style={{ fontSize: '13px', color: '#aaa' }}>
              訂單編號 #87883FC8 · 已透過 {payMethod} 完成授權
            </div>
          </div>

          {/* 內容區 */}
          <div style={{ padding: '24px' }}>

            {/* 現場開箱憑證區（QR Code + 備用密碼） */}
            <div style={{
              backgroundColor: 'var(--map-bg, #f8f9fa)',
              border: '1.5px dashed #7da6c3',
              borderRadius: '12px',
              padding: '20px',
              textAlign: 'center',
              marginBottom: '24px'
            }}>
              <div style={{ fontSize: '14px', fontWeight: 'bold', color: '#7da6c3', marginBottom: '12px' }}>
                現場取件 / 開箱憑證
              </div>

              {/* 模擬 QR Code 區塊 */}
              <div style={{
                width: '150px',
                height: '150px',
                backgroundColor: '#fff',
                border: '1.5px solid var(--border)',
                borderRadius: '10px',
                margin: '0 auto 12px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 2px 8px rgba(0,0,0,0.05)'
              }}>
                <span style={{ fontSize: '36px' }}>🔲</span>
                <span style={{ fontSize: '11px', color: '#888', marginTop: '4px' }}>SCAN AT KIOSK</span>
              </div>

              <div style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '4px' }}>
                現場備用開箱密碼
              </div>
              <div style={{
                fontSize: '22px',
                fontWeight: 'bold',
                letterSpacing: '4px',
                color: 'var(--text)'
              }}>
                8492-16
              </div>
            </div>

            {/* 預約明細摘要（維持與 ReceiptPage 一致的左右對齊排版） */}
            <div style={{ marginBottom: '20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px', fontSize: '15px' }}>
                <span style={{ color: 'var(--text-muted)' }}>Station</span>
                <span style={{ fontWeight: 'bold' }}>松山機場站</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px', fontSize: '15px' }}>
                <span style={{ color: 'var(--text-muted)' }}>Locker</span>
                <span style={{ fontWeight: 'bold' }}>M1 · Medium</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px', fontSize: '15px' }}>
                <span style={{ color: 'var(--text-muted)' }}>Rental type</span>
                <span style={{ fontWeight: 'bold' }}>Daily</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px', fontSize: '15px' }}>
                <span style={{ color: 'var(--text-muted)' }}>From</span>
                <span>2026-11-15</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px', fontSize: '15px' }}>
                <span style={{ color: 'var(--text-muted)' }}>Until</span>
                <span>2026-11-15</span>
              </div>
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                paddingTop: '12px',
                borderTop: '1px solid var(--border)',
                fontSize: '15px'
              }}>
                <span style={{ color: 'var(--text-muted)' }}>授權金額 ({payMethod})</span>
                <span style={{ fontWeight: 'bold', color: '#7da6c3', fontSize: '16px' }}>$28.00</span>
              </div>
            </div>

            {/* 貼心提醒框 */}
            <div style={{
              backgroundColor: 'color-mix(in srgb, #7da6c3 12%, var(--card-bg))',
              border: '1px solid #7da6c3',
              borderRadius: '10px',
              padding: '12px 16px',
              marginBottom: '24px',
              fontSize: '12px',
              color: 'var(--text-muted)',
              lineHeight: '1.5'
            }}>
              💡 <strong>使用提醒：</strong>抵達站點後，請於中控螢幕點選「線上預約取件」並掃描上方 QR Code 或輸入開箱密碼。您隨時可至「會員專區 ＞ 我的預約」查看此憑證。
            </div>

            {/* 底部操作按鈕群 */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <button
                onClick={() => navigate('/profile')} // 依你的會員/訂單頁面路由調整
                style={{
                  width: '100%',
                  padding: '14px',
                  borderRadius: '10px',
                  backgroundColor: 'var(--button-bg, #7da6c3)',
                  color: '#fff',
                  fontWeight: 'bold',
                  fontSize: '16px',
                  border: 'none',
                  cursor: 'pointer',
                  boxShadow: '0 4px 12px rgba(125, 166, 195, 0.4)'
                }}
              >
                查看我的預約訂單
              </button>

              <button
                onClick={() => navigate('/')}
                style={{
                  width: '100%',
                  padding: '12px',
                  borderRadius: '10px',
                  backgroundColor: 'transparent',
                  color: 'var(--text-muted)',
                  fontWeight: 'bold',
                  fontSize: '14px',
                  border: '1.5px solid var(--border)',
                  cursor: 'pointer'
                }}
              >
                返回首頁
              </button>
            </div>

          </div>
        </div>
      </main>
    </div>
  )
}