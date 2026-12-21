"""
預約流程 API：建立訂單 → 付款 → 開櫃寄物 → 開櫃取件（或取消）

組上決定的規則：
- 使用者自己選要哪一格櫃子（傳 lockerId）
- 下單後沒在保留時間內付款（預設 10 分鐘，管理者後台可調），訂單自動失效、櫃位釋出

資安規則：
- 下單、查詢、付款、取消、刪除紀錄都要登入，而且只能操作自己的訂單（管理者可以看全部）
  別人的訂單一律回「找不到這筆訂單」，不透露這個編號存不存在
- 訂單編號用隨機碼（例如 SAAD-20261123-K7Q2M9），沒辦法照順序猜出別人的編號
- 每人同時只能有 1 筆待付款（再下單會自動取消前一筆）；已付款、使用中最多 MAX_ACTIVE_RESERVATIONS 筆
- 同一個 IP 同時最多保留 MAX_PENDING_PER_IP 格待付款：擋「註冊一堆假帳號、每個帳號佔 1 格」
- 開櫃密碼錯太多次會暫時鎖住這筆訂單（見 throttle.py）
  開櫃是在櫃位現場操作，憑的是開櫃密碼，所以這支不需要登入
"""

import secrets
from datetime import datetime, timedelta
from typing import Optional

from fastapi import APIRouter, Header, HTTPException, Request
from pydantic import BaseModel

from auth import ensure_not_admin, ensure_not_suspended, require_user
from availability import LOCKER_BLOCKED_SQL
from db import get_connection
from rules import (MAX_ACTIVE_RESERVATIONS, MAX_PENDING_PER_IP, STATUS_TEXT,
                   billable_hours, calculate_amount, fmt, parse, to_iso, to_local_naive,
                   validate_booking_time, pickup_deadline)
from settings import get_settings
from throttle import clear_attempts, client_ip, ensure_not_locked, record_attempt

router = APIRouter(prefix="/api/reservations", tags=["預約"])

# 訂單編號隨機碼用的字元：去掉容易看錯的 0/O、1/I/L
ORDER_CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
ORDER_CODE_LENGTH = 6          # 31^6 ≈ 8.9 億種組合
MAX_ACCESS_CODE_LENGTH = 20    # 開櫃密碼是 6 位數，太長的輸入直接當錯誤

# -------------------------------------------------------------
# 前端送來的資料格式
# -------------------------------------------------------------

class CreateReservationBody(BaseModel):
    lockerId: int            # 使用者選的櫃位 id（從 /api/stations/{id}/lockers 取得）
    start: datetime          # 開始（寄物）時間
    end: datetime            # 結束（取件）時間
    agreeTerms: bool = False # 是否已勾選同意注意事項（嚴禁易腐、易燃及危險物品）


class PayBody(BaseModel):
    paymentMethod: str       # 付款方式代碼（從 /api/payment-methods 取得），例如 linePay


class UnlockBody(BaseModel):
    accessCode: str          # 開櫃密碼（付款後取得）

class CloseLockerBody(BaseModel): 
    operationId: int         #開櫃請求格式

# -------------------------------------------------------------
# 共用
# -------------------------------------------------------------

DETAIL_BASE_SQL = """
SELECT r.*, l.code AS locker_code, l.size, ls.name AS size_name, ls.price_per_hour,
       z.name AS zone_name, z.location AS zone_location,
       s.id AS station_id, s.name AS station_name
FROM reservations r
JOIN lockers l       ON l.id = r.locker_id
JOIN locker_sizes ls ON ls.size = l.size
JOIN zones z         ON z.id = l.zone_id
JOIN stations s      ON s.id = z.station_id
"""
DETAIL_SQL = DETAIL_BASE_SQL + "WHERE r.order_no = ?"


def now_dt():
    return datetime.now().replace(microsecond=0)


