"""
通知中心 API：預約成功、開始前 30 分鐘提醒、開始扣款、結束前 10 分鐘提醒、逾時扣款警告。

做法（不需要排程程式）：
- 通知存在 notifications 資料表，每個人只看得到自己的，已讀／未讀記在 read_at
- 前端每隔幾秒來問一次 GET /api/notifications，後端「那時候」才依現在時間檢查
  有哪些通知該產生了（INSERT OR IGNORE，同一筆訂單同一種通知只會有一則），再回傳清單
- 通知內容是產生當下組好的文字（只有文字，前端用 React 顯示，不會被當成 HTML 執行）
"""

from datetime import timedelta
from typing import Optional

from fastapi import APIRouter, Header, HTTPException
from pydantic import BaseModel

from auth import require_admin, require_user
from rules import fmt, parse, pickup_deadline, to_iso
from reservations import DETAIL_BASE_SQL, run_read, run_write
from settings import get_settings

router = APIRouter(prefix="/api/notifications", tags=["通知中心"])

SERVICE_PHONE = "02-1234-5678"       # 捷運站客服專線（示範用號碼，正式請換成真的）
# 開始前／結束前幾分鐘提醒：管理者後台「系統設定」可以改（settings.py：notify_before_start_minutes、
# notify_before_end_minutes），這裡只是讀不到設定時的預設值
BEFORE_START = timedelta(minutes=30)
BEFORE_END = timedelta(minutes=10)
SKIP_OLDER_THAN = timedelta(days=1)   # 訂單結束超過這麼久就不再補發通知（避免一次湧出舊通知）
MAX_LIST = 100

TYPE_LABEL = {
    "created": "預約成功",
    "before_start": "租借提醒",
    "charged": "扣款通知",
    "before_end": "租借提醒",
    "overdue": "逾時扣款警告",
    # 管理者手動發送的通知（見檔案最下面 admin-send）
    "ops": "營運通知",
    "storage": "寄物託管",
    "change": "預約變動",
    "other": "其他通知",
}
ADMIN_TYPES = ("ops", "storage", "change", "other")
MAX_ADMIN_MESSAGE = 500


def _t(dt):
    return f"{dt:%Y/%m/%d %H:%M}"


def build_message(kind, r, user_name, lead_start=BEFORE_START, lead_end=BEFORE_END):
    """依通知種類組出 (標題, 內文, 產生時間)。r = DETAIL_BASE_SQL 查出的一筆訂單。"""
    order = r["order_no"]
    place = f"{r['station_name']}{r['locker_code']}"
    start, end = parse(r["start_time"]), parse(r["end_time"])
    booked = _t(parse(r["created_at"]))
    head = f"{user_name} 您好，您在 {booked} 預約的台北捷運置物櫃租借（訂單編號 {order}）- {place}，"
    detail = "訂單的詳細說明請至【預約查看】中心查看。"

    if kind == "created":
        return (
            f"[預約成功] 您的訂單{order}已建立成功，請至【預約查看】中心查看您的訂單",
            f"{user_name} 您好，您在 {booked} 的台北捷運置物櫃預約（訂單編號 {order}）已成功建立，"
            "詳細說明請至【預約查看】中心查看。",
            parse(r["paid_at"]),
        )
    if kind == "before_start":
        return (
            "[租借提醒] 您的櫃位租借預約時間即將開始，請留意您的租借時間",
            head + f"將在 {_t(start)} 開始，請記得在時間到時運用訂單中的 QR Code 或開櫃碼啟用您的置物櫃，"
            "謝謝您的配合。" + detail,
            max(start - lead_start, parse(r["paid_at"])),   # 提醒時間 = 開始前 N 分鐘（但不會早於付款成功）
        )
    if kind == "charged":
        return (
            "[扣款通知] 您的櫃位租借已扣款，請至【預約查看】中心查看您的訂單明細",
            head + f"已於租借開始時間 {_t(start)} 扣款（金額 NT$ {r['amount']}）。"
            f"支付明細的詳細說明請至【預約查看】中心查看。若有疑問或錯誤扣款情形，"
            f"請盡速聯絡捷運站客服專線（{SERVICE_PHONE}）。",
            max(start, parse(r["paid_at"])),
        )
    if kind == "before_end":
        return (
            "[租借提醒] 您的櫃位租借預約時間即將結束，請留意您的租借時間",
            head + f"將在 {_t(end)} 結束，請記得準時將物品從置物櫃中取回，謝謝您的配合。" + detail,
            max(end - lead_end, parse(r["deposited_at"] or r["paid_at"])),
        )
    # overdue
    return (
        "[逾時扣款警告] 您的櫃位租借逾時尚未取出，將收取逾期扣款，並移出您的物品，"
        "請至【預約查看】中心查看您的訂單明細或至預約頁面下方查看我們的預約政策。",
        head + "已經逾期且尚未取物，我們將在半小時內自動進行扣款。"
        "請至【預約查看】中心查看您的訂單明細或至預約頁面下方查看我們的預約政策。"
        f"若有疑問，請盡速聯絡捷運站客服專線（{SERVICE_PHONE}）。",
        pickup_deadline(end),
    )


