-- =============================================================
-- 台北捷運置物櫃線上預約系統：資料庫結構（SQLite）
-- 由 init_db.py 執行；重跑會先刪掉舊表再重建（資料會清空）
-- 規則依據：臺北捷運「置物櫃服務」官方說明（見 README.md「官方規則對應」）
-- =============================================================

PRAGMA foreign_keys = ON;

DROP TABLE IF EXISTS notifications;
DROP TABLE IF EXISTS locker_operations;
DROP TABLE IF EXISTS admin_logs;
DROP TABLE IF EXISTS system_settings;
DROP TABLE IF EXISTS user_status;
DROP TABLE IF EXISTS storage_items;
DROP TABLE IF EXISTS failed_attempts;
DROP TABLE IF EXISTS reservation_sources;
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


-- =============================================================
-- @@ 自動補上 @@（這一行是 init_db.py 找這一段用的記號，請不要改）
-- 第 7 版之後新增的索引與資料表，都寫成 IF NOT EXISTS：
--   - 重建資料庫時，跟上面的資料表一起建立
--   - 已經有資料的資料庫，後端啟動時只會執行這一段把缺的補上，不會清空資料
-- 所以在這一段「新增」索引或資料表不用改 SCHEMA_VERSION；改到上面的資料表才要 +1
-- =============================================================

-- 只收「還會佔用櫃位」的訂單（待付款、已付款、使用中）的索引。
-- 首頁每格櫃子都要問一次「現在有沒有被佔用」，歷史訂單（已取件、已取消…）越積越多，
-- 沒有這個索引每次都要把歷史訂單全部翻一遍；有了它只看進行中的幾筆（availability.py 的條件要對得上）
CREATE INDEX IF NOT EXISTS idx_reservations_active
    ON reservations (locker_id, start_time, end_time)
    WHERE status IN ('pending_payment', 'paid', 'in_use');

-- 預約查看頁：找「某個使用者」的訂單
CREATE INDEX IF NOT EXISTS idx_reservations_user ON reservations (user_id, created_at);

-- 每次寫入前都要找出「待付款、已超過 10 分鐘」的訂單改成逾時（reservations.expire_stale_holds）
CREATE INDEX IF NOT EXISTS idx_reservations_pending
    ON reservations (hold_expires_at)
    WHERE status = 'pending_payment';

-- 次數紀錄：防止有人用程式一直猜密碼、大量註冊（見 throttle.py 的對照表）
--   kind = 'login'       key 是「Email|IP」（登入、修改密碼時輸入目前密碼）
--   kind = 'login_ip'    key 是 IP（同一個 IP 登入失敗的總次數）
--   kind = 'unlock'      key 是訂單編號（開櫃密碼）
--   kind = 'register_ip' key 是 IP（同一個 IP 註冊的次數）
CREATE TABLE IF NOT EXISTS failed_attempts (
    kind            TEXT    NOT NULL,
    key             TEXT    NOT NULL,
    fail_count      INTEGER NOT NULL,
    first_failed_at TEXT    NOT NULL,         -- 這一輪第一次（失敗或註冊）的時間
    locked_until    TEXT,                     -- 鎖定到什麼時候；NULL = 沒有被鎖
    PRIMARY KEY (kind, key)
);

-- 待付款訂單是從哪個 IP 下的：限制「同一個 IP 同時保留幾格待付款」，
-- 擋「註冊一堆假帳號、每個帳號佔 1 格」（見 reservations.py 的 MAX_PENDING_PER_IP）
-- - IP 也算個人資料，只在訂單待付款期間保留；付款、取消、逾時之後就會被清掉
-- - 另外開一張表而不是在 reservations 加欄位：這樣舊的資料庫不用重建就能補上
-- - 不幫 ip 建索引：查詢時從「待付款」的訂單（同一時間只有幾筆）找過來最快
CREATE TABLE IF NOT EXISTS reservation_sources (
    reservation_id  INTEGER PRIMARY KEY REFERENCES reservations(id) ON DELETE CASCADE,
    ip              TEXT    NOT NULL
);

-- 管理者後台：訂單列表依建立時間排序
CREATE INDEX IF NOT EXISTS idx_reservations_created ON reservations (created_at);

-- 管理者後台：會員列表算每個人的預約次數（不含取消、逾時未付款），只看索引就能算完
CREATE INDEX IF NOT EXISTS idx_reservations_user_status ON reservations (user_id, status);

