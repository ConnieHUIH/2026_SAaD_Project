export default function FilterBar({ value, onChange }) {
  return (
    <div
      onClick={(e) => e.stopPropagation()} // 點篩選器不要取消選取站點
      style={{
        position: 'fixed',
        top: '130px',
        left: '15px',
        zIndex: 900,
        width: '220px',
        boxSizing: 'border-box',
        backgroundColor: 'var(--card-bg)',
        border: '1px solid var(--border)',
        borderRadius: '12px',
        boxShadow: '0 2px 6px #7da6c3',
        padding: '12px 18px',
        textAlign: 'left'
      }}
    >
      <strong style={{ fontSize: '16px', display: 'block', marginBottom: '8px', color: '#7da6c3' }}>篩選櫃位</strong>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        style={{
          width: '100%',
          height: '36px',
          backgroundColor: 'var(--bg)',
          color: 'var(--text)',
          border: '1px solid var(--border)',
          borderRadius: '8px',
          padding: '0 8px',
          fontSize: '14px',
          fontFamily: 'inherit'
        }}
      >
        <option value="all">全部站點</option>
        <option value="large">有大型櫃空位</option>
        <option value="small">有小型櫃空位</option>
        <option value="both">大小型都有空位</option>
      </select>
    </div>
  )
}