def expire_stale_holds(conn, now):
    """把超過 10 分鐘還沒付款的訂單標成 expired。"""
    conn.execute(
        "UPDATE reservations SET status = 'expired' "
        "WHERE status = 'pending_payment' AND hold_expires_at <= ?",
        (fmt(now),),
    )


def fetch_row(conn, order_no):
    row = conn.execute(DETAIL_SQL, (order_no,)).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="找不到這筆訂單")
    return row


def fetch_own_row(conn, order_no, user):
    """
    查訂單，但只能查自己的（管理者可以查全部）。
    別人的訂單也回 404「找不到」，不回 403「不是你的」：才不會讓人知道這個編號確實存在。
    """
    row = conn.execute(DETAIL_SQL, (order_no,)).fetchone()
    if row is None or (row["user_id"] != user["id"] and user["role"] != "admin"):
        raise HTTPException(status_code=404, detail="找不到這筆訂單")
    return row


def new_order_no(conn, now):
    """產生訂單編號：SAAD-日期-6 碼隨機碼，例如 SAAD-20261123-K7Q2M9（萬一重複就再抽一次）。"""
    while True:
        code = "".join(secrets.choice(ORDER_CODE_CHARS) for _ in range(ORDER_CODE_LENGTH))
        order_no = f"SAAD-{now:%Y%m%d}-{code}"
        if conn.execute("SELECT 1 FROM reservations WHERE order_no = ?", (order_no,)).fetchone() is None:
            return order_no


def effective_status(row, now):
    """
    資料庫存的狀態 + 現在時間 → 給使用者看的狀態。
    - 已付款、但預約時段結束都沒來寄物 → missed（逾期未使用）：歸到歷史紀錄、櫃位釋出、不能取消
    - 待付款、超過 10 分鐘保留期限 → expired（逾時未付款）
      資料庫裡要等下一次有人寫入（下單、付款…）才會真的改成 expired，查詢時先依時間判斷，
      這樣查詢就不用拿寫入鎖（見 run_read）
    （不另外寫回資料庫；首頁空位的計算本來就不會把這兩種訂單算進去）
    """
    if row["status"] == "paid" and parse(row["end_time"]) <= now:
        return "missed"
    if row["status"] == "pending_payment" and parse(row["hold_expires_at"]) <= now:
        return "expired" 
    return row["status"]


def to_detail(row):
    """資料庫的一筆訂單 → API 回傳格式。"""
    start, end = parse(row["start_time"]), parse(row["end_time"])
    now = now_dt()
    status = effective_status(row, now)
    show_code = status in ("paid", "in_use")   # 密碼只在可以開櫃時回傳
    return {
        "orderNo": row["order_no"],
        "status": status,
        "statusText": STATUS_TEXT[status],
        # 使用中但已超過結束時間（東西還在櫃子裡）：留在進行中，前端提醒盡快取件
        "overdue": row["status"] == "in_use" and pickup_deadline(end) <= now,
        "station": {"id": row["station_id"], "name": row["station_name"]},
        "zone": {"name": row["zone_name"], "location": row["zone_location"]},
        "locker": {"id": row["locker_id"], "code": row["locker_code"],
                   "size": row["size"], "sizeName": row["size_name"]},
        "start": to_iso(row["start_time"]),
        "end": to_iso(row["end_time"]),
        "billableHours": billable_hours(start, end),
        "pricePerHour": row["price_per_hour"],
        "amount": row["amount"],
        "extraAmount": row["extra_amount"],
        "holdExpiresAt": to_iso(row["hold_expires_at"]) if status == "pending_payment" else None,
        "paymentMethod": row["payment_method"],
        "paidAt": to_iso(row["paid_at"]),
        "accessCode": row["access_code"] if show_code else None,
        "depositedAt": to_iso(row["deposited_at"]),
        "pickedUpAt": to_iso(row["picked_up_at"]),
        "createdAt": to_iso(row["created_at"]),
    }


