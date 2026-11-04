import './MapArea.css'

export default function MapArea({ selectedStore, available, total }) {
  return (
    <div className="map-area" onClick={(e) => e.stopPropagation()}>
      {selectedStore ? (
        <>
          <h3 style={{ margin: '0 0 10px 0' }}>{selectedStore.name}</h3>
          <div style={{
            backgroundColor: 'var(--badge-bg)',
            padding: '10px 16px',
            borderRadius: '20px',
            boxShadow: '0 2px 6px var(--shadow)'
          }}>
            可用櫃位：<strong>{available}</strong> / {total}
          </div>
        </>
      ) : (
        <>
          <div style={{ fontSize: '40px', marginBottom: '10px' }}>🗺️</div>
          <p style={{ color: 'var(--text-muted)' }}>站點地圖</p>
        </>
      )}
    </div>
  )
}