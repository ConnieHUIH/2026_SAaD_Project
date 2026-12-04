"""
建立（或重建）資料庫 locker.db，並放入初始資料。

用法：python init_db.py
⚠️ 每次執行都會清空所有資料、重新建立。
"""

import secrets
from datetime import datetime, timedelta
from pathlib import Path

from db import DB_PATH, SCHEMA_VERSION, get_connection
from rules import TIME_FORMAT, calculate_amount
from security import hash_password
from seed_data import ADMIN_ACCOUNT, LOCKER_SIZES, PAYMENT_METHODS, STATIONS, USERS

SCHEMA_PATH = Path(__file__).resolve().parent / "schema.sql"
UPGRADE_MARKER = "@@ 自動補上 @@"


def upgrade_db():
    """
    後端每次啟動都會執行（不會清空資料）：
    1. 執行 schema.sql 最下面「自動補上」那一段，把新增的索引、資料表補進舊的資料庫
    2. 把資料庫切成 WAL 模式：有人在寫入時，其他人還是可以同時讀取（預設模式寫入時讀取要排隊）
       WAL 模式會在 locker.db 旁邊多出 locker.db-wal、locker.db-shm 兩個暫存檔，是正常的
    3. 確認管理者帳號 admin@gmail.com 存在（見 ensure_admin_account）
    """
    schema = SCHEMA_PATH.read_text(encoding="utf-8")
    marker_at = schema.find(UPGRADE_MARKER)
    if marker_at == -1:
        raise RuntimeError(f"schema.sql 裡找不到「{UPGRADE_MARKER}」記號")
    upgrade_sql = schema[schema.find("\n", marker_at) + 1:]

    conn = get_connection()
    try:
        conn.executescript(upgrade_sql)
        conn.execute("PRAGMA journal_mode = WAL")
        ensure_admin_account(conn)
        sync_stations(conn)
        conn.commit()
    finally:
        conn.close()


def sync_stations(conn):
    """
    每次啟動，把 seed_data.py 裡站點的名稱、地址、線路、座標、服務時間同步到資料庫（以 id 對應）。
    以前這些資料只在「建立資料庫」那一次寫入，之後改 seed_data.py 的座標，
    畫面上的站點位置不會變（首頁的站點是從後端 /api/stations 讀的）。
    只更新這幾個欄位，不動訂單、櫃位等資料，所以不會清空資料。
    """
    for station in STATIONS:
        conn.execute(
            """UPDATE stations
               SET name = ?, address = ?, line = ?, lat = ?, lng = ?,
                   service_start = ?, service_end = ?
               WHERE id = ?""",
            (station["name"], station["address"], station["line"], station["lat"], station["lng"],
             station["service_start"], station["service_end"], station["id"]),
        )


def ensure_admin_account(conn):
    """
    管理者帳號從 admin@test.com 改成 admin@gmail.com：舊的資料庫啟動時直接改名（密碼不變），
    都沒有的話就建立一個。admin@gmail.com 如果已經被別人註冊成一般會員，就不動它（不會自動升成管理者）。
    """
    email = ADMIN_ACCOUNT["email"]
    if conn.execute("SELECT 1 FROM users WHERE email = ?", (email,)).fetchone():
        return
    renamed = conn.execute(
        "UPDATE users SET email = ? WHERE email = 'admin@test.com' AND role = 'admin'", (email,)
    ).rowcount
    if not renamed:
        conn.execute(
            "INSERT INTO users (name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, 'admin')",
            (ADMIN_ACCOUNT["name"], email, ADMIN_ACCOUNT["phone"], hash_password(ADMIN_ACCOUNT["password"])),
        )


