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
from availability import LOCKER_BLOCKED_SQL
from notifications import SERVICE_PHONE, add_notice
from reservations import DETAIL_BASE_SQL, effective_status, run_read, run_write
from rules import STATUS_TEXT, calculate_amount, fmt, in_service_hours, parse, pickup_deadline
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


class CompensateBody(BaseModel):
    mode: str                       # 'extend' 延長原櫃位的租期 | 'move' 換到別的空櫃位
    extendMinutes: int = 0          # 要延長幾分鐘（換櫃位時可以是 0）
    lockerId: Optional[int] = None  # mode = move 時，要換去哪一格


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


def whole_minutes(start, end):
    return max(0, int((end - start).total_seconds() // 60))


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
    lockers = []
    for l in conn.execute(LOCKERS_SQL):
        item = {
            "id": l["id"], "stationId": l["station_id"], "stationName": l["station_name"],
            "zone": l["zone_name"], "code": l["code"], "size": l["size"], "status": "available",
            "currentUser": None, "userPhone": None, "orderNo": None, "startTime": None, "endTime": None,
            "overdueHours": 0, "overdueMinutes": 0, "storedHours": 0, "storedMinutes": 0,
            "canMoveToStorage": False, "note": None,
        }
        r = current.get(l["id"])
        if r is not None:
            start, end = parse(r["start_time"]), parse(r["end_time"])
            item.update(currentUser=r["user_name"], userPhone=r["user_phone"], orderNo=r["order_no"],
                        startTime=short(r["start_time"]), endTime=short(r["end_time"]))
            if r["status"] == "in_use":
                deposited = parse(r["deposited_at"] or r["start_time"])
                item["storedHours"] = whole_hours(deposited, now)
                item["storedMinutes"] = whole_minutes(deposited, now)
                deadline = pickup_deadline(end)
                if now > deadline:
                    # 租期已過、東西還在櫃子裡：就可以移出保管（不用再等寄放滿 24 小時）
                    item.update(status="overdue", overdueHours=whole_hours(deadline, now),
                                overdueMinutes=whole_minutes(deadline, now), canMoveToStorage=True)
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
    """
    設為維修中（暫停預約）或解除維修。

    設為維修中時：這格所有「還沒用到」的預約（待付款、已付款）會一律取消，櫃位立刻不能租，
    而且每位受影響的使用者都會在通知中心收到取消通知；正在付款的人再按付款也會被擋下。
    已經放了東西（使用中）的訂單不能取消，只回傳筆數，提醒站務處理。
    """
    def work(conn, now):
        admin = require_admin(conn, authorization)
        locker = fetch_locker(conn, locker_id)
        note = clean(body.note, "維修原因", 100, required=False) or "站務管理員手動標記維修"
        conn.execute("UPDATE lockers SET status = ? WHERE id = ?",
                     ("maintenance" if body.maintenance else "active", locker_id))
        log(conn, admin, now, "locker_maintenance_on" if body.maintenance else "locker_maintenance_off",
            f"locker:{locker_id}", note if body.maintenance else "")
        if not body.maintenance:
            return {"ok": True, "code": locker["code"], "maintenance": False,
                    "cancelledOrders": 0, "inUseOrders": 0}

        affected = conn.execute(
            DETAIL_BASE_SQL +
            """WHERE r.locker_id = ?
                 AND ((r.status = 'pending_payment' AND r.hold_expires_at > ?)
                   OR (r.status = 'paid' AND r.end_time > ?))""",
            (locker_id, fmt(now), fmt(now))).fetchall()
        for r in affected:
            conn.execute("UPDATE reservations SET status = 'cancelled' WHERE id = ?", (r["id"],))
            user_name = conn.execute("SELECT name FROM users WHERE id = ?", (r["user_id"],)).fetchone()["name"]
            paid = r["status"] == "paid"
            add_notice(
                conn, r["user_id"], r["id"], "change", now=now,
                title="[預約變動] 您的櫃位預約已取消（櫃位維修）",
                body=(f"{user_name} 您好，您預約的置物櫃（訂單編號 {r['order_no']}，{r['station_name']}{r['locker_code']}，"
                      f"{r['start_time'][:16].replace('-', '/')} ～ {r['end_time'][:16].replace('-', '/')}）"
                      f"因設備維修，已由站務人員取消。原因：{note}。"
                      + (f"您已付款的款項請洽捷運站客服專線（{SERVICE_PHONE}）辦理退費，" if paid else "您尚未付款，不需要付款，")
                      + "歡迎重新預約其他櫃位，造成不便敬請見諒。"))
        in_use = conn.execute("SELECT COUNT(*) FROM reservations WHERE locker_id = ? AND status = 'in_use'",
                              (locker_id,)).fetchone()[0]
        if affected:
            log(conn, admin, now, "locker_maintenance_cancel", f"locker:{locker_id}",
                f"取消 {len(affected)} 筆預約並通知使用者：" + "、".join(r["order_no"] for r in affected))
        return {"ok": True, "code": locker["code"], "maintenance": True,
                "cancelledOrders": len(affected), "inUseOrders": in_use}
    return run_write(work)


@router.post("/lockers/{locker_id}/emergency-unlock")
def emergency_unlock(locker_id: int, body: EmergencyUnlockBody, authorization: Optional[str] = Header(None)):
    """
    站務強制遠端開櫃。這個系統沒有接真的櫃子，所以用「櫃門操作」模擬：
    - 這格現在有租用人（使用中，或預約時段已到的已付款訂單）→ 建立一筆「站務開櫃」操作，
      使用者那邊（HardwareDemo）會跳出「櫃門開啟中」，按「關閉櫃門」才算關櫃；不會改訂單狀態、不計費
    - 這格沒有租用人 → 只記錄在操作紀錄
    不管哪種都會記錄原因、執行人員。
    """
    def work(conn, now):
        admin = require_admin(conn, authorization)
        locker = fetch_locker(conn, locker_id)
        reason = clean(body.reason, "開櫃原因", 200)
        operator = clean(body.operatorName, "執行人員", 50)

        r = conn.execute(
            """SELECT r.id, r.order_no, u.name AS user_name FROM reservations r
               JOIN users u ON u.id = r.user_id
               WHERE r.locker_id = ?
                 AND (r.status = 'in_use' OR (r.status = 'paid' AND r.start_time <= ? AND r.end_time > ?))
               ORDER BY r.status = 'in_use' DESC, r.id DESC LIMIT 1""",
            (locker_id, fmt(now), fmt(now))).fetchone()
        opened = False
        if r is not None:
            already = conn.execute("SELECT 1 FROM locker_operations WHERE reservation_id = ? AND status = 'open'",
                                   (r["id"],)).fetchone()
            if already is None:
                conn.execute(
                    "INSERT INTO locker_operations (reservation_id, action, status, opened_at) "
                    "VALUES (?, 'staff_open', 'open', ?)", (r["id"], fmt(now)))
            opened = True
        log(conn, admin, now, "locker_emergency_unlock", f"locker:{locker_id}",
            f"{operator}：{reason}" + (f"（訂單 {r['order_no']}）" if r else "（無租用人）"))
        return {"ok": True, "code": locker["code"], "opened": opened,
                "userName": r["user_name"] if r else None, "orderNo": r["order_no"] if r else None}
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
    逾期移出保管：已過預約結束時間（含 1 分鐘取件緩衝）、東西還在櫃子裡就可以。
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
        deadline = pickup_deadline(end)
        # 租期（含 1 分鐘取件緩衝）已過、東西還在櫃子裡，就可以移出保管，不用等寄放滿 24 小時
        if now <= deadline:
            raise HTTPException(status_code=409, detail="還在預約時段內，不能移出保管")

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
        # 通知租用人：物品已被移出保管（出現在通知中心，類別「寄物託管」）
        info = conn.execute(DETAIL_BASE_SQL + "WHERE r.id = ?", (r["id"],)).fetchone()
        owner = conn.execute("SELECT name FROM users WHERE id = ?", (r["user_id"],)).fetchone()["name"]
        add_notice(
            conn, r["user_id"], r["id"], "storage", now=now,
            title="[寄物託管] 您的寄放物品因逾期未取，已移出置物櫃保管",
            body=(f"{owner} 您好，您的訂單 {r['order_no']}（{info['station_name']}{info['locker_code']}）"
                  f"已超過預約結束時間 {end:%Y/%m/%d %H:%M} 仍未取物，站務人員已於 {now:%Y/%m/%d %H:%M} "
                  f"會同封存並移出置物櫃，改由車站保管（保管案號 {storage_no}，封條 {seal}）。"
                  f"逾時費用 NT$ {overdue_fee}；移出後每日加收保管費 NT$ {settings['storage_fee_per_day']}，"
                  f"最多保管 {settings['max_storage_days']} 天。"
                  f"請盡快攜帶身分證件至車站服務台領回並結清費用，如有疑問請洽客服專線（{SERVICE_PHONE}）。"))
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


def order_view(row, now, jammed_lockers=()):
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
        # 這筆已付款訂單的時段已經開始，但櫃子被上一位逾時沒取物的人佔著 → 站務可以延長租期或換櫃位
        "blockedByPrevious": (row["status"] == "paid" and parse(row["start_time"]) <= now < parse(row["end_time"])
                              and row["locker_id"] in jammed_lockers),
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
        # 上一位逾時沒取物（使用中、已超過結束時間）而卡住的櫃位
        jammed = {r["locker_id"] for r in conn.execute(
            "SELECT locker_id FROM reservations WHERE status = 'in_use' AND end_time <= ?", (fmt(now),))}
        return [order_view(r, now, jammed) for r in rows]
    return run_read(work)


# -------------------------------------------------------------
# 櫃位被前一位佔用：延長租期 / 換櫃位
# -------------------------------------------------------------

MAX_EXTEND_MINUTES = 240   # 一次最多補償延長 4 小時


def compensation_context(conn, order_no, now):
    """查出要補償的訂單；不是「已付款、時段已開始、櫃子被前一位佔著」就回 409。"""
    row = conn.execute(DETAIL_BASE_SQL + "WHERE r.order_no = ?", (order_no,)).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="找不到這筆訂單")
    start, end = parse(row["start_time"]), parse(row["end_time"])
    jammed = conn.execute(
        "SELECT 1 FROM reservations WHERE locker_id = ? AND id != ? AND status = 'in_use' AND end_time <= ?",
        (row["locker_id"], row["id"], fmt(now))).fetchone()
    if row["status"] != "paid" or not (start <= now < end) or not jammed:
        raise HTTPException(status_code=409, detail="這筆訂單目前沒有被前一位使用者佔用櫃位的情況")
    return row, start, end


def extend_problem(conn, row, end, new_end, now):
    """延長原櫃位的租期：後面有人預約、或超出營運時間就不行，回傳原因（可以延長就回 None）。"""
    station = conn.execute(
        """SELECT s.service_start, s.service_end FROM lockers l
           JOIN zones z ON z.id = l.zone_id JOIN stations s ON s.id = z.station_id
           WHERE l.id = ?""", (row["locker_id"],)).fetchone()
    if not in_service_hours(new_end, station["service_start"], station["service_end"], is_end=True):
        return f"延長後的結束時間 {new_end:%H:%M} 超出站點營運時間 {station['service_start']}–{station['service_end']}"
    later = conn.execute(
        """SELECT order_no, start_time FROM reservations
           WHERE locker_id = ? AND id != ?
             AND (status IN ('paid', 'in_use') OR (status = 'pending_payment' AND hold_expires_at > ?))
             AND start_time < ? AND end_time > ?
           ORDER BY start_time LIMIT 1""",
        (row["locker_id"], row["id"], fmt(now), fmt(new_end), fmt(end))).fetchone()
    if later:
        return f"這格後面已有人預約（{later['start_time'][11:16]} 起），不能延長，請改換櫃位"
    return None


@router.get("/orders/{order_no}/compensation")
def get_compensation(order_no: str, minutes: int = Query(0, ge=0, le=MAX_EXTEND_MINUTES),
                     authorization: Optional[str] = Header(None)):
    """
    被前一位佔用的訂單：回傳已損失幾分鐘、能不能延長原櫃位、可以換去哪些空櫃位。
    minutes = 打算補償延長幾分鐘（0 = 用建議值：已損失的時間，以 10 分鐘進位）。
    """
    def work(conn, now):
        require_admin(conn, authorization)
        row, start, end = compensation_context(conn, order_no, now)
        lost = whole_minutes(start, now)
        suggested = max(10, -(-lost // 10) * 10)
        minutes_ = min(minutes or suggested, MAX_EXTEND_MINUTES)
        new_end = end + timedelta(minutes=minutes_)
        problem = extend_problem(conn, row, end, new_end, now)
        rows = conn.execute(
            f"""SELECT l.id, l.code, z.name AS zone_name FROM lockers l
                JOIN zones z ON z.id = l.zone_id
                WHERE z.station_id = :station AND l.size = :size AND l.id != :self
                  AND NOT {LOCKER_BLOCKED_SQL}
                ORDER BY z.sort_order, l.code""",
            {"station": row["station_id"], "size": row["size"], "self": row["locker_id"],
             "start": fmt(now), "end": fmt(new_end), "now": fmt(now)}).fetchall()
        return {"orderNo": order_no, "lostMinutes": lost, "minutes": minutes_,
                "newEnd": fmt(new_end)[:16], "canExtend": problem is None, "extendProblem": problem,
                "candidates": [{"id": c["id"], "code": c["code"], "zone": c["zone_name"]} for c in rows[:40]]}
    return run_read(work)


@router.post("/orders/{order_no}/compensate")
def compensate_order(order_no: str, body: CompensateBody, authorization: Optional[str] = Header(None)):
    """
    補償被前一位佔用的使用者（不另外收費，通知中心會通知對方）：
    - mode = extend：延長原櫃位的租期（後面沒人預約才可以）
    - mode = move：換到同站同尺寸的空櫃位，並可以一起延長租期
    """
    if body.mode not in ("extend", "move"):
        raise HTTPException(status_code=400, detail="請選擇延長租期或更換櫃位")
    if not (0 <= body.extendMinutes <= MAX_EXTEND_MINUTES) or (body.mode == "extend" and body.extendMinutes < 1):
        raise HTTPException(status_code=400, detail=f"延長時間要是 1～{MAX_EXTEND_MINUTES} 分鐘")

    def work(conn, now):
        admin = require_admin(conn, authorization)
        row, start, end = compensation_context(conn, order_no, now)
        new_end = end + timedelta(minutes=body.extendMinutes)
        user_name = conn.execute("SELECT name FROM users WHERE id = ?", (row["user_id"],)).fetchone()["name"]
        where = f"{row['station_name']}{row['locker_code']}"
        if body.mode == "extend":
            problem = extend_problem(conn, row, end, new_end, now)
            if problem:
                raise HTTPException(status_code=409, detail=problem)
            conn.execute("UPDATE reservations SET end_time = ? WHERE id = ?", (fmt(new_end), row["id"]))
            detail = f"延長租期 {body.extendMinutes} 分鐘（{end:%H:%M} → {new_end:%H:%M}）"
            text = (f"因為前一位使用者逾時尚未取出物品，您的租用時間受到影響，站務人員已將您的租期延長 {body.extendMinutes} 分鐘，"
                    f"新的結束時間是 {new_end:%Y/%m/%d %H:%M}（不另外收費）。前一位取出物品後即可開櫃，"
                    f"若仍無法使用請洽站務人員或客服專線（{SERVICE_PHONE}）。")
        else:
            target = conn.execute(
                """SELECT l.id, l.code, l.size, z.station_id FROM lockers l
                   JOIN zones z ON z.id = l.zone_id WHERE l.id = ?""", (body.lockerId,)).fetchone() if body.lockerId else None
            if target is None or target["station_id"] != row["station_id"] or target["size"] != row["size"]:
                raise HTTPException(status_code=400, detail="請選擇同一站、同尺寸的空櫃位")
            blocked = conn.execute(
                f"SELECT {LOCKER_BLOCKED_SQL} AS blocked FROM lockers l WHERE l.id = :locker_id",
                {"locker_id": target["id"], "start": fmt(now), "end": fmt(new_end), "now": fmt(now)}).fetchone()["blocked"]
            if blocked:
                raise HTTPException(status_code=409, detail="這格櫃位剛剛被預約或不能使用了，請重新選擇")
            conn.execute("UPDATE reservations SET locker_id = ?, end_time = ? WHERE id = ?",
                         (target["id"], fmt(new_end), row["id"]))
            detail = f"換櫃位 {row['locker_code']} → {target['code']}" + (
                f"，延長 {body.extendMinutes} 分鐘（{end:%H:%M} → {new_end:%H:%M}）" if body.extendMinutes else "")
            text = (f"因為前一位使用者逾時尚未取出物品，站務人員已將您的櫃位由 {row['locker_code']} 更換為 {target['code']}"
                    + (f"，並延長租期 {body.extendMinutes} 分鐘，新的結束時間是 {new_end:%Y/%m/%d %H:%M}（不另外收費）。"
                       if body.extendMinutes else "（租期不變）。")
                    + "開櫃密碼與 QR Code 不變，請改至新櫃位使用。")
        add_notice(conn, row["user_id"], row["id"], "change", now=now,
                   title="[預約變動] 您的櫃位租借已由站務調整",
                   body=f"{user_name} 您好，您的訂單 {order_no}（{where}）：{text}")
        log(conn, admin, now, "order_compensate", f"order:{order_no}", detail)
        return {"ok": True, "orderNo": order_no, "detail": detail}
    return run_write(work)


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
    "notifyBeforeStartMinutes": "notify_before_start_minutes",
    "notifyBeforeEndMinutes": "notify_before_end_minutes",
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
