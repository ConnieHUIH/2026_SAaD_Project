"""
登入、註冊 API

流程：
1. 註冊：POST /api/auth/register（name、email、phone、password）→ 密碼雜湊後存進 users
2. 登入：POST /api/auth/login（email、password）→ 回傳 token
3. 之後的請求在 header 帶上  Authorization: Bearer <token>  就代表「這個人」
4. 登出：POST /api/auth/logout → token 失效
5. 個人檔案：GET / PATCH /api/auth/me（查看、修改姓名與手機）、POST /api/auth/change-password

資安（次數限制的細節見 throttle.py）：
- 同一個 Email 從同一個 IP 密碼錯 5 次會鎖 15 分鐘；同一個 IP 不管試哪些帳號，錯 20 次也會鎖 15 分鐘
  （擋「拿 123456 這種常見密碼對很多帳號各試一次」）
- 同一個 IP 一小時內最多註冊 10 個帳號（擋大量註冊假帳號）
- 新密碼至少 8 個字元、不能是常見密碼（見 security.new_password_problem）
- 帳號存不存在，登入失敗的訊息和回應時間都一樣，沒辦法藉此猜出哪些 Email 有註冊
- 各欄位有長度上限，避免有人塞超大資料拖慢伺服器
"""

import re
import sqlite3
from datetime import datetime, timedelta
from typing import Optional

from fastapi import APIRouter, Header, HTTPException, Request
from pydantic import BaseModel

from db import get_connection
from rules import fmt, to_iso
from security import (MAX_PASSWORD_LENGTH, hash_password, hash_token, new_password_problem,
                      new_token, verify_password)
from throttle import clear_attempts, client_ip, ensure_not_locked, record_attempt

router = APIRouter(prefix="/api/auth", tags=["登入"])

SESSION_DAYS = 7            # 登入後幾天內不用重新登入
MAX_NAME_LENGTH = 30
MAX_EMAIL_LENGTH = 254      # Email 的標準長度上限
LOCKED_MESSAGE = "密碼錯誤次數過多，帳號暫時鎖定"
IP_LOCKED_MESSAGE = "這個網路登入失敗太多次，暫時無法登入"
REGISTER_LOCKED_MESSAGE = "這個網路註冊太多帳號了，暫時無法註冊"
EMAIL_PATTERN = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


# -------------------------------------------------------------
# 前端送來的資料格式
# -------------------------------------------------------------

class RegisterBody(BaseModel):
    name: str
    email: str
    password: str
    phone: Optional[str] = None    # 必填（逾時、櫃位異常時聯絡用），沒傳會回 400


class LoginBody(BaseModel):
    email: str
    password: str


class UpdateProfileBody(BaseModel):
    name: Optional[str] = None     # 沒傳就不改
    phone: Optional[str] = None    # 沒傳就不改；不能改成空白


class ChangePasswordBody(BaseModel):
    currentPassword: str
    newPassword: str


# -------------------------------------------------------------
# 共用：從 Authorization header 找出目前登入的使用者（其他 API 也會用）
# -------------------------------------------------------------

def public_user(row):
    """回傳給前端的使用者資料（不含密碼）。"""
    return {"id": row["id"], "name": row["name"], "email": row["email"],
            "phone": row["phone"], "role": row["role"], "createdAt": to_iso(row["created_at"])}


def parse_bearer(authorization):
    """'Bearer abc123' → 'abc123'；格式不對回傳 None。"""
    if not authorization:
        return None
    scheme, _, token = authorization.partition(" ")
    if scheme.lower() != "bearer" or not token.strip():
        return None
    return token.strip()


def find_user_by_token(conn, authorization):
    """
    有帶 header：token 有效就回傳使用者那一列；無效或過期就丟 401。
    沒帶 header：回傳 None（交給呼叫的人決定要不要允許）。
    """
    if not authorization:
        return None
    token = parse_bearer(authorization)
    row = None
    if token:
        row = conn.execute("""
            SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id
            WHERE s.token_hash = ? AND s.expires_at > ?""",
            (hash_token(token), fmt(datetime.now()))).fetchone()
    if row is None:
        raise HTTPException(status_code=401, detail="登入已失效，請重新登入")
    return row


def require_user(conn, authorization):
    """一定要登入的 API 用：沒帶 token 也回 401。"""
    row = find_user_by_token(conn, authorization)
    if row is None:
        raise HTTPException(status_code=401, detail="請先登入")
    return row


def require_admin(conn, authorization):
    """管理者後台的 API 用：沒登入回 401，不是管理者回 403。"""
    row = require_user(conn, authorization)
    if row["role"] != "admin":
        raise HTTPException(status_code=403, detail="只有管理者可以使用這個功能")
    return row


def user_status(conn, user_id):
    """會員狀態：active（正常）或 suspended（被管理者停權）。"""
    row = conn.execute("SELECT status FROM user_status WHERE user_id = ?", (user_id,)).fetchone()
    return row["status"] if row else "active"


