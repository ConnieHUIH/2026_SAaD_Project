export default function InstructionModal() {
  const rows = [
    { dot: '🟢', text: '空位充裕(剩餘 >50%)' },
    { dot: '🟡', text: '櫃位稍滿(剩餘 26–50%)' },
    { dot: '🟠', text: '即將滿櫃(剩餘 ≤25%)' },
    { dot: '🔴', text: '已額滿' }
  ]

  return (
    <div style={{
      position: 'fixed',
      bottom: '15px',
      left: '15px',
      zIndex: 900,
      width: '200px',
      boxSizing: 'border-box',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'center',
      alignItems: 'flex-start',
      gap: '2px',
      textAlign: 'left',
      backgroundColor: 'var(--card-bg)',
      border: '1px solid var(--border)',
      borderRadius: '12px',
      padding: '12px 18px',
      boxShadow: '0 2px 6px #7da6c3'
    }}>
      <strong style={{ fontSize: '16px', marginBottom: '4px', color: '#7da6c3' }}>剩餘空位</strong>
      {rows.map((row) => (
        <p key={row.dot} style={{ color: 'var(--text-muted)', fontSize: '13px' }}>
          {row.dot} {row.text}
        </p>
      ))}
    </div>
  )
}