"""
預約流程 API：建立訂單 → 付款 → 開櫃寄物 → 開櫃取件（或取消）

組上決定的規則：
- 使用者自己選要哪一格櫃子（傳 lockerId）
- 下單後 10 分鐘內沒付款，訂單自動失效、櫃位釋出
- 有帶登入 token 就記在登入的人名下；沒帶的話先記在「示範使用者」名下（過渡期，前端都接上登入後可改成必須登入）
"""

import secrets
from datetime import datetime, timedelta
from typing import Optional

from fastapi import APIRouter, Header, HTTPException
from pydantic import BaseModel

from auth import find_user_by_token, require_user
from availability import LOCKER_BLOCKED_SQL
from db import get_connection
from rules import (PAYMENT_HOLD_MINUTES, STATUS_TEXT, billable_hours, calculate_amount,
                   fmt, parse, to_iso, to_local_naive, validate_booking_time)

router = APIRouter(prefix="/api/reservations", tags=["預約"])

DEMO_USER_EMAIL = "demo@example.com"   # 沒登入時，訂單記在這個帳號名下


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


def effective_status(row, now):
    """
    資料庫存的狀態 + 現在時間 → 給使用者看的狀態。
    已付款、但預約時段結束都沒來寄物 → missed（逾期未使用）：歸到歷史紀錄、櫃位釋出、不能取消。
    （不另外寫回資料庫，避免改資料表結構；首頁空位的計算本來就不會把這種訂單算進去）
    """
    if row["status"] == "paid" and parse(row["end_time"]) <= now:
        return "missed"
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
        "overdue": row["status"] == "in_use" and end <= now,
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
        "holdExpiresAt": to_iso(row["hold_expires_at"]) if row["status"] == "pending_payment" else None,
        "paymentMethod": row["payment_method"],
        "paidAt": to_iso(row["paid_at"]),
        "accessCode": row["access_code"] if show_code else None,
        "depositedAt": to_iso(row["deposited_at"]),
        "pickedUpAt": to_iso(row["picked_up_at"]),
        "createdAt": to_iso(row["created_at"]),
    }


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
def create_reservation(body: CreateReservationBody, authorization: Optional[str] = Header(None)):
    """
    建立訂單（租借頁「選好櫃子」）。成功後狀態是待付款，櫃位保留 10 分鐘。
    有帶 Authorization: Bearer <token> 就記在登入的人名下。
    """
    if not body.agreeTerms:
        raise HTTPException(status_code=400,
                            detail="請先同意置物櫃使用注意事項（嚴禁寄放易腐、易燃及任何危險物品）")
    start = to_local_naive(body.start).replace(microsecond=0)
    end = to_local_naive(body.end).replace(microsecond=0)

    def work(conn, now):
        current_user = find_user_by_token(conn, authorization)   # token 無效會直接回 401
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

        errors = validate_booking_time(start, end, locker["service_start"], locker["service_end"], now)
        if errors:
            raise HTTPException(status_code=400, detail="；".join(errors))

        blocked = conn.execute(
            f"SELECT {LOCKER_BLOCKED_SQL} AS blocked FROM lockers l WHERE l.id = :locker_id",
            {"locker_id": body.lockerId, "start": fmt(start), "end": fmt(end), "now": fmt(now)},
        ).fetchone()["blocked"]
        if blocked:
            raise HTTPException(status_code=409, detail="這格在你選的時段已被預約，請選其他櫃位或時段")

        if current_user is not None:
            user_id = current_user["id"]
        else:
            user_id = conn.execute("SELECT id FROM users WHERE email = ?", (DEMO_USER_EMAIL,)).fetchone()["id"]
        next_id = conn.execute("SELECT COALESCE(MAX(id), 0) + 1 FROM reservations").fetchone()[0]
        order_no = f"SAAD-{now:%Y%m%d}-{next_id:05d}"

        conn.execute("""
            INSERT INTO reservations
                (order_no, user_id, locker_id, start_time, end_time, amount,
                 status, hold_expires_at, created_at)
            VALUES (?, ?, ?, ?, ?, ?, 'pending_payment', ?, ?)""",
            (order_no, user_id, body.lockerId, fmt(start), fmt(end),
             calculate_amount(locker["price_per_hour"], start, end),
             fmt(now + timedelta(minutes=PAYMENT_HOLD_MINUTES)), fmt(now)))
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

    return run_write(work)