def ensure_not_suspended(conn, user):
    """被停權的會員不能預約、付款（還是可以登入查看訂單、到現場取件）。"""
    if user_status(conn, user["id"]) == "suspended":
        raise HTTPException(status_code=403, detail="帳號已被停權，暫時無法預約，請洽客服")


def ensure_not_admin(user):
    """
    管理者帳號只用來管理，不能預約（站務人員自己要寄物請用一般會員帳號）。
    這樣管理者的訂單不會混進營運報表，也不會有「自己處理自己的訂單」的情況。
    只擋建立新預約；會員管理那邊也不讓有進行中訂單的人升成管理者，所以管理者不會有卡住的訂單。
    """
    if user["role"] == "admin":
        raise HTTPException(status_code=403, detail="管理者帳號不能預約，請改用一般會員帳號")


def check_password_failure(conn, account_key, ip, now, wrong_message="帳號或密碼錯誤", wrong_status=401):
    """
    密碼錯了：帳號（Email|IP）和 IP 各記一次，存起來之後丟出錯誤。
    不存在的 Email 也照樣計算、照樣鎖，回應跟存在的帳號一模一樣。
    """
    account_left = record_attempt(conn, "login", account_key, now)
    ip_left = record_attempt(conn, "login_ip", ip, now)
    conn.commit()   # 先存下失敗次數，下面丟出錯誤時才不會不見
    if not account_left:
        raise HTTPException(status_code=429, detail=f"{LOCKED_MESSAGE}，請 15 分鐘後再試")
    if not ip_left:
        raise HTTPException(status_code=429, detail=f"{IP_LOCKED_MESSAGE}，請 15 分鐘後再試")
    raise HTTPException(status_code=wrong_status, detail=wrong_message)


MOBILE_PATTERN = re.compile(r"^09\d{8}$")   # 台灣手機：09 開頭共 10 碼


def normalize_phone(raw):
    """'0912-345 678' → '0912345678'；空白回 400「請輸入手機號碼」，格式不對回 400。"""
    if raw and len(raw) > 20:
        raise HTTPException(status_code=400, detail="手機號碼格式不正確（例如 0912345678）")
    digits = re.sub(r"[\s\-]", "", raw or "")
    if not digits:
        raise HTTPException(status_code=400, detail="請輸入手機號碼")
    if not MOBILE_PATTERN.match(digits):
        raise HTTPException(status_code=400, detail="手機號碼格式不正確（例如 0912345678）")
    return digits


# -------------------------------------------------------------
# API
# -------------------------------------------------------------

@router.post("/register", status_code=201)
def register(body: RegisterBody, request: Request):
    """註冊新帳號（註冊完需要再登入）。同一個 IP 一小時內最多註冊 10 次。"""
    name = body.name.strip()
    email = body.email.strip().lower()
    if not name:
        raise HTTPException(status_code=400, detail="請輸入姓名")
    if len(name) > MAX_NAME_LENGTH:
        raise HTTPException(status_code=400, detail=f"姓名最多 {MAX_NAME_LENGTH} 個字")
    if len(email) > MAX_EMAIL_LENGTH or not EMAIL_PATTERN.match(email):
        raise HTTPException(status_code=400, detail="Email 格式不正確")
    phone = normalize_phone(body.phone)
    problem = new_password_problem(body.password, email)
    if problem:
        raise HTTPException(status_code=400, detail=problem)

    ip = client_ip(request)
    now = datetime.now().replace(microsecond=0)
    conn = get_connection()
    try:
        ensure_not_locked(conn, "register_ip", ip, now, REGISTER_LOCKED_MESSAGE)
        # 註冊成功、或 Email 已被註冊，都算一次（後者也擋「一直註冊來確認哪些 Email 有帳號」）
        record_attempt(conn, "register_ip", ip, now)
        try:
            user_id = conn.execute(
                "INSERT INTO users (name, email, phone, password_hash, role, created_at) "
                "VALUES (?, ?, ?, ?, 'user', ?)",
                (name, email, phone, hash_password(body.password), fmt(now)),
            ).lastrowid
        except sqlite3.IntegrityError:
            conn.commit()   # 先存下註冊次數
            raise HTTPException(status_code=409, detail="此 Email 已被註冊")
        conn.commit()
        row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
    finally:
        conn.close()
    return {"user": public_user(row)}