def due_kinds(r, now, lead_start=BEFORE_START, lead_end=BEFORE_END):
    """
    這筆訂單「現在」應該要有哪幾種通知。

    重點：只要「提醒時間點」已經到了就算（補發），不是只在那個時間窗口內才發。
    以前只在窗口內才發，使用者那段時間沒開網頁（或太晚才付款）就永遠收不到。
    補發的通知時間會記成當初該發的時間，排序不會亂。
    """
    start, end = parse(r["start_time"]), parse(r["end_time"])
    status = r["status"]
    kinds = ["created"]                                   # 付款成功就有
    # 快開始：提醒時間到了、預約還沒結束、而且使用者還沒寄物（寄物了就不用再提醒）
    if status == "paid" and now >= start - lead_start and now < end:
        kinds.append("before_start")
    if now >= start:
        kinds.append("charged")                           # 租借開始、扣款（已付款的訂單）
    # 快結束：使用中（東西還在櫃子裡），提醒時間到了還沒取物
    if status == "in_use" and now >= end - lead_end:
        kinds.append("before_end")
    if status == "in_use" and now >= pickup_deadline(end):
        kinds.append("overdue")                           # 逾時還沒取物
    return kinds


def to_item(row):
    return {
        "id": row["id"],
        "type": row["type"],
        "typeLabel": TYPE_LABEL.get(row["type"], "系統通知"),
        "title": row["title"],
        "body": row["body"],
        "orderNo": row["order_no"],
        "createdAt": to_iso(row["created_at"]),
        "read": row["read_at"] is not None,
    }


LIST_SQL = """
SELECT n.*, r.order_no FROM notifications n
LEFT JOIN reservations r ON r.id = n.reservation_id
WHERE n.user_id = ? ORDER BY n.created_at DESC, n.id DESC LIMIT ?
"""


@router.get("")
def list_notifications(authorization: Optional[str] = Header(None)):
    """我的通知（新的在前）。要登入；呼叫時順便把該產生的通知補上。"""

    # 1. 只讀：算出有哪些通知該產生（沒有的話就不用拿寫入鎖，輪詢才不會拖慢下單）
    def find_due(conn, now):
        user = require_user(conn, authorization)
        settings = get_settings(conn)                      # 提醒提前多久，由管理者後台設定
        lead_start = timedelta(minutes=settings["notify_before_start_minutes"])
        lead_end = timedelta(minutes=settings["notify_before_end_minutes"])
        rows = conn.execute(
            DETAIL_BASE_SQL +
            "WHERE r.user_id = ? AND r.paid_at IS NOT NULL "
            "AND r.status IN ('paid', 'in_use', 'completed', 'moved') "
            "AND r.end_time > ? ORDER BY r.created_at DESC LIMIT 50",
            (user["id"], fmt(now - SKIP_OLDER_THAN))).fetchall()
        have = {(x["reservation_id"], x["type"]) for x in conn.execute(
            "SELECT reservation_id, type FROM notifications WHERE user_id = ?", (user["id"],))}
        due = []
        for r in rows:
            for kind in due_kinds(r, now, lead_start, lead_end):
                if (r["id"], kind) not in have:
                    title, body, at = build_message(kind, r, user["name"], lead_start, lead_end)
                    due.append((user["id"], r["id"], kind, title, body, fmt(at)))
        return {"userId": user["id"], "due": due}

    found = run_read(find_due)

    # 2. 有新的才寫入（UNIQUE 讓同時兩個請求也不會重複產生）
    if found["due"]:
        def save(conn, now):
            conn.executemany(
                "INSERT OR IGNORE INTO notifications "
                "(user_id, reservation_id, type, title, body, created_at) VALUES (?, ?, ?, ?, ?, ?)",
                found["due"])
        run_write(save)

    # 3. 回傳清單
    def read_all(conn, now):
        rows = conn.execute(LIST_SQL, (found["userId"], MAX_LIST)).fetchall()
        return [to_item(row) for row in rows]

    return run_read(read_all)


