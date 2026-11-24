import './BookingPanal.css'
import { PRICE_PER_HOUR, billableHours } from '../../../utils/pricing'

const fmt = (s) => s.replace('T', ' ')

export default function BookingPanel({ top, selectedLocker, zoneName, prices, range, mode, error, isLoggedIn, isAdmin, onLogin, onConfirm }) {
  const size = selectedLocker?.size
  // 價格以後端為準(管理者後台可以改);後端還沒回應時先用預設價格
  const priceOf = (s) => prices?.[s] ?? PRICE_PER_HOUR[s]
  const hours = selectedLocker ? billableHours(range.start, range.end) : 0
  const amount = selectedLocker ? hours * priceOf(size) : 0

  return (
    <aside onClick={(e) => e.stopPropagation()} className="panal-design" 
    style={{ 
      position: 'sticky',  // 固定頁面中
      top: `${top}px`,
      alignSelf: 'start', // ★ 讓面板維持自身高度，不被 Grid 拉長
      minHeight: '320px', 
      display: 'flex', 
      flexDirection: 'column', 
      justifyContent: 'space-between'}}>
      {selectedLocker ? (
        <>
        <p style={{ textAlign: 'left', fontSize: '14px' }}>已選櫃子</p>
        <p style={{ textAlign: 'left', fontWeight: 'bold', color:'#7da6c3', fontSize: '20px' }}>
          {zoneName} {size === 'large' ? '大' : '小'}型櫃 {selectedLocker.code}
        </p>

        {/* 靜態顯示時間與金額(時間在左側區塊選好) */}
        <div className="receipt-text">
          <div className="receipt-row">
            <span>計費方式</span>
            <span>{mode === 'daily' ? '日租' : '小時制'}</span>
          </div>

          <div className="receipt-row">
            <span>開始</span>
            <span>{fmt(range.start)}</span>
          </div>

          <div className="receipt-row">
            <span>結束</span>
            <span>{fmt(range.end)}</span>
          </div>

          {/* 線條 */}
          <hr style={{
            border: 'none',
            borderTop: '1.5px solid #7da6c3',
            margin: '6px 0',
            width: '100%'
          }} />

          {/* 總金額 */}
          <div className="receipt-row" style={{ alignItems: 'center' }}>
            <span style={{ fontWeight: 'bold' }}>{hours} 小時 × ${priceOf(size)}</span>
            <strong style={{ color: '#7da6c3', fontSize: '18px' }}>${amount}</strong>
          </div>
        </div>


        
        {/* 提醒文字 */}
        <div style={{ textAlign: 'left', fontSize: '10px', color: 'var(--text-muted)', margin: '8px 0', lineHeight: '1.4' }}>
          <p style={{ margin: 0, textAlign: 'left'}}>
            租借時間開始前 24 小時取消可享全額退款；若於 24 小時內取消或逾期未使用，恕不退款。此外，系統將於租借時間開始後自動扣款。
          </p>
        </div>
        
        </>
      ) : (
        <>
        {/* 若尚未選擇時間和櫃子 */}

        {/* 獨立一行的圓圈箭頭 */}
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '12px' }}>
          <span className="left-arrow"> ⬅ </span>
        </div>
        <p style={{ fontSize: '20px', color: 'var(--text-muted)'}}>請先選擇時間與櫃位</p>
        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
          <p>1. 選擇欲租借時間</p>
          <p>2. 下滑查看可租用的櫃位</p>
          <p>3. 點擊空格選擇您的租賃窗口</p>
        </div>
        </>
      )}

      {/* 錯誤訊息與費率 */}
      {error && <p style={{ color: '#dc3545', fontSize: '12px' }}>{error}</p>}
      {/* 管理者帳號不能預約(後端也會擋) */}
      {isAdmin && (
        <p style={{ color: '#dc3545', fontSize: '12px' }}>
          管理者帳號只用來管理，不能預約；要寄物請改用一般會員帳號登入
        </p>
      )}
      <p style={{ fontSize: '12px', fontWeight: 'bold', color: 'var(--text-muted)', marginBottom: '12px' }}>
        費率：大櫃 (L) ${priceOf('large')}/小時、小櫃 (S) ${priceOf('small')}/小時
      </p>
      {/* 按鈕 */}
      <button className="rent-btn" 
        disabled={!selectedLocker || isAdmin} 
        onClick={isLoggedIn ? onConfirm : onLogin}>
          {isAdmin ? '管理者帳號不能預約' : isLoggedIn ? '確認預訂' : '登入後預約'}
      </button>
      
    </aside>
  )
}