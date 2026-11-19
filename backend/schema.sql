-- =============================================================
-- 台北捷運置物櫃線上預約系統：資料庫結構（SQLite）
-- 由 init_db.py 執行；重跑會先刪掉舊表再重建（資料會清空）
-- 規則依據：臺北捷運「置物櫃服務」官方說明（見 README.md「官方規則對應」）
-- =============================================================

PRAGMA foreign_keys = ON;

DROP TABLE IF EXISTS sessions;
DROP TABLE IF EXISTS reservations;
DROP TABLE IF EXISTS lockers;
DROP TABLE IF EXISTS zones;
DROP TABLE IF EXISTS stations;
DROP TABLE IF EXISTS users;
DROP TABLE IF EXISTS locker_sizes;
DROP TABLE IF EXISTS payment_methods;
DROP TABLE IF EXISTS pricing;          -- 第 1 版的舊表，已改名為 locker_sizes


-- 站點：一個捷運站一筆
-- id 與前端路由 /rent/:storeId 使用的字串一致（例如 store-taipei-station）
CREATE TABLE stations (
    id             TEXT    PRIMARY KEY,
    name           TEXT    NOT NULL,
    address        TEXT    NOT NULL,
    line           TEXT    NOT NULL,          -- 例如「BL 板南線 / R 淡水信義線」
    lat            REAL    NOT NULL,
    lng            REAL    NOT NULL,
    -- 服務時間：官方規定「捷運車站營運時間提供寄物、取物服務（淡水站不限）」
    -- 格式 'HH:MM'，'24:00' 代表到午夜；兩個都是 NULL 代表不限時間（例如淡水站）
    service_start  TEXT,
    service_end    TEXT,
    sort_order     INTEGER NOT NULL DEFAULT 0  -- 前端顯示順序
);


-- 區域：一個站可以有好幾處置物櫃（例如台北車站 M3 出口、捷運高鐵連通處）
CREATE TABLE zones (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    station_id  TEXT    NOT NULL REFERENCES stations(id) ON DELETE CASCADE,
    name        TEXT    NOT NULL,             -- 前端顯示用的區名，例如「1 區」「主區」
    location    TEXT    NOT NULL,             -- 官方位置描述，例如「M3出口往臺鐵無障礙坡道旁」
    sort_order  INTEGER NOT NULL DEFAULT 0,
    UNIQUE (station_id, name)
);


-- 櫃位尺寸與價格（官方：大格 20 元／小時、小格 10 元／小時）
CREATE TABLE locker_sizes (
    size            TEXT    PRIMARY KEY CHECK (size IN ('large', 'small')),
    name            TEXT    NOT NULL,                     -- 大格、小格
    price_per_hour  INTEGER NOT NULL CHECK (price_per_hour >= 0),
    capacity_note   TEXT    NOT NULL                      -- 例如「約可放置29吋行李箱」
);


-- 櫃位：每一格實體置物櫃一筆
CREATE TABLE lockers (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    zone_id  INTEGER NOT NULL REFERENCES zones(id) ON DELETE CASCADE,
    size     TEXT    NOT NULL REFERENCES locker_sizes(size),
    code     TEXT    NOT NULL,                -- 櫃號，例如 L001（大格）、S012（小格）
    status   TEXT    NOT NULL DEFAULT 'active'
                     CHECK (status IN ('active', 'maintenance')),  -- maintenance = 維修中，不能租
    UNIQUE (zone_id, code)
);


-- 付款方式（官方電子支付清單＋本系統的線上信用卡；投幣、實體悠遊卡只能在現場用，不列入）
CREATE TABLE payment_methods (
    code        TEXT    PRIMARY KEY,          -- 前端送出的值，例如 creditCard、linePay
    name        TEXT    NOT NULL,             -- 顯示名稱
    enabled     INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0, 1)),
    sort_order  INTEGER NOT NULL DEFAULT 0
);


-- 使用者：一般會員與管理者
CREATE TABLE users (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    name           TEXT    NOT NULL,
    email          TEXT    NOT NULL UNIQUE,
    phone          TEXT,
    password_hash  TEXT,                      -- 雜湊後的密碼（PBKDF2，見 security.py），絕不存明碼；NULL = 不能登入
    role           TEXT    NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
    created_at     TEXT    NOT NULL DEFAULT (datetime('now', 'localtime'))
);


-- 預約／訂單：一次租借一筆
-- 時間一律存成 'YYYY-MM-DD HH:MM:SS'（台灣時間），字串可以直接比大小
--
-- status 流程：
--   pending_payment 已建立、待付款
--   paid            已付款，取得開櫃密碼，還沒放東西
--   in_use          已開櫃放入物品；取件或被移出前都算佔用
--   completed       已取件（放入關門後鎖定，取件時再開 1 次，之後密碼失效）
--   moved           逾 24 小時，管理單位已將物品移出保管（櫃位釋出，繼續收費最多 30 天）
--   cancelled       已取消
--   expired         下單後 10 分鐘內沒付款，自動失效（櫃位釋出）
CREATE TABLE reservations (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    order_no        TEXT    NOT NULL UNIQUE,  -- 給使用者看的訂單編號
    user_id         INTEGER NOT NULL REFERENCES users(id),
    locker_id       INTEGER NOT NULL REFERENCES lockers(id),
    start_time      TEXT    NOT NULL,         -- 預約開始（寄物）時間
    end_time        TEXT    NOT NULL,         -- 預約結束（取件）時間
    amount          INTEGER NOT NULL CHECK (amount >= 0),   -- 由後端計算：不滿 1 小時以 1 小時計
    status          TEXT    NOT NULL DEFAULT 'pending_payment'
                            CHECK (status IN ('pending_payment', 'paid', 'in_use',
                                              'completed', 'moved', 'cancelled', 'expired')),
    hold_expires_at TEXT,                     -- 待付款的保留期限（下單時間 + 10 分鐘）
    payment_method  TEXT    REFERENCES payment_methods(code),
    paid_at         TEXT,
    access_code     TEXT,                     -- 開櫃密碼（付款後產生，限用 1 次）
    deposited_at    TEXT,                     -- 實際開櫃放入物品的時間
    picked_up_at    TEXT,                     -- 實際取件時間
    extra_amount    INTEGER NOT NULL DEFAULT 0 CHECK (extra_amount >= 0),  -- 逾時取件加收的金額
    hidden_by_user INTEGER NOT NULL DEFAULT 0 CHECK (hidden_by_user IN (0, 1)),   -- 使用者刪除紀錄(只隱藏,資料保留)
    created_at      TEXT    NOT NULL DEFAULT (datetime('now', 'localtime')),
    CHECK (end_time > start_time),
    -- 單次預約最長 24 小時（官方：存放逾 24 小時，物品會被移出）
    CHECK ((julianday(end_time) - julianday(start_time)) * 24 <= 24)

);

-- 查「某個櫃子在某段時間有沒有被訂」會很常用，加索引
CREATE INDEX idx_reservations_locker_time ON reservations (locker_id, start_time, end_time);


-- 登入憑證：登入成功發一組 token 給前端，這裡只存它的雜湊；登出或過期就失效
CREATE TABLE sessions (
    token_hash  TEXT    PRIMARY KEY,
    user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at  TEXT    NOT NULL,
    expires_at  TEXT    NOT NULL
);