def run_read(work):
    """
    只查詢、不改資料的 API 用：不拿寫入鎖，所以很多人同時看「預約查看」也不會卡住下單。
    （以前查詢也用 run_write，人一多大家都在排同一把鎖，等太久就回 500）
    """
    conn = get_connection()
    try:
        return work(conn, now_dt())
    finally:
        conn.close()


def run_write(work):
    """
    在一個「寫入鎖定」的交易裡執行 work(conn, now)，成功就 commit，出錯就 rollback。
    BEGIN IMMEDIATE 讓同一時間只有一個請求在改資料，避免兩個人同時訂到同一格。
    """
    conn = get_connection()
    try:
        conn.execute("BEGIN IMMEDIATE")
        now = now_dt()
        expire_stale_holds(conn, now)
        result = work(conn, now)
        conn.commit()
        return result
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


# -------------------------------------------------------------
# API
# -------------------------------------------------------------

@router.post("", status_code=201)
def create_reservation(body: CreateReservationBody, request: Request,
                       authorization: Optional[str] = Header(None)):
    """
    建立訂單（租借頁「選好櫃子」）。成功後狀態是待付款，櫃位保留 10 分鐘。
    要登入（Authorization: Bearer <token>），訂單記在登入的人名下；管理者帳號不能預約（403）。
    同一個人前一筆還沒付款的訂單會自動取消（每人同時只能保留 1 格等付款）。
    同一個 IP 同時最多保留 MAX_PENDING_PER_IP 格待付款。
    """
    ip = client_ip(request)
    if not body.agreeTerms:
        raise HTTPException(status_code=400,
                            detail="請先同意置物櫃使用注意事項（嚴禁寄放易腐、易燃及任何危險物品）")
    start = to_local_naive(body.start).replace(microsecond=0)
    end = to_local_naive(body.end).replace(microsecond=0)

    def work(conn, now):
        user = require_user(conn, authorization)   # 沒登入或 token 失效回 401
        ensure_not_admin(user)                      # 管理者帳號不能預約（回 403）
        ensure_not_suspended(conn, user)            # 被停權的會員不能預約
        settings = get_settings(conn)               # 後台可以改的參數：付款保留時間、單次上限
        hold_minutes = settings["payment_hold_minutes"]
        locker = conn.execute("""
            SELECT l.id, l.status, ls.price_per_hour, s.service_start, s.service_end
            FROM lockers l
            JOIN locker_sizes ls ON ls.size = l.size
            JOIN zones z         ON z.id = l.zone_id
            JOIN stations s      ON s.id = z.station_id
            WHERE l.id = ?""", (body.lockerId,)).fetchone()
        if locker is None:
            raise HTTPException(status_code=404, detail="找不到這個櫃位")
        if locker["status"] == "maintenance":
            raise HTTPException(status_code=409, detail="這格櫃位維修中，請選其他櫃位")

        errors = validate_booking_time(start, end, locker["service_start"], locker["service_end"], now,
                                       max_hours=settings["max_booking_hours"])
        if errors:
            raise HTTPException(status_code=400, detail="；".join(errors))

        # 已付款（還沒結束）、使用中的預約有上限
        active = conn.execute("""
            SELECT COUNT(*) FROM reservations
            WHERE user_id = ? AND ((status = 'paid' AND end_time > ?) OR status = 'in_use')""",
            (user["id"], fmt(now))).fetchone()[0]
        if active >= MAX_ACTIVE_RESERVATIONS:
            raise HTTPException(status_code=409,
                                detail=f"同時最多只能有 {MAX_ACTIVE_RESERVATIONS} 筆已付款或使用中的預約，"
                                       "請等其中一筆結束或取消後再預約")

        # 取消自己前一筆還沒付款的訂單：每人同時只保留 1 格等付款，避免有人一直下單佔櫃位。
        # 放在檢查櫃位之前，使用者回上一頁重選同一格時才不會被自己的舊訂單擋住；
        # 後面如果檢查失敗，整個交易會 rollback，舊訂單也會還原
        conn.execute("UPDATE reservations SET status = 'cancelled' "
                     "WHERE user_id = ? AND status = 'pending_payment'", (user["id"],))

        # 已經不是待付款的訂單（付款、取消、逾時了）不用再記 IP：清掉，IP 也算個人資料
        conn.execute("""
            DELETE FROM reservation_sources WHERE reservation_id NOT IN
                (SELECT id FROM reservations WHERE status = 'pending_payment')""")
        # 同一個 IP 保留中的待付款（不管是哪個帳號下的）
        pending_from_ip = conn.execute("""
            SELECT COUNT(*) FROM reservations r
            JOIN reservation_sources src ON src.reservation_id = r.id
            WHERE r.status = 'pending_payment' AND r.hold_expires_at > ? AND src.ip = ?""",
            (fmt(now), ip)).fetchone()[0]
        if pending_from_ip >= MAX_PENDING_PER_IP:
            raise HTTPException(status_code=429,
                                detail=f"這個網路目前已有 {pending_from_ip} 筆待付款的預約，"
                                       f"請先完成付款，或等 {hold_minutes} 分鐘內未付款的訂單自動釋出後再試")

        blocked = conn.execute(
            f"SELECT {LOCKER_BLOCKED_SQL} AS blocked FROM lockers l WHERE l.id = :locker_id",
            {"locker_id": body.lockerId, "start": fmt(start), "end": fmt(end), "now": fmt(now)},
        ).fetchone()["blocked"]
        if blocked:
            raise HTTPException(status_code=409, detail="這格在你選的時段已被預約，請選其他櫃位或時段")

        order_no = new_order_no(conn, now)

        reservation_id = conn.execute("""
            INSERT INTO reservations
                (order_no, user_id, locker_id, start_time, end_time, amount,
                 status, hold_expires_at, created_at)
            VALUES (?, ?, ?, ?, ?, ?, 'pending_payment', ?, ?)""",
            (order_no, user["id"], body.lockerId, fmt(start), fmt(end),
             calculate_amount(locker["price_per_hour"], start, end),
             fmt(now + timedelta(minutes=hold_minutes)), fmt(now))).lastrowid
        conn.execute("INSERT INTO reservation_sources (reservation_id, ip) VALUES (?, ?)",
                     (reservation_id, ip))
        return to_detail(fetch_row(conn, order_no))

    return run_write(work)