def init_db():
    conn = get_connection()
    try:
        # 1. 建立資料表，並記下結構版本（main.py 啟動時會比對）
        conn.executescript(SCHEMA_PATH.read_text(encoding="utf-8"))
        conn.execute(f"PRAGMA user_version = {SCHEMA_VERSION}")

        # 2. 櫃位尺寸與價格
        for item in LOCKER_SIZES:
            conn.execute(
                "INSERT INTO locker_sizes (size, name, price_per_hour, capacity_note) VALUES (?, ?, ?, ?)",
                (item["size"], item["name"], item["price_per_hour"], item["capacity_note"]),
            )
        price_of = {item["size"]: item["price_per_hour"] for item in LOCKER_SIZES}

        # 3. 付款方式
        for order, method in enumerate(PAYMENT_METHODS):
            conn.execute(
                """
                INSERT INTO payment_methods (code, name, sort_order, enabled)
                VALUES (?, ?, ?, 1)
                ON CONFLICT(code) DO UPDATE SET
                    name = excluded.name,
                    sort_order = excluded.sort_order,
                    enabled = 1
                 """,
                (method["code"], method["name"], order),
            )

        # 4. 帳號（有密碼的才雜湊後存起來）
        for user in USERS:
            password_hash = hash_password(user["password"]) if user["password"] else None
            conn.execute(
                "INSERT INTO users (name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, ?)",
                (user["name"], user["email"], user["phone"], password_hash, user["role"]),
            )
        demo_user_id = conn.execute(
            "SELECT id FROM users WHERE email = ?", ("demo@example.com",)
        ).fetchone()["id"]

        # 5. 站點、區域、櫃位，以及讓畫面和 stores.js 一樣的「使用中」示範預約
        now = datetime.now().replace(microsecond=0)
        start = now - timedelta(hours=1)
        end = now + timedelta(hours=2)
        order_seq = 0

        for station_order, station in enumerate(STATIONS):
            conn.execute(
                """INSERT INTO stations
                   (id, name, address, line, lat, lng, service_start, service_end, sort_order)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (station["id"], station["name"], station["address"], station["line"],
                 station["lat"], station["lng"], station["service_start"], station["service_end"],
                 station_order),
            )

            for zone_order, zone in enumerate(station["zones"]):
                zone_id = conn.execute(
                    "INSERT INTO zones (station_id, name, location, sort_order) VALUES (?, ?, ?, ?)",
                    (station["id"], zone["name"], zone["location"], zone_order),
                ).lastrowid

                for size in ("large", "small"):
                    prefix = "L" if size == "large" else "S"
                    for number in range(1, zone[size]["total"] + 1):
                        locker_id = conn.execute(
                            "INSERT INTO lockers (zone_id, size, code) VALUES (?, ?, ?)",
                            (zone_id, size, f"{prefix}{number:03d}"),
                        ).lastrowid

                        # 前 used 格放一筆「使用中」的示範預約
                        if number <= zone[size]["used"]:
                            order_seq += 1
                            conn.execute(
                                """INSERT INTO reservations
                                   (order_no, user_id, locker_id, start_time, end_time, amount,
                                    status, payment_method, paid_at, access_code, deposited_at)
                                   VALUES (?, ?, ?, ?, ?, ?, 'in_use', 'creditCard', ?, ?, ?)""",
                                (f"DEMO-{order_seq:04d}", demo_user_id, locker_id,
                                 start.strftime(TIME_FORMAT), end.strftime(TIME_FORMAT),
                                 calculate_amount(price_of[size], start, end),
                                 start.strftime(TIME_FORMAT),
                                 f"{secrets.randbelow(10**6):06d}",
                                 start.strftime(TIME_FORMAT)),
                            )

        conn.commit()
    finally:
        conn.close()


if __name__ == "__main__":
    init_db()
    conn = get_connection()
    try:
        counts = {
            table: conn.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0]
            for table in ("stations", "zones", "lockers", "locker_sizes",
                          "payment_methods", "users", "reservations", "sessions")
        }
    finally:
        conn.close()
    print(f"已建立資料庫（結構版本 {SCHEMA_VERSION}）：{DB_PATH}")
    for table, count in counts.items():
        print(f"  {table:<16}{count:>4} 筆")