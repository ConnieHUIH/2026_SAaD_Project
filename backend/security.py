"""
密碼與登入憑證的雜湊（只用 Python 內建套件）。

- 密碼：PBKDF2-SHA256 + 隨機 salt，資料庫只存雜湊結果，不存明碼
- 登入憑證（token）：給前端的是原始 token，資料庫只存它的 SHA-256，資料庫外洩也不能拿來登入
- 新密碼規則：至少 8 個字元、不能是常見密碼、不能跟 Email 一樣（new_password_problem）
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


# 帳號不存在（或沒有密碼）時拿來比對的假雜湊。
# 一律做一次一樣慢的比對，讓「有這個帳號」和「沒有這個帳號」的回應時間一樣，
# 才沒辦法從回應快慢猜出哪些 Email 有註冊
_DUMMY_HASH = None


def verify_password(password, stored):
    """比對密碼；stored 是 None（帳號不存在、示範使用者沒有密碼）一律回傳 False，但照樣花一樣的時間。"""
    global _DUMMY_HASH
    if not stored:
        if _DUMMY_HASH is None:
            _DUMMY_HASH = hash_password(secrets.token_hex(16))
        verify_password(password, _DUMMY_HASH)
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


# -------------------------------------------------------------
# 新密碼的規則（註冊、修改密碼時檢查；已經註冊的帳號登入不受影響）
# -------------------------------------------------------------

MIN_PASSWORD_LENGTH = 8
MAX_PASSWORD_LENGTH = 128   # 密碼雜湊很花時間，太長的密碼可能被拿來拖垮伺服器

# 常見密碼（8 個字元以上的，短的已經被長度擋掉）：外洩密碼排行榜、鍵盤排列、台灣常見寫法
COMMON_PASSWORDS = {
    "12345678", "123456789", "1234567890", "12345678910", "87654321", "98765432",
    "11111111", "00000000", "88888888", "66666666", "12341234", "11223344", "12121212",
    "123123123", "147258369", "159357456", "123qweasd", "123abc123", "abc123456",
    "1q2w3e4r", "1q2w3e4r5t", "q1w2e3r4", "q1w2e3r4t5", "1qaz2wsx", "1qaz2wsx3edc",
    "zaq12wsx", "zaq1xsw2", "qazwsxedc", "qweasdzxc", "qwertyui", "qwertyuiop",
    "qwerty123", "qwer1234", "1234qwer", "asdf1234", "asdfghjk", "asdfghjkl",
    "zxcvbnm1", "zxcvbnm123", "abcd1234", "abcd12345", "abc12345", "abcdefgh",
    "a1b2c3d4", "a1234567", "a12345678", "a123456789", "aa123456", "aa12345678",
    "qq123456", "password", "password1", "password123", "passw0rd", "p@ssw0rd",
    "p@ssword", "admin123", "admin1234", "administrator", "iloveyou", "iloveyou1",
    "sunshine", "princess", "football", "baseball", "superman", "starwars", "whatever",
    "trustno1", "welcome1", "welcome123", "letmein1", "changeme", "computer", "internet",
    "woaini520", "woaini1314", "5201314520", "520131400", "taipei101", "taiwan123",
    "test1234", "test12345", "testtest", "guest123", "user1234",
}
_SEQUENCES = "01234567890123456789" + "98765432109876543210" + "abcdefghijklmnopqrstuvwxyz"


def new_password_problem(password, email=""):
    """檢查新密碼；有問題回傳要給使用者看的說明，沒問題回傳 None。"""
    if len(password) < MIN_PASSWORD_LENGTH:
        return f"密碼至少要 {MIN_PASSWORD_LENGTH} 個字元"
    if len(password) > MAX_PASSWORD_LENGTH:
        return f"密碼最多 {MAX_PASSWORD_LENGTH} 個字元"
    lowered = password.lower()
    if (lowered in COMMON_PASSWORDS
            or len(set(lowered)) <= 2              # aaaaaaaa、abababab
            or lowered in _SEQUENCES):             # 23456789、abcdefghi
        return "這個密碼太常見、很容易被猜到，請換一個"
    email = (email or "").strip().lower()
    if email and lowered in (email, email.split("@")[0]):
        return "密碼不能跟 Email 一樣"
    return None
