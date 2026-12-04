import { useEffect } from 'react'
import Modal from './Modal'
import './NotificationCenter.css'

const fmtTime = (iso) => (iso || '').replace('T', ' ').slice(0, 16)

// 通知詳細內容:出現在畫面中央,樣式與 StationModal 相同(共用 Modal)
export default function NotificationDetailModal({ notification, onClose, onMarkRead, marking }) {
  useEffect(() => {
    if (!notification) return
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [notification, onClose])

  if (!notification) return null

  return (
    <Modal title="捷運置物櫃預約系統通知中心" onClose={onClose}>
      <span className="nd-tag">{notification.typeLabel || '系統通知'}</span>
      <h4 className="nd-title">{notification.title}</h4>
      <p className="nd-time">{fmtTime(notification.createdAt)}</p>
      <p className="nd-body">{notification.body}</p>

      {notification.read ? (
        <button className="station-rent-btn" onClick={onClose}>關閉</button>
      ) : (
        <button className="station-rent-btn" onClick={() => onMarkRead(notification)} disabled={marking}>
          {marking ? '處理中...' : '已讀'}
        </button>
      )}
    </Modal>
  )
}