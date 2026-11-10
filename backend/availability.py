"""
櫃位「某段時間能不能用」的判斷，首頁剩餘數、租借頁可選櫃位、建立訂單都共用這一段。

用法：放進 SQL 的 WHERE 或 SELECT 裡（lockers 的別名必須是 l），
並提供三個參數 :start、:end、:now（字串 'YYYY-MM-DD HH:MM:SS'）。
結果為 1（真）代表這格在 [:start, :end) 這段時間「不能用」。
"""

LOCKER_BLOCKED_SQL = """
(
    l.status = 'maintenance'                                   -- 1. 維修中
    OR EXISTS (
        SELECT 1 FROM reservations r
        WHERE r.locker_id = l.id
          AND (
                -- 2. 已付款／使用中的預約，時段有重疊
                (r.status IN ('paid', 'in_use')
                 AND r.start_time < :end AND r.end_time > :start)
                -- 3. 使用中但已超過結束時間（逾時未取）：取件或被移出前整格都不能用
             OR (r.status = 'in_use' AND r.end_time <= :now)
                -- 4. 待付款、還在 10 分鐘保留期內，時段有重疊
             OR (r.status = 'pending_payment' AND r.hold_expires_at > :now
                 AND r.start_time < :end AND r.end_time > :start)
          )
    )
)
"""
