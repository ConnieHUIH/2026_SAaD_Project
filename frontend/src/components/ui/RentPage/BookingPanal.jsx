export default function BookingPanel({ top, selectedLocker, onConfirm }) {
  return (
    <aside className="border-demo" style={{ position: 'sticky', top: `${top}px`, minHeight: '320px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
      {selectedLocker ? (
        <p>已選:{selectedLocker.zone}・{selectedLocker.size === 'large' ? '大' : '小'}型櫃<br />{selectedLocker.id}</p>
      ) : (
        <p>⬅
        請先選擇櫃位</p>
      )}
      <button disabled={!selectedLocker} style={{ height: '40px', fontSize: '16px' }} onClick={onConfirm}>
        確認預訂
      </button>
    </aside>
  )
}