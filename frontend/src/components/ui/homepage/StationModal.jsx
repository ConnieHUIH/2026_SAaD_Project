import Modal from '../Modal'
import { getAvailable, getStatus } from '../../../utils/lockers'
import './StationModal.css'

export default function StationModal({ station, onClose, onRent }) {
  const { name, address, totalLockers } = station
  const availableLockers = getAvailable(station)
  const { text: status, color: tagColor } = getStatus(station)
  const percent = Math.round((availableLockers / totalLockers) * 100)

  return (
    <Modal title={name} onClose={onClose}>
      <div className="station-info">
        <p className="station-address">📍 {address}</p>

        <div className="station-row">
          <span>目前狀態</span>
          <span className="station-tag" style={{ backgroundColor: tagColor }}>
            {status}
          </span>
        </div>

        <div className="station-row">
          <span>可用櫃位</span>
          <strong>{availableLockers} / {totalLockers}</strong>
        </div>

        {/* 剩餘櫃位比例條 */}
        <div className="station-bar">
          <div
            className="station-bar-fill"
            style={{ width: `${percent}%`, backgroundColor: tagColor }}
          />
        </div>
        <p className="station-percent">剩餘 {percent}%</p>

        {/* 預約按鈕:額滿時停用 */}
        <button
          className="station-rent-btn"
          onClick={onRent}
          disabled={availableLockers === 0}
        >
          {availableLockers > 0 ? '立即前往預約 ➔' : '該站點已滿櫃'}
        </button>
      </div>
    </Modal>
  )
}