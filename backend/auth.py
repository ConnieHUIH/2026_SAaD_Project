"""
登入、註冊 API

流程：
1. 註冊：POST /api/auth/register（name、email、phone、password）→ 密碼雜湊後存進 users
2. 登入：POST /api/auth/login（email、password）→ 回傳 token
3. 之後的請求在 header 帶上  Authorization: Bearer <token>  就代表「這個人」
4. 登出：POST /api/auth/logout → token 失效
5. 個人檔案：GET / PATCH /api/auth/me（查看、修改姓名與手機）、POST /api/auth/change-password
"""

import re
import sqlite3
from datetime import datetime, timedelta
from typing import Optional

from fastapi import APIRouter, Header, HTTPException
from pydantic import BaseModel

from db import get_connection
from rules import fmt, to_iso
from security import hash_password, hash_token, new_token, verify_password

router = APIRouter(prefix="/api/auth", tags=["登入"])

SESSION_DAYS = 7            # 登入後幾天內不用重新登入
MIN_PASSWORD_LENGTH = 6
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


MOBILE_PATTERN = re.compile(r"^09\d{8}$")   # 台灣手機：09 開頭共 10 碼


def normalize_phone(raw):
    """'0912-345 678' → '0912345678'；空白回 400「請輸入手機號碼」，格式不對回 400。"""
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
def register(body: RegisterBody):
    """註冊新帳號（註冊完需要再登入）。"""
    name = body.name.strip()
    email = body.email.strip().lower()
    if not name:
        raise HTTPException(status_code=400, detail="請輸入姓名")
    if not EMAIL_PATTERN.match(email):
        raise HTTPException(status_code=400, detail="Email 格式不正確")
    phone = normalize_phone(body.phone)
    if len(body.password) < MIN_PASSWORD_LENGTH:
        raise HTTPException(status_code=400, detail=f"密碼至少要 {MIN_PASSWORD_LENGTH} 個字元")

    conn = get_connection()
    try:
        try:
            user_id = conn.execute(
                "INSERT INTO users (name, email, phone, password_hash, role, created_at) "
                "VALUES (?, ?, ?, ?, 'user', ?)",
                (name, email, phone, hash_password(body.password), fmt(datetime.now())),
            ).lastrowid
        except sqlite3.IntegrityError:
            raise HTTPException(status_code=409, detail="此 Email 已被註冊")
        conn.commit()
        row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
    finally:
        conn.close()
    return {"user": public_user(row)}


@router.post("/login")
def login(body: LoginBody):
    """登入成功回傳 token 和使用者資料。"""
    email = body.email.strip().lower()
    now = datetime.now().replace(microsecond=0)
    conn = get_connection()
    try:
        row = conn.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()
        if row is None or not verify_password(body.password, row["password_hash"]):
            raise HTTPException(status_code=401, detail="帳號或密碼錯誤")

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
            if len(name) > 30:
                raise HTTPException(status_code=400, detail="姓名最多 30 個字")
        if body.phone is not None:
            phone = normalize_phone(body.phone)
        conn.execute("UPDATE users SET name = ?, phone = ? WHERE id = ?", (name, phone, row["id"]))
        conn.commit()
        updated = conn.execute("SELECT * FROM users WHERE id = ?", (row["id"],)).fetchone()
    finally:
        conn.close()
    return {"user": public_user(updated)}


@router.post("/change-password")
def change_password(body: ChangePasswordBody, authorization: Optional[str] = Header(None)):
    """修改密碼：要輸入目前密碼；改完後，其他裝置上的登入會失效（這台保持登入）。"""
    conn = get_connection()
    try:
        row = require_user(conn, authorization)
        if not verify_password(body.currentPassword, row["password_hash"]):
            raise HTTPException(status_code=400, detail="目前密碼不正確")
        if len(body.newPassword) < MIN_PASSWORD_LENGTH:
            raise HTTPException(status_code=400, detail=f"新密碼至少要 {MIN_PASSWORD_LENGTH} 個字元")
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
