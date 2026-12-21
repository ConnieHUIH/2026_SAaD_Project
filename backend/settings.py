"""
系統設定：管理者後台「系統設定」頁可以修改的營運參數。

- 價格存在 locker_sizes（本來就是後端計價的依據）
- 其他參數存在 system_settings 資料表；沒設定過的用 DEFAULTS
- 前台下單、取件、移出保管都會讀這裡，管理者儲存後馬上生效（已經成立的訂單金額不會變）
"""

from datetime import datetime

from rules import MAX_RESERVATION_HOURS, fmt

# 設定名稱 → (預設值, 最小值, 最大值, 中文名稱)
SETTINGS = {
    "max_booking_hours": (24, 1, MAX_RESERVATION_HOURS, "單次預約最長時間（小時）"),   # 官方上限 24 小時，資料表也有這個限制
    "payment_hold_minutes": (10, 1, 60, "付款保留時間（分鐘）"),
    "storage_fee_per_day": (100, 0, 10000, "移出保管每日保管費（元）"),
    "max_storage_days": (30, 1, 365, "移出保管最多保管天數"),
    "auto_move_threshold_hours": (24, 1, 168, "寄物超過幾小時可以移出保管"),
    "free_cancellation_minutes": (30, 0, 60, "免費取消緩衝時間（分鐘）"),                  # 目前只記錄，系統還沒有退款流程
    "warning_notice_hours_before_storage": (2, 1, 12, "移出保管前提前通知（小時）"),       # 目前只記錄，系統還沒有發簡訊
    "notify_before_start_minutes": (30, 5, 180, "租借開始前提醒（分鐘）"),                # 通知中心：快開始的提醒（notifications.py 使用）
    "notify_before_end_minutes": (10, 5, 180, "租借結束前提醒（分鐘）"),                  # 通知中心：快結束的提醒
}
PRICE_RANGE = (0, 1000)   # 每小時價格（元）


def get_settings(conn):
    """所有設定（沒設定過的用預設值）。"""
    values = {key: spec[0] for key, spec in SETTINGS.items()}
    for row in conn.execute("SELECT key, value FROM system_settings"):
        if row["key"] in SETTINGS:
            values[row["key"]] = int(row["value"])
    return values


def get_setting(conn, key):
    return get_settings(conn)[key]


def get_prices(conn):
    """{'large': 20, 'small': 10}"""
    return {r["size"]: r["price_per_hour"] for r in conn.execute("SELECT size, price_per_hour FROM locker_sizes")}


def check_value(key, value):
    """檢查一個設定值，回傳錯誤訊息或 None。"""
    _, low, high, label = SETTINGS[key]
    if not isinstance(value, int) or isinstance(value, bool) or not low <= value <= high:
        return f"{label}要是 {low}～{high} 的整數"
    return None


def save_settings(conn, values, admin_id):
    """寫入設定（呼叫的地方要先檢查過）。"""
    now = fmt(datetime.now())
    for key, value in values.items():
        conn.execute("""
            INSERT INTO system_settings (key, value, updated_at, updated_by) VALUES (?, ?, ?, ?)
            ON CONFLICT (key) DO UPDATE SET value = excluded.value,
                updated_at = excluded.updated_at, updated_by = excluded.updated_by""",
            (key, str(value), now, admin_id))
