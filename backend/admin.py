"""
管理者後台 API（/api/admin/...）

- 全部都要用管理者帳號登入（users.role = 'admin'）：沒登入回 401、不是管理者回 403
- 回傳格式跟前端管理者後台原本的示範資料（mockData.js）一樣，畫面不用大改
- 每個會改資料的操作都記在 admin_logs（誰、什麼時候、做了什麼），可以用 GET /api/admin/logs 查

| 分頁       | 查詢                    | 操作 |
|------------|-------------------------|------|
| 櫃位監控   | GET /lockers            | 切換維修、緊急開櫃（只記錄）、移出保管 |
| 預約訂單   | GET /orders             | 取消訂單 |
| 逾期保管   | GET /storage            | 移出保管（從櫃位）、旅客領回結案 |
| 會員管理   | GET /users              | 切換管理者權限、停權／恢復 |
| 系統設定   | GET /settings           | PUT /settings 儲存 |
"""

import math
from datetime import timedelta
from typing import Optional

from fastapi import APIRouter, Body, Header, HTTPException, Query
from pydantic import BaseModel

from auth import require_admin, user_status
from reservations import effective_status, run_read, run_write
from rules import STATUS_TEXT, calculate_amount, fmt, parse, pickup_deadline
from settings import PRICE_RANGE, check_value, get_prices, get_settings, save_settings

router = APIRouter(prefix="/api/admin", tags=["管理者後台"])

MAX_ORDERS = 2000   # 訂單列表最多回傳幾筆


# -------------------------------------------------------------
# 前端送來的資料格式
# -------------------------------------------------------------

class MaintenanceBody(BaseModel):
    maintenance: bool              # true = 設為維修中；false = 解除維修
    note: Optional[str] = None     # 維修原因


class EmergencyUnlockBody(BaseModel):
    reason: str
    operatorName: str


class MoveToStorageBody(BaseModel):
    sealNo: str
    itemDescription: str
    inspectorName: str


class ClaimBody(BaseModel):
    remark: str


class UserPatchBody(BaseModel):
    role: Optional[str] = None     # 'admin' | 'user'
    status: Optional[str] = None   # 'active' | 'suspended'


# -------------------------------------------------------------
# 共用
# -------------------------------------------------------------

def short(text):
    """'2026-11-24 15:30:00' → '2026-11-24 15:30'（畫面顯示用）。"""
    return text[:16] if text else None


