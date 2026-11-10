"""
密碼與登入憑證的雜湊（只用 Python 內建套件）。

- 密碼：PBKDF2-SHA256 + 隨機 salt，資料庫只存雜湊結果，不存明碼
- 登入憑證（token）：給前端的是原始 token，資料庫只存它的 SHA-256，資料庫外洩也不能拿來登入
"""

import hashlib
import hmac
import secrets

PBKDF2_ITERATIONS = 200_000


def hash_password(password):
    """密碼 → 'pbkdf2_sha256$次數$salt$雜湊'。"""
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, PBKDF2_ITERATIONS)
    return f"pbkdf2_sha256${PBKDF2_ITERATIONS}${salt.hex()}${digest.hex()}"


def verify_password(password, stored):
    """比對密碼；stored 是 None（例如示範使用者沒有密碼）一律回傳 False。"""
    if not stored:
        return False
    try:
        algorithm, iterations, salt_hex, digest_hex = stored.split("$")
    except ValueError:
        return False
    if algorithm != "pbkdf2_sha256":
        return False
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"),
                                 bytes.fromhex(salt_hex), int(iterations))
    return hmac.compare_digest(digest.hex(), digest_hex)


def new_token():
    """產生一組新的登入憑證。"""
    return secrets.token_urlsafe(32)


def hash_token(token):
    return hashlib.sha256(token.encode("utf-8")).hexdigest()
