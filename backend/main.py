"""
台北捷運置物櫃線上預約系統：後端 API（FastAPI）

啟動：uvicorn main:app --reload        → http://localhost:8000
API 文件與測試頁：http://localhost:8000/docs
"""

from datetime import datetime
from typing import Optional

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from db import SCHEMA_VERSION, get_connection, get_db_version
from init_db import init_db
from rules import billable_hours, now_str, to_local_naive, validate_time_range

# -------------------------------------------------------------
# 啟動時檢查資料庫：沒有就建立；結構版本不同（有人改了 schema.sql）就重建
# -------------------------------------------------------------
_db_version = get_db_version()
if _db_version is None:
    print("找不到 locker.db，自動建立資料庫並放入初始資料…")
    init_db()
elif _db_version != SCHEMA_VERSION:
    print(f"資料庫結構已更新（第 {_db_version} 版 → 第 {SCHEMA_VERSION} 版），"
          "重新建立 locker.db（舊資料會清空）…")
    init_db()

app = FastAPI(title="台北捷運置物櫃預約系統 API", version="0.2.0")

# 允許前端（Vite 開發伺服器，預設 5173 port）呼叫
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)


# -------------------------------------------------------------
# 共用查詢
# -------------------------------------------------------------

# 每個區、每種尺寸的總櫃數與「現在不能用」的櫃數。
# 一格櫃子在以下任一情況算 used：
#   1. 櫃子本身維修中（lockers.status = 'maintenance'）
#   2. 有 in_use 的預約（東西還在裡面；取件 completed 或被移出 moved 之後才釋出）
#   3. 有 paid 的預約，而且現在落在它的 start_time ~ end_time 之間
ZONE_USAGE_SQL = """
SELECT
    z.station_id,
    z.id        AS zone_id,
    z.name      AS zone_name,
    z.location  AS zone_location,
    l.size,
    COUNT(l.id) AS total,
    COALESCE(SUM(
        CASE WHEN l.status = 'maintenance' OR EXISTS (
            SELECT 1 FROM reservations r
            WHERE r.locker_id = l.id
              AND (
                    r.status = 'in_use'
                 OR (r.status = 'paid' AND r.start_time <= :now AND r.end_time > :now)
              )
        ) THEN 1 ELSE 0 END
    ), 0) AS used
FROM zones z
LEFT JOIN lockers l ON l.zone_id = z.id
GROUP BY z.id, l.size
ORDER BY z.sort_order, z.id
"""


def load_stations():
    """回傳所有站點。格式和前端 stores.js 的 STORES 一樣，另外多了位置與服務時間。"""
    conn = get_connection()
    try:
        station_rows = conn.execute(
            """SELECT id, name, address, line, lat, lng, service_start, service_end
               FROM stations ORDER BY sort_order"""
        ).fetchall()
        usage_rows = conn.execute(ZONE_USAGE_SQL, {"now": now_str()}).fetchall()
    finally:
        conn.close()

    # 先把每個區整理成 {name, location, large: {total, used}, small: {total, used}}
    zones_by_station = {}
    for row in usage_rows:
        zones = zones_by_station.setdefault(row["station_id"], {})
        zone = zones.setdefault(row["zone_id"], {
            "name": row["zone_name"],
            "location": row["zone_location"],
            "large": {"total": 0, "used": 0},
            "small": {"total": 0, "used": 0},
        })
        if row["size"] is not None:  # 沒有任何櫃子的區，size 會是 NULL
            zone[row["size"]] = {"total": row["total"], "used": row["used"]}

    return [
        {
            "id": s["id"],
            "name": s["name"],
            "address": s["address"],
            "line": s["line"],
            "zones": list(zones_by_station.get(s["id"], {}).values()),
            "lat": s["lat"],
            "lng": s["lng"],
            "serviceStart": s["service_start"],   # None 代表不限時間
            "serviceEnd": s["service_end"],
        }
        for s in station_rows
    ]


def find_station(station_id):
    for station in load_stations():
        if station["id"] == station_id:
            return station
    raise HTTPException(status_code=404, detail="找不到這個站點")


# -------------------------------------------------------------
# API：系統
# -------------------------------------------------------------

@app.get("/api/health", tags=["系統"])
def health():
    """確認後端有沒有活著。"""
    return {"status": "ok"}


# -------------------------------------------------------------
# API：站點
# -------------------------------------------------------------

@app.get("/api/stations", tags=["站點"])
def list_stations():
    """所有站點與各區大小櫃的總數／使用中數量（首頁地圖用）。"""
    return load_stations()


@app.get("/api/stations/{station_id}", tags=["站點"])
def get_station(station_id: str):
    """單一站點（租借頁用），例如 /api/stations/store-taipei-station。"""
    return find_station(station_id)


# -------------------------------------------------------------
# API：計價與付款
# -------------------------------------------------------------

@app.get("/api/locker-sizes", tags=["計價與付款"])
def list_locker_sizes():
    """櫃位尺寸、每小時價格、可放什麼（租借頁顯示尺寸說明用）。"""
    conn = get_connection()
    try:
        rows = conn.execute(
            """SELECT size, name, price_per_hour, capacity_note
               FROM locker_sizes ORDER BY price_per_hour DESC"""
        ).fetchall()
    finally:
        conn.close()
    return [
        {"size": r["size"], "name": r["name"],
         "pricePerHour": r["price_per_hour"], "capacityNote": r["capacity_note"]}
        for r in rows
    ]


@app.get("/api/payment-methods", tags=["計價與付款"])
def list_payment_methods():
    """可用的付款方式（付款頁的選項）。"""
    conn = get_connection()
    try:
        rows = conn.execute(
            "SELECT code, name FROM payment_methods WHERE enabled = 1 ORDER BY sort_order"
        ).fetchall()
    finally:
        conn.close()
    return [{"code": r["code"], "name": r["name"]} for r in rows]


@app.get("/api/quote", tags=["計價與付款"])
def quote(
    size: str = Query(..., description="large 或 small"),
    start: datetime = Query(..., description="開始（寄物）時間，例如 2026-11-10T14:00"),
    end: datetime = Query(..., description="結束（取件）時間，例如 2026-11-10T16:30"),
    station_id: Optional[str] = Query(None, description="有給的話，會一併檢查是否在該站服務時間內"),
):
    """
    試算金額（租借頁選時段時即時顯示用，不會建立訂單）。
    規則：不滿 1 小時以 1 小時計；單次最多 24 小時；寄物、取件都要在車站服務時間內。
    """
    start, end = to_local_naive(start), to_local_naive(end)

    conn = get_connection()
    try:
        size_row = conn.execute(
            "SELECT name, price_per_hour FROM locker_sizes WHERE size = ?", (size,)
        ).fetchone()
    finally:
        conn.close()
    if size_row is None:
        raise HTTPException(status_code=400, detail="size 只能是 large 或 small")

    service_start = service_end = None
    if station_id is not None:
        station = find_station(station_id)
        service_start, service_end = station["serviceStart"], station["serviceEnd"]

    errors = validate_time_range(start, end, service_start, service_end)
    if errors:
        raise HTTPException(status_code=400, detail="；".join(errors))

    hours = billable_hours(start, end)
    return {
        "size": size,
        "sizeName": size_row["name"],
        "start": start.isoformat(timespec="minutes"),
        "end": end.isoformat(timespec="minutes"),
        "billableHours": hours,
        "pricePerHour": size_row["price_per_hour"],
        "amount": hours * size_row["price_per_hour"],
    }