@router.get("/mine")
def list_my_reservations(authorization: Optional[str] = Header(None)):
    """我的預約（預約查看頁）：目前登入者的所有訂單，新的在前面。要登入。"""
    def work(conn, now):
        user = require_user(conn, authorization)
        rows = conn.execute(DETAIL_BASE_SQL + "WHERE r.user_id = ? AND r.hidden_by_user = 0 ORDER BY r.created_at DESC, r.id DESC",
                            (user["id"],)).fetchall()
        return [to_detail(row) for row in rows]

    return run_read(work)

@router.get("/notifications/locker-open")
def get_open_locker_notifications(
    authorization: Optional[str] = Header(None)
):
    """
    查詢目前使用者尚未關閉的櫃門操作。
    供 HardwareDemo 與 NotificationCenter 使用。
    """

    def work(conn, now):

        user = require_user(conn, authorization)

        rows = conn.execute("""
            SELECT
                op.id AS operation_id,
                op.action,
                op.opened_at,

                r.order_no,
                r.status AS reservation_status,

                l.code AS locker_code,

                z.name AS zone_name,
                s.name AS station_name

            FROM locker_operations op

            JOIN reservations r ON r.id = op.reservation_id
            JOIN lockers l ON l.id = r.locker_id
            JOIN zones z ON z.id = l.zone_id
            JOIN stations s ON s.id = z.station_id

            WHERE r.user_id = ?
              AND op.status = 'open'

            ORDER BY op.opened_at ASC
        """, (user["id"],)).fetchall()

        return [
            {
                "operationId": row["operation_id"],
                "orderNo": row["order_no"],
                "action": row["action"],
                "actionLabel": {"deposit": "寄物", "pickup": "取件", "staff_open": "站務開櫃"}.get(row["action"], "開櫃"),
                "lockerCode": row["locker_code"],
                "zoneName": row["zone_name"],
                "stationName": row["station_name"],
                "openedAt": to_iso(row["opened_at"]),
            }
            for row in rows
        ]

    return run_read(work)

