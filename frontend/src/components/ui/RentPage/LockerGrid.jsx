import './LockerGrid.css'

const CELL_W = 52   // 一格寬(px)
const CELL_H = 50   // 一列高(px);大格 = 2 列
const GAP = 6       // 格子之間的空隙(px)

// 單欄佔用的列數(不含中控)
const rowsOf = (col) =>
  [...col].reduce((n, ch) => (ch === 'K' ? n : n + (ch === 'L' ? 2 : 1)), 0)

// 把一個模組的 columns 轉成每格的位置,並依序配上後端的真實櫃位
function buildModule(columns, pool) {
  const maxRows = Math.max(...columns.map(rowsOf))
  const cells = []

  columns.forEach((col, ci) => {
    let row = 1
    ;[...col].forEach((ch) => {
      if (ch === 'K') {
        const span = Math.max(1, maxRows - rowsOf(col))
        cells.push({ kiosk: true, col: ci + 1, row, span })
        row += span
      } else {
        const size = ch === 'L' ? 'large' : 'small'
        const span = ch === 'L' ? 2 : 1
        cells.push({ size, col: ci + 1, row, span, locker: pool[size].shift() })
        row += span
      }
    })
  })

  return { cols: columns.length, cells }
}

// 統計模組內某尺寸的 剩餘 / 總數
function countSize(cells, size) {
  const list = cells.filter((c) => c.locker && c.size === size)
  return { left: list.filter((c) => c.locker.available).length, total: list.length }
}

export default function LockerGrid({ zone, layout, selectedId, onSelect }) {
  // 後端櫃位依櫃號排序,分成大、小兩堆,版面格子依序領取
  const sortByCode = (a, b) => a.code.localeCompare(b.code)
  const pool = {
    large: zone.lockers.filter((l) => l.size === 'large').sort(sortByCode),
    small: zone.lockers.filter((l) => l.size === 'small').sort(sortByCode)
  }

  const renderLocker = (locker, size, style) => {
    let cls = `locker-cell locker-cell-${size}`
    if (!locker.available) cls += ' taken'
    if (locker.id === selectedId) cls += ' selected'
    return (
      <button
        key={locker.id}
        className={cls}
        style={style}
        disabled={!locker.available}
        title={locker.available ? locker.code : `${locker.code}(已被租用)`}
        onClick={(e) => {
          e.stopPropagation() // 點櫃子不要觸發「點空白取消選取」
          onSelect(locker)
        }}
      >
        {locker.code}
      </button>
    )
  }

  const modules = (layout?.modules ?? []).map((m) => ({
    name: m.name,
    sizes: m.sizes,
    ...buildModule(m.columns, pool)
  }))

  // 版面沒用完的後端櫃位(格數對不上時):自動補在最下面
  const rest = [...pool.large, ...pool.small]

  return (
    <div>
      <p className="locker-title">選擇你的櫃子</p>

      {/* 標色說明 */}
      <div className="locker-legend">
        <span><i className="locker-dot free" /> 可選</span>
        <span><i className="locker-dot selected" /> 已選</span>
        <span><i className="locker-dot taken" /> 已租</span>
        <span><i className="locker-dot kiosk" /> 中控(不可選)</span>
      </div>

      <div className="locker-gap" />

      {modules.map((m) => {
        const s = countSize(m.cells, 'small')
        const l = countSize(m.cells, 'large')
        return (
          <div key={m.name} className="locker-module">
            <p className="locker-module-name">{m.name}</p>

            <div className="locker-module-info">
              <span>
                {m.sizes && '尺寸: '}
                {m.sizes && Object.values(m.sizes).join('  |  ')}
              </span>
              <span>
                {s.total > 0 && `S 剩餘 ${s.left}/${s.total}`}
                {s.total > 0 && l.total > 0 && '　'}
                {l.total > 0 && `L 剩餘 ${l.left}/${l.total}`}
              </span>
            </div>

            <div
              className="locker-board"
              style={{
                gridTemplateColumns: `repeat(${m.cols}, minmax(0, ${CELL_W}px))`,
                gridAutoRows: `${CELL_H}px`,
                gap: `${GAP}px`
              }}
            >
              {m.cells.map((c, i) => {
                const pos = { gridColumn: c.col, gridRow: `${c.row} / span ${c.span}` }
                if (c.kiosk) {
                  return <div key={`k${i}`} className="locker-kiosk" style={pos}>中控</div>
                }
                if (!c.locker) return null // 版面格數比後端多:略過
                return renderLocker(c.locker, c.size, pos)
              })}
            </div>
          </div>
        )
      })}

      {rest.length > 0 && (
        <div className="locker-module">
          <p className="locker-module-name">其他櫃位</p>
          <div className="locker-cells">
            {rest.map((l) => renderLocker(l, l.size))}
          </div>
        </div>
      )}
    </div>
  )
}