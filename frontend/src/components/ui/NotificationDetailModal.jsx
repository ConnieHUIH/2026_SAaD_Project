import { useEffect } from "react";

const TYPE_LABEL_NOTIFY {
    upcoming: '即將到來的租借',
    payment: '扣款通知',
    overdue: '逾期扣款提醒',
}

export default function NotificationDetailModal({notification, onclose, onActionClick}) {
    useEffect (() => {
        if (!notification) return
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') onClose?.()
        }
        window.addEventListener('keydown', handleKeyDown)
        return () => window.removeEventListener('keydown', handleKeyDown)
    }, [notification, onClose])
    
    if (!notification) return null

    const tageText = notification.typeLabel || TYPE_LABEL_NOTIFY[notification.type] || '系統通知'
}