@router.get("/{order_no}")
def get_reservation(order_no: str, authorization: Optional[str] = Header(None)):
    """查詢訂單（憑證頁、付款頁、確認頁）。要登入，只能查自己的訂單。"""
    def work(conn, now):
        user = require_user(conn, authorization)
        return to_detail(fetch_own_row(conn, order_no, user))

    return run_read(work)


@router.post("/{order_no}/pay")
def pay_reservation(order_no: str, body: PayBody, authorization: Optional[str] = Header(None)):
    """模擬付款（付款頁）。要登入，只能付自己的訂單。成功後狀態是已付款，並產生 6 位數開櫃密碼。"""
    def work(conn, now):
        user = require_user(conn, authorization)
        row = fetch_own_row(conn, order_no, user)
        ensure_not_suspended(conn, user)
        if row["status"] == "expired":
            raise HTTPException(status_code=409, detail="訂單已超過付款保留時間而失效，請重新預約")
        if row["status"] != "pending_payment":
            raise HTTPException(status_code=409,
                                detail=f"這筆訂單目前是「{STATUS_TEXT[row['status']]}」，不能付款")
        # 管理者在你付款前把這格設成維修中：不能再付款（設成維修時也會把待付款訂單取消，這裡是最後一道防線）
        locker_status = conn.execute("SELECT status FROM lockers WHERE id = ?", (row["locker_id"],)).fetchone()
        if locker_status is None or locker_status["status"] == "maintenance":
            raise HTTPException(status_code=409, detail="這格櫃位剛進入維修，無法付款，請回上一頁重新選擇其他櫃位")
        method = conn.execute(
            "SELECT code FROM payment_methods WHERE code = ? AND enabled = 1", (body.paymentMethod,)
        ).fetchone()
        if method is None:
            raise HTTPException(status_code=400, detail="不支援這個付款方式")

        conn.execute("""
            UPDATE reservations
            SET status = 'paid', payment_method = ?, paid_at = ?, access_code = ?
            WHERE order_no = ?""",
            (body.paymentMethod, fmt(now), f"{secrets.randbelow(10**6):06d}", order_no))
        return to_detail(fetch_row(conn, order_no))

    return run_write(work)


