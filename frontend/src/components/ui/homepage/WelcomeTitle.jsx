export default function WelcomeTitle() {
  return (
    <header style={{
        width: 'min(550px, 100%)', // ← 寬(窄螢幕時縮小)
        minHeight: '90px',          // ← 高
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',  // 垂直置中
        alignItems: 'flex-start',  // 文字靠左
        textAlign: 'left',
        
        backgroundColor: 'var(--card-bg)',
        border: '1px solid var(--border)',
        borderRadius: '12px',
        padding: '8px 8px',
        boxShadow: '0 2px 6px #7da6c3'
    }}>
      <h1 style={{ fontSize: '24px', marginBottom: '2px', color:'#7da6c3'}}>台北捷運置物櫃線上預約系統</h1>
      <p style={{ color: 'var(--text-muted)', fontSize: '14px' }}>選擇附近的站點，預約您的置物櫃</p>
    </header>
  )
}