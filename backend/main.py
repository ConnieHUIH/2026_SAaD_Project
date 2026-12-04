"""
台北捷運置物櫃線上預約系統：後端 API（FastAPI）

啟動：uvicorn main:app --reload        → http://localhost:8000
API 文件與測試頁：http://localhost:8000/docs
"""

from datetime import datetime, timedelta
from typing import Optional

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from availability import LOCKER_BLOCKED_SQL
from db import SCHEMA_VERSION, get_connection, get_db_version
from init_db import init_db, upgrade_db
from admin import router as admin_router
from auth import router as auth_router
from reservations import router as reservations_router
from notifications import router as notifications_router
from settings import get_settings
from rules import (billable_hours, calculate_amount, fmt, to_local_naive,
                   validate_booking_time, validate_time_range)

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
# 補上新增的索引、資料表，並切成 WAL 模式（不會清空資料，見 init_db.upgrade_db）
upgrade_db()

app = FastAPI(title="台北捷運置物櫃預約系統 API", version="0.4.0")

# 允許前端（Vite 開發伺服器，預設 5173 port）呼叫
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# 請求大小上限：這個系統送的都是很小的 JSON，超過 1MB 一定不正常，
# 在讀進記憶體之前就拒絕（不然有人一直送幾百 MB 的請求就能把伺服器記憶體吃光）
MAX_BODY_BYTES = 1024 * 1024


@app.middleware("http")
async def limit_body_size(request: Request, call_next):
    length = request.headers.get("content-length")
    if length is not None:
        if not length.isdigit() or int(length) > MAX_BODY_BYTES:
            return JSONResponse(status_code=413, content={"detail": "送出的資料太大"})
    elif "chunked" in request.headers.get("transfer-encoding", "").lower():
        # 分段傳送、事先不告訴我們有多大的請求：一般瀏覽器不會這樣送，直接拒絕
        return JSONResponse(status_code=411, content={"detail": "請求需要提供資料大小（Content-Length）"})
    return await call_next(request)


# 登入相關 API 寫在 auth.py，預約相關寫在 reservations.py
app.include_router(auth_router)
app.include_router(reservations_router)
app.include_router(notifications_router)
app.include_router(admin_router)


# -------------------------------------------------------------
# 共用查詢
# -------------------------------------------------------------

# 每個區、每種尺寸的總櫃數與「現在不能用」的櫃數。
# 「不能用」的判斷寫在 availability.py：維修中、已付款／使用中、逾時未取、待付款保留中
ZONE_USAGE_SQL = f"""
SELECT
    z.station_id,
    z.id        AS zone_id,
    z.name      AS zone_name,
    z.location  AS zone_location,
    l.size,
    COUNT(l.id) AS total,
    COALESCE(SUM(CASE WHEN {LOCKER_BLOCKED_SQL} THEN 1 ELSE 0 END), 0) AS used
FROM zones z
LEFT JOIN lockers l ON l.zone_id = z.id
WHERE :station_id IS NULL OR z.station_id = :station_id
GROUP BY z.id, l.size
ORDER BY z.sort_order, z.id
"""


def current_max_hours():
    """後台設定的單次預約上限（小時）。"""
    conn = get_connection()
    try:
        return get_settings(conn)["max_booking_hours"]
    finally:
        conn.close()


def now_window():
    """「現在」這一刻的查詢參數：[現在, 現在+1 秒)。"""
    now = datetime.now().replace(microsecond=0)
    return {"start": fmt(now), "end": fmt(now + timedelta(seconds=1)), "now": fmt(now)}