@router.post("/{order_no}/unlock")
def unlock_locker(order_no: str, body: UnlockBody):
    """
    模擬開櫃（開櫃模擬頁）。
    - 已付款 → 第一次掃描、建立 deposit 操作紀錄，按下關櫃後才變成 使用中（只能在預約時段內）
    - 使用中 → 第二次掃描、建立 pickup 操作紀錄，按下關櫃後才變成 已取件，密碼失效；超過結束時間會加收費用
     掃描 QR Code 本身不會改變訂單狀態。
    在櫃位現場操作，憑開櫃密碼開櫃，不需要登入；同一筆訂單密碼錯 5 次會暫停開櫃 15 分鐘。
    """
    def work(conn, now):
        row = fetch_row(conn, order_no)
        if row["status"] not in ("paid", "in_use"):
            raise HTTPException(status_code=409,
                                detail=f"密碼已失效（訂單狀態：{STATUS_TEXT[row['status']]}）")
        ensure_not_locked(conn, "unlock", order_no, now, "開櫃密碼錯誤次數過多，這筆訂單暫停開櫃")

        code = body.accessCode
        # 用 bytes 比對：字串裡有中文等非英數字時，compare_digest 會出錯
        if len(code) > MAX_ACCESS_CODE_LENGTH or not secrets.compare_digest(
                code.encode("utf-8"), (row["access_code"] or "").encode("utf-8")):
            left = record_attempt(conn, "unlock", order_no, now)
            conn.commit()   # 先存下失敗次數，下一行回錯誤時才不會被 rollback 掉
            if left:
                raise HTTPException(status_code=403, detail=f"開櫃密碼錯誤（還可以再試 {left} 次）")
            raise HTTPException(status_code=403, detail="開櫃密碼錯誤次數過多，這筆訂單暫停開櫃 15 分鐘")
        clear_attempts(conn, "unlock", order_no)

        # -------------------------------------------------
        # 先檢查是否已有尚未關閉的櫃門操作
        # -------------------------------------------------
        existing = conn.execute("""
            SELECT id, action
            FROM locker_operations
            WHERE reservation_id = ?
              AND status = 'open'
        """, (row["id"],)).fetchone()

        # 同一個操作重複掃描，不建立第二筆紀錄
        if existing:
            return {
                "action": existing["action"],
                "operationId": existing["id"],
                "message": "櫃門尚未關閉，請先完成關櫃操作。",
                "reservation": to_detail(row)
            }
        start = parse(row["start_time"])
        end = parse(row["end_time"])

        if row["status"] == "paid":
            if now < start:
                raise HTTPException(status_code=400,
                                    detail=f"還沒到預約時間，{start:%m/%d %H:%M} 起才能開櫃")
            if now >= end:
                raise HTTPException(status_code=400, detail="預約時段已過，無法開櫃寄物")
            # 同一格前一位使用者逾時沒取物（訂單還是使用中）：櫃子裡還有別人的東西，不能開櫃。
            # 站務人員會在後台幫你延長租期，或換一格空櫃位
            occupied = conn.execute(
                "SELECT 1 FROM reservations WHERE locker_id = ? AND id != ? AND status = 'in_use'",
                (row["locker_id"], row["id"])).fetchone()
            if occupied:
                raise HTTPException(status_code=409,
                                    detail="這格櫃位上一位使用者還沒取出物品，暫時無法開櫃。"
                                           "請洽站務人員，站務會為您延長租期或更換空櫃位。")
            action = "deposit"
            message = "櫃門已開啟，請放入物品並關上櫃門。"
        else:
            action = "pickup"
            message = "櫃門已開啟，請取出物品並關上櫃門。"
            # 預覽逾時費,讓使用者開門時就知道(實際扣款在關櫃時)
            extra = calculate_amount(row["price_per_hour"], end, now) if now > end else 0
            if extra:
                message += f"（已逾時，取件將加收 {extra} 元）"

        cursor = conn.execute("""
            INSERT INTO locker_operations (reservation_id, action, status, opened_at)
            VALUES (?, ?, 'open', ?)""", (row["id"], action, fmt(now)))

        return {"action": action, "operationId": cursor.lastrowid, "message": message,
                "reservation": to_detail(row)}

    return run_write(work)

