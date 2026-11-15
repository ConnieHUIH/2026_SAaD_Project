export default function ZoneTab({ zones, zoneIndex, setZoneIndex, setSelectedLocker }) {
  // 只有多區才顯示區域切換
  if (!zones || zones.length <= 1) return null

  return (
    <div style={{ display: 'flex', gap: '8px', marginBottom: '16px', flexWrap: 'wrap' }}>
      {zones.map((z, i) => (
        <button
          key={z.name}
          className="btn-secondary"
          style={{
            textSize: '12px',
            borderRadius: '8px',
            height: 'auto',
            padding: '8px 14px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-start',
            gap: '2px',
            ...(i === zoneIndex && {
              backgroundColor: 'var(--btn-hover-bg)',
              color: 'var(--btn-hover-text)'
            })
          }}
          onClick={(e) => {
            e.stopPropagation()
            setZoneIndex(i)
            setSelectedLocker(null) // 換區清掉已選
          }}
        >
          <span style={{ fontSize: '11px', fontWeight: 400 }}>{z.name} {z.location}</span>
        </button>
      ))}
    </div>
  )
}