@router.get("/{order_no}")
def get_reservation(order_no: str):
    """查詢訂單（憑證頁、付款頁、確認頁）。"""
    return run_write(lambda conn, now: to_detail(fetch_row(conn, order_no)))


@router.post("/{order_no}/pay")
def pay_reservation(order_no: str, body: PayBody):
    """模擬付款（付款頁）。成功後狀態是已付款，並產生 6 位數開櫃密碼。"""
    def work(conn, now):
        row = fetch_row(conn, order_no)
        if row["status"] == "expired":
            raise HTTPException(status_code=409,
                                detail=f"訂單已超過 {PAYMENT_HOLD_MINUTES} 分鐘未付款而失效，請重新預約")
        if row["status"] != "pending_payment":
            raise HTTPException(status_code=409,
                                detail=f"這筆訂單目前是「{STATUS_TEXT[row['status']]}」，不能付款")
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
    - 已付款 → 第一次開櫃：放入物品，狀態變成使用中（只能在預約時段內）
    - 使用中 → 第二次開櫃：取出物品，狀態變成已取件，密碼失效；超過結束時間會加收費用
    """
    def work(conn, now):
        row = fetch_row(conn, order_no)
        if row["status"] not in ("paid", "in_use"):
            raise HTTPException(status_code=409,
                                detail=f"密碼已失效（訂單狀態：{STATUS_TEXT[row['status']]}）")
        if not secrets.compare_digest(body.accessCode, row["access_code"] or ""):
            raise HTTPException(status_code=403, detail="開櫃密碼錯誤")

        start, end = parse(row["start_time"]), parse(row["end_time"])
        if row["status"] == "paid":
            if now < start:
                raise HTTPException(status_code=400,
                                    detail=f"還沒到預約時間，{start:%m/%d %H:%M} 起才能開櫃")
            if now >= end:
                raise HTTPException(status_code=400, detail="預約時段已過，無法開櫃寄物")
            conn.execute("UPDATE reservations SET status = 'in_use', deposited_at = ? WHERE order_no = ?",
                         (fmt(now), order_no))
            action = "deposit"
            message = "櫃門已開啟，請放入物品並關上櫃門。取件時請再輸入同一組密碼。"
        else:
            extra = calculate_amount(row["price_per_hour"], end, now) if now > end else 0
            conn.execute("""
                UPDATE reservations SET status = 'completed', picked_up_at = ?, extra_amount = ?
                WHERE order_no = ?""", (fmt(now), extra, order_no))
            action = "pickup"
            message = "櫃門已開啟，請取出物品。密碼已失效，感謝使用！"
            if extra:
                message += f"（逾時取件，加收 {extra} 元）"

        return {"action": action, "message": message,
                "reservation": to_detail(fetch_row(conn, order_no))}

    return run_write(work)


@router.post("/{order_no}/cancel")
def cancel_reservation(order_no: str):
    """取消訂單（還沒放入物品前才能取消），櫃位立即釋出。"""
    def work(conn, now):
        row = fetch_row(conn, order_no)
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
        row = fetch_row(conn, order_no)
        if row["user_id"] != user["id"]:
            raise HTTPException(status_code=403, detail="這不是你的訂單")
        if row["status"] not in ("expired", "cancelled"):
            raise HTTPException(status_code=409, detail="這筆訂單不能刪除")
        conn.execute("UPDATE reservations SET hidden_by_user = 1 WHERE order_no = ?", (order_no,))
        return {"ok": True}
    return run_write(work)