@router.post("/{order_no}/close-locker")
def close_locker(
    order_no: str,
    body: CloseLockerBody,
    authorization: Optional[str] = Header(None)
):
    """
    模擬實體櫃門關閉。
    deposit：
        paid → in_use
    pickup：
        in_use → completed
        同時計算逾期費用。
    """
    def work(conn, now):
        user = require_user(conn, authorization)
        row = fetch_own_row(conn, order_no, user)

        operation = conn.execute("""
            SELECT *
            FROM locker_operations
            WHERE id = ?
              AND reservation_id = ?
        """, (
            body.operationId,
            row["id"]
        )).fetchone()

        if operation is None:
            raise HTTPException(
                status_code=404,
                detail="找不到這次櫃門操作紀錄"
            )

        # 防止重複點擊關櫃按鈕
        if operation["status"] == "closed":
            return {
                "ok": True,
                "alreadyClosed": True,
                "reservation": to_detail(row)
            }

        action = operation["action"]
        extra = 0
        # -------------------------------------------------
        # 第一次：寄物完成
        # -------------------------------------------------
        if action == "deposit":
            if row["status"] != "paid":
                raise HTTPException(
                    status_code=409,
                    detail="目前訂單狀態不允許完成寄物"
                )
            conn.execute("""
                UPDATE reservations
                SET status = 'in_use',
                    deposited_at = ?
                WHERE order_no = ?
            """, (
                fmt(now),
                order_no
            ))

            message = "櫃門已關閉，寄物完成。"
        # -------------------------------------------------
        # 第二次：取件完成
        # -------------------------------------------------
        elif action == "pickup":
            if row["status"] != "in_use":
                raise HTTPException(
                    status_code=409,
                    detail="目前訂單狀態不允許完成取件"
                )
            end = parse(row["end_time"])
            deadline = pickup_deadline(end)
            # 超過結束時間 + 1 分鐘才計算逾期費用
            if now > deadline:
                extra = calculate_amount(
                    row["price_per_hour"],
                    deadline,
                    now
                )
            conn.execute("""
                UPDATE reservations
                SET status = 'completed',
                    picked_up_at = ?,
                    extra_amount = ?
                WHERE order_no = ?
            """, (
                fmt(now),
                extra,
                order_no
            ))
            message = "櫃門已關閉，取件完成。"
            if extra:
                message += f"（逾時加收 NT$ {extra}）"
        # -------------------------------------------------
        # 站務強制開櫃：只是把門關上，不改訂單狀態、不計費
        # -------------------------------------------------
        elif action == "staff_open":
            message = "櫃門已關閉。"
        # -------------------------------------------------
        # 更新櫃門操作紀錄
        # -------------------------------------------------
        conn.execute("""
            UPDATE locker_operations
            SET status = 'closed',
                closed_at = ?,
                extra_amount = ?
            WHERE id = ?
        """, (
            fmt(now),
            extra,
            body.operationId
        ))
        updated = fetch_row(conn, order_no)

        return {
            "ok": True,
            "action": action,
            "message": message,
            "extraAmount": extra,
            "reservation": to_detail(updated)
        }

    return run_write(work)

@router.post("/{order_no}/cancel")
def cancel_reservation(order_no: str, authorization: Optional[str] = Header(None)):
    """取消訂單（還沒放入物品前才能取消），櫃位立即釋出。要登入，只能取消自己的訂單。"""
    def work(conn, now):
        user = require_user(conn, authorization)
        row = fetch_own_row(conn, order_no, user)
        if row["status"] == "in_use":
            raise HTTPException(status_code=409, detail="已經放入物品，請先開櫃取件")
        if effective_status(row, now) == "missed":
            raise HTTPException(status_code=409, detail="預約時段已結束，不能取消")
        if row["status"] not in ("pending_payment", "paid"):
            raise HTTPException(status_code=409,
                                detail=f"這筆訂單目前是「{STATUS_TEXT[row['status']]}」，不能取消")
        conn.execute("UPDATE reservations SET status = 'cancelled' WHERE order_no = ?", (order_no,))
        return to_detail(fetch_row(conn, order_no))

    return run_write(work)


@router.delete("/{order_no}")
def hide_reservation(order_no: str, authorization: Optional[str] = Header(None)):
    """使用者刪除紀錄:只隱藏於使用者畫面,不真的刪除資料。只有逾時未付款、已取消可刪。"""
    def work(conn, now):
        user = require_user(conn, authorization)
        row = fetch_own_row(conn, order_no, user)   # 別人的訂單回 404
        if row["status"] not in ("expired", "cancelled"):
            raise HTTPException(status_code=409, detail="這筆訂單不能刪除")
        conn.execute("UPDATE reservations SET hidden_by_user = 1 WHERE order_no = ?", (order_no,))
        return {"ok": True}
    return run_write(work)