-- 逾期移出保管：依官方規定，寄物逾 24 小時由站務人員移出保管，最多保管 30 天、每日收保管費
-- 移出時訂單狀態改成 moved（櫃位釋出），這裡記下保管案號、封條、物品與費用；旅客領回時結案
CREATE TABLE IF NOT EXISTS storage_items (
    id                  INTEGER PRIMARY KEY AUTOINCREMENT,
    storage_no          TEXT    NOT NULL UNIQUE,          -- 保管案號，例如 MRT-STG-20261124-01
    reservation_id      INTEGER NOT NULL UNIQUE REFERENCES reservations(id),
    moved_at            TEXT    NOT NULL,
    seal_no             TEXT    NOT NULL,                 -- 封條號碼
    item_description    TEXT    NOT NULL,
    inspector_name      TEXT    NOT NULL,                 -- 會同移出的站務人員
    moved_by            INTEGER REFERENCES users(id),     -- 操作的管理者帳號
    overdue_fee         INTEGER NOT NULL,                 -- 移出時已累積的逾時費
    storage_fee_per_day INTEGER NOT NULL,                 -- 移出當時的每日保管費（之後改設定不影響）
    max_days            INTEGER NOT NULL,
    status              TEXT    NOT NULL DEFAULT 'stored' CHECK (status IN ('stored', 'claimed')),
    claimed_at          TEXT,
    claim_note          TEXT,                             -- 領回時的查驗、收費備註
    claimed_by          INTEGER REFERENCES users(id),
    total_fee           INTEGER                           -- 領回時結算的總費用（逾時費＋保管費）
);

-- 會員狀態：管理者可以停權（沒有紀錄 = 正常）。停權的會員可以登入查看、取件，但不能預約、付款
CREATE TABLE IF NOT EXISTS user_status (
    user_id     INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    status      TEXT    NOT NULL CHECK (status IN ('active', 'suspended')),
    updated_at  TEXT    NOT NULL,
    updated_by  INTEGER REFERENCES users(id)
);

-- 系統設定：管理者後台「系統設定」頁存的營運參數（價格在 locker_sizes；名稱與預設值見 settings.py）
CREATE TABLE IF NOT EXISTS system_settings (
    key         TEXT    PRIMARY KEY,
    value       TEXT    NOT NULL,
    updated_at  TEXT    NOT NULL,
    updated_by  INTEGER REFERENCES users(id)
);

-- 管理者操作紀錄：誰在什麼時候做了什麼（維修、緊急開櫃、移出保管、取消訂單、改權限、改設定…）
-- 櫃位的維修原因也從這裡讀最新一筆
CREATE TABLE IF NOT EXISTS admin_logs (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    at        TEXT    NOT NULL,
    admin_id  INTEGER REFERENCES users(id),
    action    TEXT    NOT NULL,                 -- 例如 locker_maintenance_on、order_cancel
    target    TEXT    NOT NULL,                 -- 例如 locker:12、order:SAAD-…、user:5
    detail    TEXT
);
CREATE INDEX IF NOT EXISTS idx_admin_logs_target ON admin_logs (target, id);

-- =============================================================
-- 模擬櫃門操作紀錄
-- 每次掃描 QR Code 開櫃，都建立一筆操作紀錄。
-- 按下關櫃後，該筆紀錄才會從 open 變成 closed。
-- =============================================================

CREATE TABLE IF NOT EXISTS locker_operations (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    reservation_id  INTEGER NOT NULL REFERENCES reservations(id) ON DELETE CASCADE,

    -- deposit = 寄物；pickup = 取件；staff_open = 站務強制開櫃（只開關櫃門，不改訂單狀態）
    action          TEXT NOT NULL CHECK (action IN ('deposit', 'pickup', 'staff_open')),

    -- open = 櫃門尚未關閉；closed = 已完成關櫃
    status          TEXT NOT NULL DEFAULT 'open'
                    CHECK (status IN ('open', 'closed')),

    opened_at       TEXT NOT NULL,
    closed_at       TEXT,

    extra_amount    INTEGER NOT NULL DEFAULT 0 CHECK (extra_amount >= 0)
);

-- 同一筆訂單不能同時存在兩個尚未關閉的櫃門操作
CREATE UNIQUE INDEX IF NOT EXISTS idx_locker_operations_one_open
    ON locker_operations (reservation_id)
    WHERE status = 'open';

-- 查詢訂單的櫃門操作紀錄
CREATE INDEX IF NOT EXISTS idx_locker_operations_reservation
    ON locker_operations (reservation_id, id);


-- =============================================================
-- 通知中心：預約成功、開始前提醒、扣款、結束前提醒、逾時扣款警告（見 notifications.py）
-- 同一筆訂單同一種通知只會有一則（UNIQUE）；read_at 有值代表已讀
-- =============================================================

CREATE TABLE IF NOT EXISTS notifications (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id         INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reservation_id  INTEGER REFERENCES reservations(id) ON DELETE CASCADE,
    type            TEXT NOT NULL
                    CHECK (type IN ('created', 'before_start', 'charged', 'before_end', 'overdue',
                                    'ops', 'storage', 'change', 'other')),
    title           TEXT NOT NULL,
    body            TEXT NOT NULL,
    created_at      TEXT NOT NULL,
    read_at         TEXT
);

-- 系統自動產生的 5 種通知：同一筆訂單同一種只會有一則；管理者手動發的、維修取消通知（ops 等）不受限制
CREATE UNIQUE INDEX IF NOT EXISTS uq_notifications_auto
    ON notifications (reservation_id, type)
    WHERE type IN ('created', 'before_start', 'charged', 'before_end', 'overdue');

CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications (user_id, created_at);