def whole_hours(start, end):
    return max(0, int((end - start).total_seconds() // 3600))


def storage_days(moved_at, until):
    """保管天數：不滿一天以一天計。"""
    return max(0, math.ceil((until - moved_at).total_seconds() / 86400))


def clean(text, field, max_len, required=True):
    text = (text or "").strip()
    if required and not text:
        raise HTTPException(status_code=400, detail=f"請填寫{field}")
    if len(text) > max_len:
        raise HTTPException(status_code=400, detail=f"{field}最多 {max_len} 個字")
    return text


def log(conn, admin, now, action, target, detail=""):
    conn.execute("INSERT INTO admin_logs (at, admin_id, action, target, detail) VALUES (?, ?, ?, ?, ?)",
                 (fmt(now), admin["id"], action, target, detail))


# -------------------------------------------------------------
# 櫃位監控
# -------------------------------------------------------------

LOCKERS_SQL = """
SELECT l.id, l.code, l.size, l.status AS locker_status,
       z.name AS zone_name, z.station_id, s.name AS station_name
FROM lockers l
JOIN zones z    ON z.id = l.zone_id
JOIN stations s ON s.id = z.station_id
ORDER BY s.sort_order, z.sort_order, l.size, l.code
"""

# 現在佔用各櫃位的訂單：使用中（含逾時未取），或時段包含現在的已付款／保留中待付款
CURRENT_SQL = """
SELECT r.id, r.order_no, r.locker_id, r.status, r.start_time, r.end_time, r.deposited_at,
       u.name AS user_name, u.phone AS user_phone
FROM reservations r
JOIN users u ON u.id = r.user_id
WHERE r.status IN ('pending_payment', 'paid', 'in_use')
  AND (r.status = 'in_use'
       OR (r.start_time <= :now AND r.end_time > :now
           AND (r.status = 'paid' OR r.hold_expires_at > :now)))
"""
OCCUPY_RANK = {"in_use": 0, "paid": 1, "pending_payment": 2}


def locker_rows(conn, now, settings):
    current = {}
    for r in conn.execute(CURRENT_SQL, {"now": fmt(now)}):
        best = current.get(r["locker_id"])
        if best is None or OCCUPY_RANK[r["status"]] < OCCUPY_RANK[best["status"]]:
            current[r["locker_id"]] = r
    notes = {row["target"]: row["detail"] for row in conn.execute(
        "SELECT target, detail FROM admin_logs WHERE action = 'locker_maintenance_on' ORDER BY id")}
    threshold = settings["auto_move_threshold_hours"]

    lockers = []
    for l in conn.execute(LOCKERS_SQL):
        item = {
            "id": l["id"], "stationId": l["station_id"], "stationName": l["station_name"],
            "zone": l["zone_name"], "code": l["code"], "size": l["size"], "status": "available",
            "currentUser": None, "userPhone": None, "orderNo": None, "startTime": None, "endTime": None,
            "overdueHours": 0, "storedHours": 0, "canMoveToStorage": False, "note": None,
        }
        r = current.get(l["id"])
        if r is not None:
            start, end = parse(r["start_time"]), parse(r["end_time"])
            item.update(currentUser=r["user_name"], userPhone=r["user_phone"], orderNo=r["order_no"],
                        startTime=short(r["start_time"]), endTime=short(r["end_time"]))
            if r["status"] == "in_use":
                stored = whole_hours(parse(r["deposited_at"] or r["start_time"]), now)
                item["storedHours"] = stored
                deadline = pickup_deadline(end)
                if now > deadline:
                    item.update(status="overdue", overdueHours=whole_hours(deadline, now),
                                canMoveToStorage=stored >= threshold)
                else:
                    item["status"] = "in_use"
            else:
                item["status"] = "paid" if r["status"] == "paid" else "pending"
        if l["locker_status"] == "maintenance":
            item["status"] = "maintenance"
            item["note"] = notes.get(f"locker:{l['id']}") or "維修中"
        lockers.append(item)
    return lockers


@router.get("/lockers")
def list_lockers(authorization: Optional[str] = Header(None)):
    """所有櫃位的即時狀態：available、pending（保留待付款）、paid（已預約待放）、in_use、overdue（逾時未取）、maintenance。"""
    def work(conn, now):
        require_admin(conn, authorization)
        return locker_rows(conn, now, get_settings(conn))
    return run_read(work)


def fetch_locker(conn, locker_id):
    row = conn.execute("SELECT id, code, status FROM lockers WHERE id = ?", (locker_id,)).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="找不到這個櫃位")
    return row


@router.post("/lockers/{locker_id}/maintenance")
def set_maintenance(locker_id: int, body: MaintenanceBody, authorization: Optional[str] = Header(None)):
    """設為維修中（暫停預約）或解除維修。回傳之後還有幾筆已付款的預約會受影響，提醒站務聯絡旅客。"""
    def work(conn, now):
        admin = require_admin(conn, authorization)
        locker = fetch_locker(conn, locker_id)
        note = clean(body.note, "維修原因", 100, required=False) or "站務管理員手動標記維修"
        conn.execute("UPDATE lockers SET status = ? WHERE id = ?",
                     ("maintenance" if body.maintenance else "active", locker_id))
        log(conn, admin, now, "locker_maintenance_on" if body.maintenance else "locker_maintenance_off",
            f"locker:{locker_id}", note if body.maintenance else "")
        affected = conn.execute("""
            SELECT COUNT(*) FROM reservations
            WHERE locker_id = ? AND status = 'paid' AND end_time > ?""", (locker_id, fmt(now))).fetchone()[0]
        return {"ok": True, "code": locker["code"], "maintenance": body.maintenance,
                "affectedPaidOrders": affected if body.maintenance else 0}
    return run_write(work)


@router.post("/lockers/{locker_id}/emergency-unlock")
def emergency_unlock(locker_id: int, body: EmergencyUnlockBody, authorization: Optional[str] = Header(None)):
    """緊急開櫃：這個系統沒有接真的櫃子，所以只記錄在操作紀錄（原因、執行的站務人員）。"""
    def work(conn, now):
        admin = require_admin(conn, authorization)
        locker = fetch_locker(conn, locker_id)
        reason = clean(body.reason, "開櫃原因", 200)
        operator = clean(body.operatorName, "執行人員", 50)
        log(conn, admin, now, "locker_emergency_unlock", f"locker:{locker_id}", f"{operator}：{reason}")
        return {"ok": True, "code": locker["code"]}
    return run_write(work)


# -------------------------------------------------------------
# 逾期保管
# -------------------------------------------------------------

STORAGE_SQL = """
SELECT si.*, r.order_no, l.code AS locker_code, l.size, z.name AS zone_name, s.name AS station_name,
       u.name AS user_name, u.phone AS user_phone
FROM storage_items si
JOIN reservations r ON r.id = si.reservation_id
JOIN lockers l      ON l.id = r.locker_id
JOIN zones z        ON z.id = l.zone_id
JOIN stations s     ON s.id = z.station_id
JOIN users u        ON u.id = r.user_id
"""


def storage_view(row, now):
    moved = parse(row["moved_at"])
    until = parse(row["claimed_at"]) if row["claimed_at"] else now
    days = storage_days(moved, until)
    return {
        "storageId": row["storage_no"], "orderNo": row["order_no"],
        "userName": row["user_name"], "phone": row["user_phone"],
        "stationName": row["station_name"], "zone": row["zone_name"],
        "lockerCode": row["locker_code"], "size": row["size"],
        "movedAt": short(row["moved_at"]), "sealNo": row["seal_no"],
        "itemDescription": row["item_description"], "inspectorName": row["inspector_name"],
        "daysStored": days, "maxDays": row["max_days"], "overMaxDays": days > row["max_days"],
        "storageFeePerDay": row["storage_fee_per_day"],
        "totalStorageFee": days * row["storage_fee_per_day"],
        "originalExtraFee": row["overdue_fee"],
        "status": row["status"],
        "claimedAt": short(row["claimed_at"]), "claimedBy": row["claim_note"],
        "totalFee": row["total_fee"],
    }


@router.get("/storage")
def list_storage(authorization: Optional[str] = Header(None)):
    """移出保管清單：保管中的在前面。保管天數不滿一天以一天計。"""
    def work(conn, now):
        require_admin(conn, authorization)
        rows = conn.execute(STORAGE_SQL + " ORDER BY si.status = 'stored' DESC, si.moved_at DESC").fetchall()
        return [storage_view(r, now) for r in rows]
    return run_read(work)


@router.post("/lockers/{locker_id}/move-to-storage")
def move_to_storage(locker_id: int, body: MoveToStorageBody, authorization: Optional[str] = Header(None)):
    """
    逾期移出保管：寄物超過設定的時數（預設 24 小時）而且已過預約結束時間才可以。
    訂單改成 moved、記下到現在為止的逾時費，櫃位立即釋出；保管費從移出那天開始算。
    """
    def work(conn, now):
        admin = require_admin(conn, authorization)
        settings = get_settings(conn)
        fetch_locker(conn, locker_id)
        seal = clean(body.sealNo, "封條號碼", 30)
        items = clean(body.itemDescription, "物品描述", 200)
        inspector = clean(body.inspectorName, "會同站務人員", 50)

        r = conn.execute("""
            SELECT r.*, ls.price_per_hour FROM reservations r
            JOIN lockers l       ON l.id = r.locker_id
            JOIN locker_sizes ls ON ls.size = l.size
            WHERE r.locker_id = ? AND r.status = 'in_use'""", (locker_id,)).fetchone()
        if r is None:
            raise HTTPException(status_code=409, detail="這格目前沒有寄放中的物品")
        end = parse(r["end_time"])
        stored = whole_hours(parse(r["deposited_at"] or r["start_time"]), now)
        threshold = settings["auto_move_threshold_hours"]
        deadline = pickup_deadline(end)
        if now <= deadline:
            raise HTTPException(status_code=409, detail="還在預約時段內，不能移出保管")
        if stored < threshold:
            raise HTTPException(status_code=409,
                                detail=f"寄物未滿 {threshold} 小時（目前 {stored} 小時），還不能移出保管")

        prefix = f"MRT-STG-{now:%Y%m%d}-"
        seq = conn.execute("SELECT COUNT(*) FROM storage_items WHERE storage_no LIKE ?", (prefix + "%",)).fetchone()[0]
        storage_no = f"{prefix}{seq + 1:02d}"
        overdue_fee = calculate_amount(r["price_per_hour"], deadline, now)
        conn.execute("""
            INSERT INTO storage_items
                (storage_no, reservation_id, moved_at, seal_no, item_description, inspector_name, moved_by,
                 overdue_fee, storage_fee_per_day, max_days)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (storage_no, r["id"], fmt(now), seal, items, inspector, admin["id"],
             overdue_fee, settings["storage_fee_per_day"], settings["max_storage_days"]))
        conn.execute("UPDATE reservations SET status = 'moved', extra_amount = ? WHERE id = ?",
                     (overdue_fee, r["id"]))
        log(conn, admin, now, "storage_move", f"order:{r['order_no']}",
            f"{storage_no}，封條 {seal}，會同 {inspector}，逾時費 NT$ {overdue_fee}")
        row = conn.execute(STORAGE_SQL + " WHERE si.storage_no = ?", (storage_no,)).fetchone()
        return storage_view(row, now)
    return run_write(work)


@router.post("/storage/{storage_no}/claim")
def claim_storage(storage_no: str, body: ClaimBody, authorization: Optional[str] = Header(None)):
    """旅客領回保管品：結算逾時費＋保管費（保管天數不滿一天以一天計），結案。"""
    def work(conn, now):
        admin = require_admin(conn, authorization)
        remark = clean(body.remark, "領回查驗備註", 200)
        item = conn.execute("SELECT * FROM storage_items WHERE storage_no = ?", (storage_no,)).fetchone()
        if item is None:
            raise HTTPException(status_code=404, detail="找不到這個保管案號")
        if item["status"] != "stored":
            raise HTTPException(status_code=409, detail="這件保管品已經領回結案")
        days = storage_days(parse(item["moved_at"]), now)
        total = item["overdue_fee"] + days * item["storage_fee_per_day"]
        conn.execute("""
            UPDATE storage_items SET status = 'claimed', claimed_at = ?, claim_note = ?, claimed_by = ?, total_fee = ?
            WHERE id = ?""", (fmt(now), remark, admin["id"], total, item["id"]))
        conn.execute("UPDATE reservations SET picked_up_at = ? WHERE id = ?", (fmt(now), item["reservation_id"]))
        log(conn, admin, now, "storage_claim", f"storage:{storage_no}", f"結算 NT$ {total}；{remark}")
        row = conn.execute(STORAGE_SQL + " WHERE si.id = ?", (item["id"],)).fetchone()
        return storage_view(row, now)
    return run_write(work)


# -------------------------------------------------------------
# 預約訂單
# -------------------------------------------------------------

ORDERS_SQL = """
SELECT r.*, l.code AS locker_code, l.size, z.name AS zone_name, s.id AS station_id, s.name AS station_name,
       u.name AS user_name, u.phone AS user_phone, u.email AS user_email,
       si.storage_no, si.seal_no
FROM reservations r
JOIN lockers l      ON l.id = r.locker_id
JOIN zones z        ON z.id = l.zone_id
JOIN stations s     ON s.id = z.station_id
JOIN users u        ON u.id = r.user_id
LEFT JOIN storage_items si ON si.reservation_id = r.id
"""


def order_view(row, now):
    status = effective_status(row, now)
    end = parse(row["end_time"])
    deadline = pickup_deadline(end)
    overdue = (row["status"] == "in_use" and now > deadline)
    note = None
    if row["storage_no"]:
        note = f"逾期移出保管（案號 {row['storage_no']}，封條 {row['seal_no']}）"
    return {
        "orderNo": row["order_no"], "userName": row["user_name"], "phone": row["user_phone"],
        "email": row["user_email"], "stationName": row["station_name"], "stationId": row["station_id"],
        "zone": row["zone_name"], "lockerCode": row["locker_code"], "size": row["size"],
        "startTime": short(row["start_time"]), "endTime": short(row["end_time"]),
        "amount": row["amount"], "extraAmount": row["extra_amount"],
        "status": status, "statusText": STATUS_TEXT[status],
        "paymentMethod": row["payment_method"], "paidAt": short(row["paid_at"]),
        "depositedAt": short(row["deposited_at"]), "pickedUpAt": short(row["picked_up_at"]),
        "createdAt": short(row["created_at"]),
        "isOverdue": overdue, "overdueHours": whole_hours(deadline, now) if overdue else 0,
        "note": note,
    }


@router.get("/orders")
def list_orders(days: int = Query(30, ge=1, le=365, description="最近幾天建立的訂單（進行中的一律列出）"),
                authorization: Optional[str] = Header(None)):
    """所有會員的訂單，新的在前；最近 days 天建立的，加上還在進行中的（最多 2000 筆）。不回傳開櫃密碼。"""
    def work(conn, now):
        require_admin(conn, authorization)
        rows = conn.execute(
            ORDERS_SQL + """
            WHERE r.created_at >= ? OR r.status IN ('pending_payment', 'paid', 'in_use')
            ORDER BY r.created_at DESC, r.id DESC LIMIT ?""",
            (fmt(now - timedelta(days=days)), MAX_ORDERS)).fetchall()
        return [order_view(r, now) for r in rows]
    return run_read(work)


@router.post("/orders/{order_no}/cancel")
def admin_cancel_order(order_no: str, authorization: Optional[str] = Header(None)):
    """管理者取消任何人的訂單（待付款、已付款、還沒放入物品才可以），櫃位立即釋出。"""
    def work(conn, now):
        admin = require_admin(conn, authorization)
        row = conn.execute("SELECT * FROM reservations WHERE order_no = ?", (order_no,)).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="找不到這筆訂單")
        status = effective_status(row, now)
        if status not in ("pending_payment", "paid"):
            raise HTTPException(status_code=409, detail=f"這筆訂單目前是「{STATUS_TEXT[status]}」，不能取消")
        conn.execute("UPDATE reservations SET status = 'cancelled' WHERE id = ?", (row["id"],))
        log(conn, admin, now, "order_cancel", f"order:{order_no}", f"原狀態：{STATUS_TEXT[status]}")
        return {"ok": True, "orderNo": order_no}
    return run_write(work)


# -------------------------------------------------------------
# 會員管理
# -------------------------------------------------------------

USERS_SQL = """
SELECT u.id, u.name, u.email, u.phone, u.role, u.created_at,
       COALESCE(us.status, 'active') AS status,
       (SELECT COUNT(*) FROM reservations r
        WHERE r.user_id = u.id AND r.status NOT IN ('cancelled', 'expired')) AS total_orders
FROM users u
LEFT JOIN user_status us ON us.user_id = u.id
"""


def user_view(row):
    return {"id": row["id"], "name": row["name"], "email": row["email"], "phone": row["phone"],
            "role": row["role"], "status": row["status"],
            "registeredAt": (row["created_at"] or "")[:10], "totalOrders": row["total_orders"]}


@router.get("/users")
def list_users(authorization: Optional[str] = Header(None)):
    """所有會員；totalOrders = 預約次數（不含取消、逾時未付款）。"""
    def work(conn, now):
        require_admin(conn, authorization)
        return [user_view(r) for r in conn.execute(USERS_SQL + " ORDER BY u.id")]
    return run_read(work)


@router.patch("/users/{user_id}")
def update_user(user_id: int, body: UserPatchBody, authorization: Optional[str] = Header(None)):
    """
    切換管理者權限（role: admin / user）、停權或恢復（status: suspended / active）。
    不能改自己的、不能把最後一位管理者降級、管理者不能被停權（要先降成一般會員）。
    還有進行中訂單（待付款、已付款未結束、使用中）的會員不能設為管理者（管理者不能預約）。
    """
    def work(conn, now):
        admin = require_admin(conn, authorization)
        target = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        if target is None:
            raise HTTPException(status_code=404, detail="找不到這位會員")
        if target["id"] == admin["id"]:
            raise HTTPException(status_code=400, detail="不能修改自己的權限或狀態")
        role = target["role"]

        if body.role is not None:
            if body.role not in ("admin", "user"):
                raise HTTPException(status_code=400, detail="權限只能是 admin 或 user")
            if role == "admin" and body.role == "user":
                admins = conn.execute("SELECT COUNT(*) FROM users WHERE role = 'admin'").fetchone()[0]
                if admins <= 1:
                    raise HTTPException(status_code=409, detail="至少要保留一位管理者")
            if body.role == "admin" and user_status(conn, user_id) == "suspended":
                raise HTTPException(status_code=409, detail="被停權的會員不能設為管理者，請先恢復")
            if body.role == "admin" and role != "admin":
                # 管理者不能預約，所以還有進行中訂單的人要等訂單結束才能升級，免得訂單卡住
                # （待付款：run_write 已經先把超過保留時間的標成 expired，剩下的都還在保留中）
                active = conn.execute("""
                    SELECT COUNT(*) FROM reservations
                    WHERE user_id = ? AND (status IN ('pending_payment', 'in_use')
                                           OR (status = 'paid' AND end_time > ?))""",
                    (user_id, fmt(now))).fetchone()[0]
                if active:
                    raise HTTPException(status_code=409,
                                        detail=f"這位會員還有 {active} 筆進行中的訂單（待付款、已付款或使用中），"
                                               "管理者帳號不能預約，請等訂單結束後再設為管理者")
            if body.role != role:
                conn.execute("UPDATE users SET role = ? WHERE id = ?", (body.role, user_id))
                log(conn, admin, now, "user_role", f"user:{user_id}", f"{target['email']}：{role} → {body.role}")
                role = body.role

        if body.status is not None:
            if body.status not in ("active", "suspended"):
                raise HTTPException(status_code=400, detail="狀態只能是 active 或 suspended")
            if body.status == "suspended" and role == "admin":
                raise HTTPException(status_code=409, detail="管理者不能停權，請先改成一般會員")
            old = user_status(conn, user_id)
            if body.status != old:
                conn.execute("""
                    INSERT INTO user_status (user_id, status, updated_at, updated_by) VALUES (?, ?, ?, ?)
                    ON CONFLICT (user_id) DO UPDATE SET status = excluded.status,
                        updated_at = excluded.updated_at, updated_by = excluded.updated_by""",
                    (user_id, body.status, fmt(now), admin["id"]))
                log(conn, admin, now, "user_status", f"user:{user_id}", f"{target['email']}：{old} → {body.status}")

        return user_view(conn.execute(USERS_SQL + " WHERE u.id = ?", (user_id,)).fetchone())
    return run_write(work)


# -------------------------------------------------------------
# 系統設定
# -------------------------------------------------------------

# 前端欄位名稱 → settings.py 的設定名稱
SETTING_FIELDS = {
    "maxBookingHours": "max_booking_hours",
    "paymentHoldMinutes": "payment_hold_minutes",
    "storageFeePerDay": "storage_fee_per_day",
    "maxStorageDays": "max_storage_days",
    "autoMoveThresholdHours": "auto_move_threshold_hours",
    "freeCancellationMinutes": "free_cancellation_minutes",
    "warningNoticeHoursBeforeStorage": "warning_notice_hours_before_storage",
}
PRICE_FIELDS = {"largePricePerHour": "large", "smallPricePerHour": "small"}


def settings_view(conn):
    values, prices = get_settings(conn), get_prices(conn)
    view = {field: prices.get(size) for field, size in PRICE_FIELDS.items()}
    view.update({field: values[key] for field, key in SETTING_FIELDS.items()})
    return view


@router.get("/settings")
def read_settings(authorization: Optional[str] = Header(None)):
    def work(conn, now):
        require_admin(conn, authorization)
        return settings_view(conn)
    return run_read(work)


@router.put("/settings")
def update_settings(body: dict = Body(..., examples=[{"largePricePerHour": 25, "paymentHoldMinutes": 15}]),
                    authorization: Optional[str] = Header(None)):
    """
    儲存系統設定（只送要改的欄位也可以；其他欄位會被忽略）。存了馬上生效：
    價格、付款保留時間、單次上限影響之後的新訂單；保管費、保管天數影響之後的移出保管。
    """
    def work(conn, now):
        admin = require_admin(conn, authorization)
        before = settings_view(conn)
        errors, prices, values = [], {}, {}
        for field, size in PRICE_FIELDS.items():
            if field in body:
                v = body[field]
                if not isinstance(v, int) or isinstance(v, bool) or not PRICE_RANGE[0] <= v <= PRICE_RANGE[1]:
                    errors.append(f"{'大格' if size == 'large' else '小格'}每小時價格要是 "
                                  f"{PRICE_RANGE[0]}～{PRICE_RANGE[1]} 的整數")
                else:
                    prices[size] = v
        for field, key in SETTING_FIELDS.items():
            if field in body:
                problem = check_value(key, body[field])
                if problem:
                    errors.append(problem)
                else:
                    values[key] = body[field]
        if errors:
            raise HTTPException(status_code=400, detail="；".join(errors))

        for size, price in prices.items():
            conn.execute("UPDATE locker_sizes SET price_per_hour = ? WHERE size = ?", (price, size))
        save_settings(conn, values, admin["id"])
        after = settings_view(conn)
        changes = [f"{field} {before[field]} → {after[field]}" for field in after if before[field] != after[field]]
        if changes:
            log(conn, admin, now, "settings_update", "settings", "；".join(changes))
        return after
    return run_write(work)


# -------------------------------------------------------------
# 操作紀錄
# -------------------------------------------------------------

@router.get("/logs")
def list_logs(limit: int = Query(100, ge=1, le=500), authorization: Optional[str] = Header(None)):
    """最近的管理者操作紀錄，新的在前。"""
    def work(conn, now):
        require_admin(conn, authorization)
        rows = conn.execute("""
            SELECT g.*, u.name AS admin_name, u.email AS admin_email
            FROM admin_logs g LEFT JOIN users u ON u.id = g.admin_id
            ORDER BY g.id DESC LIMIT ?""", (limit,)).fetchall()
        return [{"at": r["at"], "admin": r["admin_name"], "adminEmail": r["admin_email"],
                 "action": r["action"], "target": r["target"], "detail": r["detail"]} for r in rows]
    return run_read(work)