def load_stations(station_id=None):
    """
    回傳所有站點。格式和前端 stores.js 的 STORES 一樣，另外多了位置與服務時間。
    有給 station_id 就只算那一站（租借頁只需要一站，不用把全部站點都算一遍）。
    """
    conn = get_connection()
    try:
        station_rows = conn.execute(
            """SELECT id, name, address, line, lat, lng, service_start, service_end
               FROM stations WHERE :station_id IS NULL OR id = :station_id ORDER BY sort_order""",
            {"station_id": station_id},
        ).fetchall()
        usage_rows = conn.execute(ZONE_USAGE_SQL, {**now_window(), "station_id": station_id}).fetchall()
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
    stations = load_stations(station_id)
    if not stations:
        raise HTTPException(status_code=404, detail="找不到這個站點")
    return stations[0]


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


@app.get("/api/stations/{station_id}/lockers", tags=["站點"])
def list_station_lockers(
    station_id: str,
    start: datetime = Query(..., description="開始（寄物）時間，例如 2026-11-10T15:00"),
    end: datetime = Query(..., description="結束（取件）時間，例如 2026-11-10T17:00"),
):
    """
    租借頁用：這個站在指定時段的每一格櫃位能不能選，以及各尺寸剩幾格、要多少錢。
    """
    station = find_station(station_id)
    start, end = to_local_naive(start), to_local_naive(end)
    errors = validate_booking_time(start, end, station["serviceStart"], station["serviceEnd"],
                                   max_hours=current_max_hours())
    if errors:
        raise HTTPException(status_code=400, detail="；".join(errors))

    params = {"station_id": station_id, "start": fmt(start), "end": fmt(end),
              "now": fmt(datetime.now().replace(microsecond=0))}
    conn = get_connection()
    try:
        rows = conn.execute(f"""
            SELECT z.id AS zone_id, z.name AS zone_name, z.location AS zone_location,
                   l.id, l.code, l.size,
                   CASE WHEN {LOCKER_BLOCKED_SQL} THEN 0 ELSE 1 END AS available
            FROM zones z
            JOIN lockers l ON l.zone_id = z.id
            WHERE z.station_id = :station_id
            ORDER BY z.sort_order, z.id, l.size, l.code
        """, params).fetchall()
        size_rows = conn.execute(
            "SELECT size, name, price_per_hour FROM locker_sizes ORDER BY price_per_hour DESC"
        ).fetchall()
    finally:
        conn.close()

    zones = {}
    counts = {}
    for row in rows:
        zone = zones.setdefault(row["zone_id"], {
            "name": row["zone_name"], "location": row["zone_location"], "lockers": []})
        zone["lockers"].append({
            "id": row["id"], "code": row["code"], "size": row["size"],
            "available": bool(row["available"]),
        })
        c = counts.setdefault(row["size"], {"total": 0, "available": 0})
        c["total"] += 1
        c["available"] += row["available"]

    return {
        "station": {"id": station["id"], "name": station["name"]},
        "start": start.isoformat(timespec="seconds"),
        "end": end.isoformat(timespec="seconds"),
        "billableHours": billable_hours(start, end),
        "sizes": [
            {
                "size": s["size"],
                "name": s["name"],
                "pricePerHour": s["price_per_hour"],
                "amount": calculate_amount(s["price_per_hour"], start, end),
                "total": counts.get(s["size"], {}).get("total", 0),
                "available": counts.get(s["size"], {}).get("available", 0),
            }
            for s in size_rows
        ],
        "zones": list(zones.values()),
    }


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
    規則：不滿 1 小時以 1 小時計；單次上限依後台設定（最多 24 小時）；寄物、取件都要在車站服務時間內。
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

    errors = validate_time_range(start, end, service_start, service_end, max_hours=current_max_hours())
    if errors:
        raise HTTPException(status_code=400, detail="；".join(errors))

    hours = billable_hours(start, end)
    return {
        "size": size,
        "sizeName": size_row["name"],
        "start": start.isoformat(timespec="seconds"),
        "end": end.isoformat(timespec="seconds"),
        "billableHours": hours,
        "pricePerHour": size_row["price_per_hour"],
        "amount": hours * size_row["price_per_hour"],
    }