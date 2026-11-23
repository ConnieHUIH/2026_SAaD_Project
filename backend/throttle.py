"""
次數限制：防止有人用程式一直猜密碼、大量註冊假帳號。

| 種類（kind）   | 用什麼來算（key）  | 上限                         |
|----------------|--------------------|------------------------------|
| login          | Email + IP         | 15 分鐘內錯 5 次 → 鎖 15 分鐘 |
| login_ip       | IP                 | 15 分鐘內錯 20 次 → 鎖 15 分鐘（擋「拿同一個密碼試很多帳號」） |
| unlock         | 訂單編號           | 15 分鐘內錯 5 次 → 鎖 15 分鐘（6 位數開櫃密碼只有 100 萬組） |
| register_ip    | IP                 | 1 小時內註冊 10 次 → 鎖 1 小時（擋大量註冊假帳號） |

- 登入的鎖用「Email + IP」：壞人從自己的電腦亂打你的 Email，只會鎖住他自己那台，你照樣能登入
- 不存在的 Email 一樣會被算、被鎖，沒辦法從「有沒有被鎖」反推哪些 Email 有註冊
- 紀錄存在資料表 failed_attempts（見 schema.sql），後端重啟不會歸零，開多個後端程序也能共用
- 過期的紀錄會自動清掉，不會越積越多

⚠️ 用 IP 判斷的取捨：同一個網路（例如車站、學校的 Wi-Fi，或手機網路）的人在外面看起來是同一個 IP，
   人多時可能被一起限制。真正的解法是簡訊驗證碼（見 README「正式上線還需要做的」）。
"""

from datetime import timedelta

from fastapi import HTTPException

from rules import fmt, parse

# 種類 → (幾次, 幾分鐘內, 鎖幾分鐘)
LIMITS = {
    "login": (5, 15, 15),
    "login_ip": (20, 15, 15),
    "unlock": (5, 15, 15),
    "register_ip": (10, 60, 60),
}

# 正式上線把後端放在 nginx 等反向代理後面時，後端看到的連線都來自代理，
# 要把代理的 IP 填進來，才會改看代理轉來的 X-Forwarded-For（使用者真正的 IP）；
# nginx 那邊要設定 proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
# 沒有填的話一律不相信 X-Forwarded-For（不然任何人都能在 header 裡假造 IP 繞過限制）。
# 開發時前端經過 Vite 轉送，大家都是 127.0.0.1，不用填。
TRUSTED_PROXIES = set()


def _forwarded_hosts(request):
    """X-Forwarded-For 裡的每個 IP：原本的寫法和去掉 port 的寫法都列進來（不同版本的 uvicorn 取法不同）。"""
    hosts = []
    for value in request.headers.getlist("x-forwarded-for"):
        for item in value.split(","):
            item = item.strip()
            if not item:
                continue
            hosts.append(item)
            if item.startswith("["):                    # [IPv6]:port
                hosts.append(item[1:item.find("]")] if "]" in item else item[1:])
            elif item.count(":") == 1:                  # IPv4:port
                hosts.append(item.split(":")[0])
    return hosts


def client_ip(request):
    """
    這個請求是從哪個 IP 來的。

    注意：uvicorn 預設會「相信本機送來的 X-Forwarded-For」，在我們的程式碼看到之前，
    就把來源 IP 換成 header 裡寫的值。開發時所有請求都經過本機的 Vite 轉送，
    而 Vite 會把瀏覽器送的 header 原封不動轉過來，等於任何人都能自己寫一個假 IP。
    所以沒有設定 TRUSTED_PROXIES 時，只要看到來源 IP 是從 X-Forwarded-For 換來的，就不採用，
    改當成「本機」（uvicorn 只會替本機的連線換 IP）。
    """
    peer = request.client.host if request.client else "unknown"
    forwarded = _forwarded_hosts(request)
    if not TRUSTED_PROXIES:
        return "127.0.0.1" if peer in forwarded else peer
    if peer in TRUSTED_PROXIES:
        for ip in reversed(forwarded):          # 從最後一個（離我們最近的代理加的）往前找
            if ip not in TRUSTED_PROXIES:
                return ip
    return peer


def ensure_not_locked(conn, kind, key, now, message):
    """被鎖定中就回 429（Too Many Requests），訊息後面會加上還要等幾分鐘。"""
    row = conn.execute(
        "SELECT locked_until FROM failed_attempts WHERE kind = ? AND key = ?", (kind, key)
    ).fetchone()
    if row and row["locked_until"] and parse(row["locked_until"]) > now:
        seconds = (parse(row["locked_until"]) - now).total_seconds()
        minutes = max(1, -(-int(seconds) // 60))   # 無條件進位
        raise HTTPException(status_code=429, detail=f"{message}，請 {minutes} 分鐘後再試")


def record_attempt(conn, kind, key, now):
    """
    記一次（失敗的登入、錯的開櫃密碼、一次註冊）；回傳「還剩幾次」（0 代表這次之後已被鎖定）。
    注意：呼叫的地方接著要回錯誤（raise）的話，要先 conn.commit()，不然這筆紀錄會跟著被 rollback。
    """
    max_count, window_minutes, lock_minutes = LIMITS[kind]
    cleanup(conn, now)
    row = conn.execute(
        "SELECT fail_count, first_failed_at FROM failed_attempts WHERE kind = ? AND key = ?", (kind, key)
    ).fetchone()
    if row is None or parse(row["first_failed_at"]) <= now - timedelta(minutes=window_minutes):
        count, first = 1, now          # 第一次，或上一輪已經過了時間範圍：重新計算
    else:
        count, first = row["fail_count"] + 1, parse(row["first_failed_at"])
    locked_until = fmt(now + timedelta(minutes=lock_minutes)) if count >= max_count else None

    conn.execute("""
        INSERT INTO failed_attempts (kind, key, fail_count, first_failed_at, locked_until)
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT (kind, key) DO UPDATE SET
            fail_count = excluded.fail_count,
            first_failed_at = excluded.first_failed_at,
            locked_until = excluded.locked_until""",
        (kind, key, count, fmt(first), locked_until))
    return max(0, max_count - count)


def clear_attempts(conn, kind, key):
    """成功了就把紀錄清掉。"""
    conn.execute("DELETE FROM failed_attempts WHERE kind = ? AND key = ?", (kind, key))


def cleanup(conn, now):
    """清掉已經沒有作用的紀錄：沒被鎖（或已解鎖），而且已經超過它的計算時間範圍。"""
    for kind, (_, window_minutes, _) in LIMITS.items():
        conn.execute("""
            DELETE FROM failed_attempts
            WHERE kind = ? AND first_failed_at <= ? AND (locked_until IS NULL OR locked_until <= ?)""",
            (kind, fmt(now - timedelta(minutes=window_minutes)), fmt(now)))
    # 不在上面清單裡的舊種類（以前版本留下的）也一併清掉
    conn.execute(f"DELETE FROM failed_attempts WHERE kind NOT IN ({','.join('?' * len(LIMITS))})",
                 tuple(LIMITS))
