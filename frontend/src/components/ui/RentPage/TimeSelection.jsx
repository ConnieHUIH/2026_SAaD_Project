import './TimeSelection.css'

export default function TimeSelection({ mode, range, setMode, setRange, setBookError, dailyRange, hourlyRange, toInput }) {
  // 可選範圍:現在起 7 天內
  const BUFFER_MS = 3 * 60 * 1000 // 3 分鐘
  const minStart = toInput(new Date(Date.now() + BUFFER_MS))
  const maxStart = toInput(new Date(Date.now() + 7 * 24 * 3600000))

  return (
    <div className="border time-selection-card" onClick={(e) => e.stopPropagation()}>
      <p className="time-selection-title">租借時段選擇</p>

      {/* 按鈕群組區塊 */}
      <div className="time-mode-group">
        {[['hourly', '小時制'], ['daily', '日租']].map(([k, label]) => (
          <button
            key={k}
            className={`btn-secondary time-mode-btn ${mode === k ? 'active' : ''}`}
            onClick={() => {
              setMode(k)
              setRange(k === 'daily' ? dailyRange() : hourlyRange())
              setBookError('')
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {mode === 'hourly' ? (
        <div className="time-input-row">
          <label>開始{' '}
            <input
              type="datetime-local"
              value={range.start}
              min={minStart}
              max={maxStart}
              onChange={(e) => setRange({ ...range, start: e.target.value })}
            />
          </label>
          <label>結束{' '}
            <input
              type="datetime-local"
              value={range.end}
              min={range.start}
              onChange={(e) => setRange({ ...range, end: e.target.value })}
            />
          </label>
        </div>
      ) : (
        <div className="time-input-row">
          <label>開始{' '}
            <input
              type="datetime-local"
              value={range.start}
              min={minStart}
              max={maxStart}
              onChange={(e) => {
                if (!e.target.value) return
                // 日租:結束 = 開始 + 24 小時(可跨日)
                const end = new Date(new Date(e.target.value).getTime() + 24 * 3600000)
                setRange({ start: e.target.value, end: toInput(end) })
              }}
            />
          </label>
          <span>結束:{range.end.replace('T', ' ')}(滿 24 小時)</span>
        </div>
      )}

      <p className="time-hint-text">
        開始時間最多可回溯至現在前 3 分鐘，作為時間誤差緩衝。最長可租借 24 小時；不滿 1 小時以 1 小時計。請留意營業時間為 06:00 至 24:00。
        {mode === 'daily' && '日租為開始時間起算滿 24 小時，可跨日，但請自行留意取物時間。'}
      </p>
    </div>
  )
}