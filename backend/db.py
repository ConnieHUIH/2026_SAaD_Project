"""資料庫連線：所有程式都從這裡拿 SQLite 連線。"""

import sqlite3
from pathlib import Path

# 資料庫檔案放在 backend/ 資料夾裡；已列在 .gitignore，不會被上傳
DB_PATH = Path(__file__).resolve().parent / "locker.db"

# 資料表結構的版本：改了 schema.sql 上半部的資料表就把這個數字 +1，
# 大家啟動後端時會自動偵測到版本不同、重建資料庫
# （schema.sql 最下面「自動補上」那一段只是新增索引或資料表，不用改版本，見 schema.sql 說明）
SCHEMA_VERSION = 7

# 資料庫正在被別的請求寫入時，最多等幾秒再放棄（預設只等 5 秒，人多時會回 500）
BUSY_TIMEOUT_SECONDS = 15


def get_connection():
    conn = sqlite3.connect(DB_PATH, timeout=BUSY_TIMEOUT_SECONDS)
    conn.row_factory = sqlite3.Row             # 查詢結果可以用欄位名稱取值：row["name"]
    conn.execute("PRAGMA foreign_keys = ON")   # SQLite 預設不檢查外鍵，要每次打開
    return conn


def get_db_version():
    """回傳現有 locker.db 的結構版本；檔案不存在回傳 None。"""
    if not DB_PATH.exists():
        return None
    conn = get_connection()
    try:
        return conn.execute("PRAGMA user_version").fetchone()[0]
    finally:
        conn.close()
