import './LockerGrid.css'

// 由數量產生一種尺寸的格子:前 used 格為已租,其餘可選
function buildCells(zoneName, size, { total, used }) {
  return Array.from({ length: total }, (_, i) => ({
    id: `${zoneName}-${size}-${String(i + 1).padStart(3, '0')}`,
    zone: zoneName,
    size,
    taken: i < used
  }))
}

function Section({ title, cells, size, selectedId, onSelect }) {
  if (cells.length === 0) return null
  return (
    <div className="locker-section">
      <p className="locker-section-title">{title}</p>
      <div className="locker-cells">
        {cells.map((cell) => {
          const isSelected = cell.id === selectedId
          let cls = `locker-cell locker-cell-${size}`
          if (cell.taken) cls += ' taken'
          if (isSelected) cls += ' selected'
          return (
            <button
              key={cell.id}
              className={cls}
              disabled={cell.taken}
              title={cell.taken ? '已被租用' : cell.id}
              onClick={() => onSelect(cell)}
            />
          )
        })}
      </div>
    </div>
  )
}

export default function LockerGrid({ zone, selectedId, onSelect }) {
  const large = buildCells(zone.name, 'large', zone.large)
  const small = buildCells(zone.name, 'small', zone.small)

  return (
    <div>
      <Section title="大型櫃" cells={large} size="large" selectedId={selectedId} onSelect={onSelect} />
      <Section title="小型櫃" cells={small} size="small" selectedId={selectedId} onSelect={onSelect} />

      <div className="locker-legend">
        <span><i className="locker-dot free" /> 可選</span>
        <span><i className="locker-dot taken" /> 已租</span>
        <span><i className="locker-dot selected" /> 已選</span>
      </div>
    </div>
  )
}