"""
初始資料：init_db.py 會讀這個檔案，把資料放進 locker.db。

來源：臺北捷運官網「置物櫃服務」→ 置物櫃即時資訊
      https://www.metro.taipei/cp.aspx?n=074C9E96AEC24806
      （位置、總格數、費率於 2026/11/10 14:03 查詢）

站名、地址、座標照抄前端 frontend/src/data/stores.js，讓串接前後畫面一樣。
zones 裡的 used 在這裡的意思是「要產生幾筆示範用的使用中預約」，
資料庫本身不存 used，API 會從 reservations 即時算出來。
"""

# 捷運營運時間約 06:00–24:00；各站實際開關站時間不同，需要時再個別調整
MRT_SERVICE_START = "06:00"
MRT_SERVICE_END = "24:00"

STATIONS = [
    {
        "id": "store-taipei-station",
        "name": "台北車站",
        "address": "臺北市中正區黎明里忠孝西路1段49號",
        "line": "BL 板南線 / R 淡水信義線",
        "lat": 25.046180,
        "lng": 121.517475,
        "service_start": MRT_SERVICE_START,
        "service_end": MRT_SERVICE_END,
        "zones": [
            {"name": "1 區", "location": "M3出口往臺鐵無障礙坡道旁",
             "large": {"total": 70, "used": 16}, "small": {"total": 42, "used": 21}},
            {"name": "2 區", "location": "捷運高鐵連通處",
             "large": {"total": 8, "used": 3}, "small": {"total": 20, "used": 13}},
        ],
    },
    {
        "id": "store-songshan-airport",
        "name": "松山機場站",
        "address": "臺北市松山區敦化北路338號",
        "line": "BR 文湖線",
        "lat": 25.063081,
        "lng": 121.551614,
        "service_start": MRT_SERVICE_START,
        "service_end": MRT_SERVICE_END,
        "zones": [
            {"name": "主區", "location": "近詢問處",
             "large": {"total": 2, "used": 2}, "small": {"total": 8, "used": 4}},
        ],
    },
    {
        "id": "store-taipei-arena",
        "name": "台北小巨蛋站",
        "address": "臺北市松山區南京東路4段10之1號",
        "line": "G 松山新店線",
        "lat": 25.051657,
        "lng": 121.551496,
        "service_start": MRT_SERVICE_START,
        "service_end": MRT_SERVICE_END,
        "zones": [
            {"name": "主區", "location": "近出口2",
             "large": {"total": 6, "used": 0}, "small": {"total": 20, "used": 1}},
        ],
    },
    {
        "id": "store-memorial-hall",
        "name": "國父紀念館站",
        "address": "臺北市信義區忠孝東路四段400號 B1",
        "line": "BL 板南線",
        "lat": 25.041334,
        "lng": 121.557392,
        "service_start": MRT_SERVICE_START,
        "service_end": MRT_SERVICE_END,
        "zones": [
            {"name": "主區", "location": "近出口2",
             "large": {"total": 12, "used": 6}, "small": {"total": 40, "used": 16}},
        ],
    },
]

# 櫃位尺寸與價格（官方費率）
LOCKER_SIZES = [
    {"size": "large", "name": "大格", "price_per_hour": 20, "capacity_note": "約可放置29吋行李箱"},
    {"size": "small", "name": "小格", "price_per_hour": 10, "capacity_note": "約可放置20吋行李箱"},
]

# 付款方式：官方電子支付清單＋線上信用卡（前端 PaymentPage 已經有 creditCard、linePay）
# 投幣、實體悠遊卡只能在現場機台使用，線上預約系統不列入
PAYMENT_METHODS = [
    {"code": "creditCard", "name": "信用卡"},
    {"code": "linePay", "name": "LINE Pay"},
    {"code": "jkoPay", "name": "街口支付"},
    {"code": "easyWallet", "name": "悠遊付"},
    {"code": "taiwanPay", "name": "台灣Pay"},
    {"code": "alipay", "name": "支付寶"},
    {"code": "wechatPay", "name": "微信支付"},
    {"code": "piWallet", "name": "Pi錢包"},
    {"code": "gamaPay", "name": "橘子支付"},
    {"code": "allPay", "name": "歐付寶"},
    {"code": "pxPayPlus", "name": "全盈+PAY"},
]

# 帳號
# - 示範使用者：沒有密碼、不能登入；初始的「使用中」示範預約，以及沒登入時建立的訂單都記在這裡
# - 測試使用者：沿用前端組員原本 data/users.js 的測試帳號（正式上線前要刪掉）
# - 管理者：只有 role 是 admin 的帳號能進管理者後台（正式上線前要換掉這組公開的密碼）
ADMIN_ACCOUNT = {"name": "管理者", "email": "admin@gmail.com", "phone": None, "role": "admin", "password": "admin123"}
USERS = [
    {"name": "示範使用者", "email": "demo@example.com", "phone": None, "role": "user", "password": None},
    {"name": "測試使用者", "email": "user@test.com", "phone": "0912345678", "role": "user", "password": "123456"},
    ADMIN_ACCOUNT,
]