@router.post("/login")
def login(body: LoginBody, request: Request):
    """
    登入成功回傳 token 和使用者資料。
    同一個 Email 從同一個 IP 錯 5 次、或同一個 IP 總共錯 20 次，會鎖 15 分鐘。
    """
    email = body.email.strip().lower()
    if len(email) > MAX_EMAIL_LENGTH or len(body.password) > MAX_PASSWORD_LENGTH:
        raise HTTPException(status_code=401, detail="帳號或密碼錯誤")
    ip = client_ip(request)
    account_key = f"{email}|{ip}"
    now = datetime.now().replace(microsecond=0)
    conn = get_connection()
    try:
        ensure_not_locked(conn, "login_ip", ip, now, IP_LOCKED_MESSAGE)
        ensure_not_locked(conn, "login", account_key, now, LOCKED_MESSAGE)
        row = conn.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()
        # 帳號不存在時 verify_password 也會花一樣的時間（見 security.py）
        if not verify_password(body.password, row["password_hash"] if row else None):
            check_password_failure(conn, account_key, ip, now)   # 一定會丟出錯誤
        # 只清這個帳號的紀錄；IP 的失敗次數不清，不然壞人登入自己的帳號就能把 IP 的次數歸零
        clear_attempts(conn, "login", account_key)

        token = new_token()
        expires = now + timedelta(days=SESSION_DAYS)
        conn.execute("DELETE FROM sessions WHERE expires_at <= ?", (fmt(now),))  # 順便清掉過期的
        conn.execute(
            "INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)",
            (hash_token(token), row["id"], fmt(now), fmt(expires)),
        )
        conn.commit()
    finally:
        conn.close()
    return {"token": token, "expiresAt": to_iso(fmt(expires)), "user": public_user(row)}


@router.get("/me")
def me(authorization: Optional[str] = Header(None)):
    """查目前登入的是誰；沒登入或 token 失效回 401。"""
    conn = get_connection()
    try:
        row = find_user_by_token(conn, authorization)
    finally:
        conn.close()
    if row is None:
        raise HTTPException(status_code=401, detail="尚未登入")
    return {"user": public_user(row)}


@router.patch("/me")
def update_me(body: UpdateProfileBody, authorization: Optional[str] = Header(None)):
    """修改自己的姓名、手機（Email 是帳號，不能改）。"""
    conn = get_connection()
    try:
        row = require_user(conn, authorization)
        name, phone = row["name"], row["phone"]
        if body.name is not None:
            name = body.name.strip()
            if not name:
                raise HTTPException(status_code=400, detail="姓名不能空白")
            if len(name) > MAX_NAME_LENGTH:
                raise HTTPException(status_code=400, detail=f"姓名最多 {MAX_NAME_LENGTH} 個字")
        if body.phone is not None:
            phone = normalize_phone(body.phone)
        conn.execute("UPDATE users SET name = ?, phone = ? WHERE id = ?", (name, phone, row["id"]))
        conn.commit()
        updated = conn.execute("SELECT * FROM users WHERE id = ?", (row["id"],)).fetchone()
    finally:
        conn.close()
    return {"user": public_user(updated)}


@router.post("/change-password")
def change_password(body: ChangePasswordBody, request: Request,
                    authorization: Optional[str] = Header(None)):
    """修改密碼：要輸入目前密碼；改完後，其他裝置上的登入會失效（這台保持登入）。"""
    conn = get_connection()
    try:
        row = require_user(conn, authorization)
        now = datetime.now().replace(microsecond=0)
        ip = client_ip(request)
        account_key = f"{row['email']}|{ip}"
        # 跟登入共用失敗次數：拿到別人登入狀態的人，也不能在這裡一直猜目前密碼
        ensure_not_locked(conn, "login_ip", ip, now, IP_LOCKED_MESSAGE)
        ensure_not_locked(conn, "login", account_key, now, LOCKED_MESSAGE)
        if len(body.currentPassword) > MAX_PASSWORD_LENGTH or \
                not verify_password(body.currentPassword, row["password_hash"]):
            check_password_failure(conn, account_key, ip, now, wrong_message="目前密碼不正確",
                                   wrong_status=400)
        clear_attempts(conn, "login", account_key)
        problem = new_password_problem(body.newPassword, row["email"])
        if problem:
            raise HTTPException(status_code=400, detail=problem.replace("密碼", "新密碼", 1))
        if body.newPassword == body.currentPassword:
            raise HTTPException(status_code=400, detail="新密碼不能跟目前密碼一樣")
        conn.execute("UPDATE users SET password_hash = ? WHERE id = ?",
                     (hash_password(body.newPassword), row["id"]))
        conn.execute("DELETE FROM sessions WHERE user_id = ? AND token_hash != ?",
                     (row["id"], hash_token(parse_bearer(authorization))))
        conn.commit()
    finally:
        conn.close()
    return {"ok": True}


@router.post("/logout")
def logout(authorization: Optional[str] = Header(None)):
    """登出：讓這組 token 失效（沒帶或已失效也回成功）。"""
    token = parse_bearer(authorization)
    if token:
        conn = get_connection()
        try:
            conn.execute("DELETE FROM sessions WHERE token_hash = ?", (hash_token(token),))
            conn.commit()
        finally:
            conn.close()
    return {"ok": True}
