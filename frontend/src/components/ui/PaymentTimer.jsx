export default function PaymentTimer({ secondsLeft = 600, style = {} }) {
  const safeSeconds = Math.max(0, Number(secondsLeft) || 0)
  const mins = String(Math.floor(safeSeconds / 60)).padStart(2, '0')
  const secs = String(safeSeconds % 60).padStart(2, '0')

  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        padding: '4px 10px',
        borderRadius: '20px',
        backgroundColor: 'none',
        color: '#e84444',
        fontSize: '15px',
        fontWeight: 'bold',
        fontVariantNumeric: 'tabular-nums',
        whiteSpace: 'nowrap',
        ...style
      }}
    >
      <span>{mins}:{secs} 請於時限內完成付款綁定 </span>
    </div>
  )
}