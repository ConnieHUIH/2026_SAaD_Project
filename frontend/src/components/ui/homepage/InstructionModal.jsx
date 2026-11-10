import { LEVELS } from '../../../utils/lockers'

export default function InstructionModal() {
  // 顏色直接用 lockers.js 的 LEVELS,跟站點卡片、詳細視窗一致
  const rows = [
    { level: 0, text: '空位充裕(剩餘 >50%)' },
    { level: 1, text: '櫃位稍滿(剩餘 26–50%)' },
    { level: 2, text: '即將滿櫃(剩餘 ≤25%)' },
    { level: 3, text: '已額滿' }
  ]

  return (
    <div style={{
      width: '100%',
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
        <p key={row.level} style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-muted)', fontSize: '13px' }}>
          <span style={{ width: '10px', height: '10px', borderRadius: '50%', flexShrink: 0, backgroundColor: LEVELS[row.level].color }} />
          {row.text}
        </p>
      ))}
    </div>
  )
}