@router.post("/{notification_id}/read")
def mark_read(notification_id: int, authorization: Optional[str] = Header(None)):
    """標示已讀。只能標自己的通知，別人的一律回找不到。"""
    def work(conn, now):
        user = require_user(conn, authorization)
        row = conn.execute("SELECT id FROM notifications WHERE id = ? AND user_id = ?",
                           (notification_id, user["id"])).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="找不到這則通知")
        conn.execute("UPDATE notifications SET read_at = COALESCE(read_at, ?) WHERE id = ?",
                     (fmt(now), notification_id))
        return {"ok": True}

    return run_write(work)


# -------------------------------------------------------------
# 管理者發送通知（後台「訂單管理」→ 信件）
# -------------------------------------------------------------

def add_notice(conn, user_id, reservation_id, kind, body, now, title=None):
    """系統（不是人工）直接發一則通知給某位使用者，例如櫃位維修取消預約、管理者幫忙延長租期。"""
    conn.execute(
        "INSERT INTO notifications (user_id, reservation_id, type, title, body, created_at) "
        "VALUES (?, ?, ?, ?, ?, ?)",
        (user_id, reservation_id, kind, title or TYPE_LABEL[kind], body, fmt(now)))


class AdminNoticeBody(BaseModel):
    orderNo: str      # 要通知哪一筆訂單的使用者
    category: str     # 'ops' 營運通知 | 'storage' 寄物託管 | 'change' 預約變動 | 'other' 其他
    message: str      # 內文（純文字，最多 500 字）


@router.post("/admin-send")
def admin_send(body: AdminNoticeBody, authorization: Optional[str] = Header(None)):
    """管理者對某筆訂單的使用者發一則通知，出現在對方的通知中心。只有管理者可以呼叫。"""
    if body.category not in ADMIN_TYPES:
        raise HTTPException(status_code=400, detail="請選擇通知類別")
    message = (body.message or "").strip()
    if not message:
        raise HTTPException(status_code=400, detail="請輸入通知內容")
    if len(message) > MAX_ADMIN_MESSAGE:
        raise HTTPException(status_code=400, detail=f"通知內容最多 {MAX_ADMIN_MESSAGE} 個字")

    def work(conn, now):
        from admin import log as admin_log      # 放在函式裡：admin.py 也會 import 這個檔案，避免互相 import
        admin = require_admin(conn, authorization)
        r = conn.execute("SELECT id, user_id FROM reservations WHERE order_no = ?",
                         (body.orderNo,)).fetchone()
        if r is None:
            raise HTTPException(status_code=404, detail="找不到這筆訂單")
        label = TYPE_LABEL[body.category]
        conn.execute(
            "INSERT INTO notifications (user_id, reservation_id, type, title, body, created_at) "
            "VALUES (?, ?, ?, ?, ?, ?)",
            (r["user_id"], r["id"], body.category, label, message, fmt(now)))
        admin_log(conn, admin, now, "notify_send", f"order:{body.orderNo}", f"類別：{label}")
        return {"ok": True}

    return run_write(work)