import Modal from '../Modal'
import { getAvailable, getTotal, getLargeAvailable, getSmallAvailable, getStatus, getSizeStatus } from '../../../utils/lockers'
import './StationModal.css'

export default function StationModal({ station, onClose, onRent }) {
  const { name, address, line } = station
  const totalLockers = getTotal(station)
  const availableLockers = getAvailable(station)
  const { text: status, color: tagColor } = getStatus(station)
  const percent = Math.round((availableLockers / totalLockers) * 100)

  return (
    <Modal title={name} onClose={onClose}>
      <div className="station-info">
        <div className="station-address-line">
          <p>地址： {address}</p>
          <p>線路： {line}</p>
        </div>

        <div className="station-row">
          <span>目前狀態</span>
          <span className="station-tag" style={{ backgroundColor: tagColor }}>
            {status}
          </span>
        </div>

        <div className="station-row-status">
          <span>可用櫃位</span>
          <strong>{availableLockers} / {totalLockers}</strong>
        </div>

        <div className="station-row-status">
          <span>大型櫃剩餘</span>
  <strong style={{ color: getSizeStatus(station, 'large').color }}>
    {getLargeAvailable(station)}
  </strong>        </div>

        <div className="station-row-status">
          <span>小型櫃剩餘</span>
          <strong style={{ color: getSizeStatus(station, 'small').color }}>
            {getSmallAvailable(station)}
          </strong>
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
          {availableLockers > 0 ? '立即預約' : '已滿櫃'}
        </button>
      </div>
    </Modal>
  )
}