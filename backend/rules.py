"""
業務規則：依臺北捷運官方「置物櫃服務」規定
https://www.metro.taipei/cp.aspx?n=074C9E96AEC24806

1. 使用不滿 1 小時，以 1 小時計費              → billable_hours()、calculate_amount()
2. 存放逾 24 小時，物品會被移出、繼續收費保管 30 天 → MAX_RESERVATION_HOURS、OVERDUE_STORAGE_DAYS
3. 車站營運時間內提供寄物、取物（淡水站不限）     → in_service_hours()、validate_time_range()
"""

import math
from datetime import datetime, timedelta

MAX_RESERVATION_HOURS = 24   # 單次預約最長時數
OVERDUE_STORAGE_DAYS = 30    # 逾期移出後，繼續收費保管的天數上限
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


def validate_time_range(start, end, service_start=None, service_end=None):
    """檢查預約時段，回傳錯誤訊息清單；空清單代表沒問題。"""
    errors = []
    if end <= start:
        errors.append("結束時間必須晚於開始時間")
    elif end - start > timedelta(hours=MAX_RESERVATION_HOURS):
        errors.append(f"單次最多預約 {MAX_RESERVATION_HOURS} 小時")

    if not in_service_hours(start, service_start, service_end):
        errors.append(f"開始（寄物）時間不在服務時間 {service_start}–{service_end} 內")
    if not in_service_hours(end, service_start, service_end, is_end=True):
        errors.append(f"結束（取件）時間不在服務時間 {service_start}–{service_end} 內")
    return errors


def now_str():
    return datetime.now().strftime(TIME_FORMAT)
