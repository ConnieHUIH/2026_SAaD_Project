"""
業務規則：依臺北捷運官方「置物櫃服務」規定
https://www.metro.taipei/cp.aspx?n=074C9E96AEC24806

1. 使用不滿 1 小時，以 1 小時計費              → billable_hours()、calculate_amount()
2. 存放逾 24 小時，物品會被移出、繼續收費保管 30 天 → MAX_RESERVATION_HOURS、settings.py、admin.py
3. 車站營運時間內提供寄物、取物（淡水站不限）     → in_service_hours()、validate_time_range()
"""

import math
from datetime import datetime, timedelta

MAX_RESERVATION_HOURS = 24  # 單次預約最長時數的上限（官方規定；後台可以設得更短，見 settings.py）
# 付款保留時間、保管天數、保管費等可以在管理者後台修改的參數，預設值在 settings.py
START_GRACE_MINUTES = 3      # 開始時間可以比現在早幾分鐘（避免前端送出「現在」時差幾秒被擋）
MAX_ACTIVE_RESERVATIONS = 3  # 每人同時最多幾筆「已付款、使用中」的預約（防止一個人佔走大量櫃位，組上可調整）
MAX_PENDING_PER_IP = 3       # 同一個 IP 同時最多保留幾格待付款（擋「註冊一堆假帳號、每個佔 1 格」）
                             # 同一個 Wi-Fi 的人會共用 IP，人多的地方可能要調高（見 throttle.py 說明）

PICKUP_GRACE_MINUTES = 1     # 取件緩衝時間：預約結束後，給使用者 1 分鐘完成取件及關櫃

def pickup_deadline(end):
    """
    取件的最終期限 = 預約結束時間 + 1 分鐘。
    超過這個時間才算逾期。
    """
    return end + timedelta(minutes=PICKUP_GRACE_MINUTES)

# 訂單狀態的中文說明（API 回傳 statusText 用）
STATUS_TEXT = {
    "pending_payment": "待付款",
    "paid": "已付款",
    "in_use": "使用中",
    "completed": "已取件",
    "moved": "逾期移出保管",
    "cancelled": "已取消",
    "expired": "逾時未付款",
    # 下面這個不存在資料庫裡，是 API 依時間判斷出來的（見 reservations.effective_status）
    "missed": "逾期未使用",
    "overdued": "逾期未取",
}
TIME_FORMAT = "%Y-%m-%d %H:%M:%S"


def to_local_naive(dt):
    """前端若送來帶時區的時間（例如 2026-11-10T06:00:00Z），轉成台灣本地時間、去掉時區。"""
    if dt.tzinfo is not None:
        return dt.astimezone().replace(tzinfo=None)
    return dt


def billable_hours(start, end):
    """計費時數：不滿 1 小時以 1 小時計（無條件進位，最少 1 小時）。"""
    seconds = (end - start).total_seconds()
    return max(1, math.ceil(seconds / 3600))


def calculate_amount(price_per_hour, start, end):
    """應付金額 = 計費時數 × 每小時價格。"""
    return billable_hours(start, end) * price_per_hour


def in_service_hours(dt, service_start, service_end, is_end=False):
    """
    判斷某個時間點是否在服務時間內。
    service_start / service_end 是 'HH:MM'；兩個都是 None 代表不限時間（例如淡水站）。
    取件時間（is_end=True）剛好是 00:00 時，視為當天的 24:00。
    """
    if service_start is None or service_end is None:
        return True
    hhmm = dt.strftime("%H:%M")
    if is_end:
        if hhmm == "00:00":
            hhmm = "24:00"
        return service_start < hhmm <= service_end
    return service_start <= hhmm < service_end


def validate_time_range(start, end, service_start=None, service_end=None, max_hours=MAX_RESERVATION_HOURS):
    """檢查預約時段，回傳錯誤訊息清單；空清單代表沒問題。max_hours = 後台設定的單次上限。"""
    errors = []
    if end <= start:
        errors.append("結束時間必須晚於開始時間")
    elif end - start > timedelta(hours=max_hours):
        errors.append(f"單次最多預約 {max_hours} 小時")

    if not in_service_hours(start, service_start, service_end):
        errors.append(f"開始（寄物）時間不在服務時間 {service_start}–{service_end} 內")
    if not in_service_hours(end, service_start, service_end, is_end=True):
        errors.append(f"結束（取件）時間不在服務時間 {service_start}–{service_end} 內")
    return errors


def validate_booking_time(start, end, service_start=None, service_end=None, now=None,
                          max_hours=MAX_RESERVATION_HOURS):
    """建立訂單、查可選櫃位時用：除了 validate_time_range 的檢查，開始時間也不能早於現在。"""
    now = now or datetime.now()
    errors = []
    if start < now - timedelta(minutes=START_GRACE_MINUTES):
        errors.append("開始時間不能早於現在")
    if start > now + timedelta(days=7):
        errors.append("只能預約 7 天內的櫃子")
    return errors + validate_time_range(start, end, service_start, service_end, max_hours)


def now_str():
    return datetime.now().strftime(TIME_FORMAT)


def fmt(dt):
    """datetime → 資料庫用的字串 'YYYY-MM-DD HH:MM:SS'。"""
    return dt.strftime(TIME_FORMAT)


def parse(text):
    """資料庫字串 → datetime。"""
    return datetime.strptime(text, TIME_FORMAT)


def to_iso(text):
    """資料庫字串 → API 回傳用的 'YYYY-MM-DDTHH:MM:SS'；None 保持 None。"""
    return text.replace(" ", "T") if text else None
