# 後端（backend）

**技術：** Python FastAPI + SQLite
**網址：** http://localhost:8000（API 測試頁：http://localhost:8000/docs）

---

## 🛠️ 第一次設定

需要 Python 3.9 以上。先在終端機輸入 `python3 --version`（Windows：`py --version`）確認。

**macOS**
```bash
cd backend
python3 -m venv .venv            # 建立這個專案專用的 Python 環境
source .venv/bin/activate        # 啟用（成功後提示字元前面會出現 (.venv)）
pip install -r requirements.txt  # 安裝套件
```

**Windows**
```bash
cd backend
py -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
```

## ▶️ 每次啟動

```bash
cd backend
source .venv/bin/activate        # Windows：.venv\Scripts\activate
uvicorn main:app --reload
```

看到 `Uvicorn running on http://127.0.0.1:8000` 就成功了。打開 http://localhost:8000/docs 可以直接在網頁上試每一支 API。
`--reload` 會在你存檔時自動重啟；要停止請按 `Ctrl + C`。

**資料庫會自動處理：** 第一次啟動時沒有 `locker.db` 會自動建立；之後如果有人改了資料表結構（`db.py` 的 `SCHEMA_VERSION` 變大），啟動時也會自動重建。

## 🔄 手動重設資料庫

```bash
python init_db.py
```
⚠️ 會清空所有資料並重新建立。`locker.db` 不會上傳到 GitHub，每個人電腦上各有一份；要改初始資料請改 `seed_data.py`，大家重跑一次就一樣了。

後端開著時，`locker.db` 旁邊會多出 `locker.db-wal`、`locker.db-shm` 兩個檔案，是資料庫的 WAL 模式暫存檔（見下面「資安與效能」），正常現象，也不會上傳。

---

## 📂 檔案說明

| 檔案 | 用途 |
|---|---|
| `main.py` | API 程式（啟動入口）：站點、計價、付款方式 |
| `auth.py` | 登入 API：註冊、登入、查目前使用者、登出、修改個人資料與密碼 |
| `security.py` | 密碼雜湊（PBKDF2）與登入憑證雜湊，只用 Python 內建套件 |
| `reservations.py` | 預約流程 API：建立訂單、付款、開櫃、取消、刪除紀錄（都要登入、只能操作自己的訂單） |
| `admin.py` | 管理者後台 API：櫃位監控、訂單、逾期保管、會員、系統設定、操作紀錄（都要管理者帳號） |
| `settings.py` | 系統設定：後台可以改的營運參數與預設值（付款保留時間、單次上限、保管費…） |
| `throttle.py` | 次數限制：登入密碼、開櫃密碼猜錯、同一個 IP 大量註冊，超過就暫時鎖住；也負責判斷請求來自哪個 IP |
| `availability.py` | 判斷「某格櫃子在某段時間能不能用」的共用 SQL |
| `rules.py` | 業務規則：計費、24 小時上限、服務時間、每人預約上限 |
| `schema.sql` | 資料表結構 |
| `seed_data.py` | 初始資料（站點位置、格數、費率來自捷運官網；付款方式；示範帳號；管理者帳號） |
| `init_db.py` | 依 `schema.sql` + `seed_data.py` 建立 `locker.db`；`upgrade_db()` 在每次啟動時補上新增的索引與資料表、確認管理者帳號存在（不清空資料） |
| `db.py` | 資料庫連線與結構版本 |
| `requirements.txt` | 需要安裝的 Python 套件 |

---

## 📜 官方規則對應

資料來源：[臺北捷運「置物櫃服務」](https://www.metro.taipei/cp.aspx?n=074C9E96AEC24806)（位置、格數、費率於 2026/11/10 查詢）

| 官方規定 | 系統怎麼做 |
|---|---|
| 費率：大格 20 元／小時、小格 10 元／小時 | `locker_sizes` 表；`GET /api/locker-sizes` |
| 使用不滿 1 小時，以 1 小時計費 | `rules.billable_hours()` 無條件進位；`GET /api/quote` 試算 |
| 捷運營運時間內提供寄物、取物（淡水站不限） | `stations.service_start / service_end`（暫定 06:00–24:00；`NULL` 代表不限）；寄物、取件時間都要在範圍內 |
| 存放逾 24 小時，物品移出、繼續收費保管 30 天 | 單次預約最長 24 小時（資料庫 CHECK＋`rules.py`）；逾時取件依「不滿 1 小時以 1 小時計」加收（`extra_amount`）；寄放滿 24 小時由管理者後台「移出保管」：訂單改 `moved`、櫃位釋出、記在 `storage_items`，每日保管費不滿一天以一天計，最多 30 天（時數、天數、費用都可在系統設定調整） |
| 每次使用限關開 1 次，密碼也限用 1 次 | 付款後產生 6 位數 `access_code`；放入物品關門後鎖定，取件時再開 1 次，之後密碼失效 |
| 付款方式：投幣／悠遊卡／電子支付 | `payment_methods` 表：官方電子支付＋線上信用卡（投幣、實體悠遊卡只能現場用，不列入）；`GET /api/payment-methods` |
| 大格約放 29 吋、小格約放 20 吋行李箱 | `locker_sizes.capacity_note` |
| 嚴禁寄放易腐、易燃及危險物品 | 建立訂單時必須傳 `agreeTerms: true`（前端要讓使用者勾選同意） |
| 可用格數約每 3–5 分鐘更新 | 本系統從資料庫即時計算，沒有這個延遲 |

---

**組上決定的規則（不是官方規定）**
- 使用者自己選要哪一格櫃子
- 下單後沒在付款保留時間內付款（預設 10 分鐘，管理者後台可調），訂單自動失效（`expired`），櫃位釋出
- 首頁的剩餘數是「現在這一刻」能用的格數；租借頁依使用者選的時段另外查
- 下單要登入，訂單記在登入的人名下；查詢、付款、取消、刪除紀錄都只能操作自己的訂單
- 每人同時只能有 1 筆待付款：再下單時，前一筆還沒付款的會自動取消（使用者從付款頁回上一頁重選時也不會被自己的舊訂單擋住）
- 每人同時最多 3 筆已付款或使用中的預約（`rules.py` 的 `MAX_ACTIVE_RESERVATIONS`，可調整）
- 開始時間不能早於現在（容許 5 分鐘誤差）；只能在預約時段內開櫃寄物
- 被管理者停權的會員可以登入查看訂單、到現場取件，但不能預約、付款
- 管理者帳號只用來管理，不能預約（回 `403`）；站務人員自己要寄物請用一般會員帳號。還有進行中訂單的會員不能升成管理者，所以管理者不會有卡住的訂單

---

## 🗄️ 資料表

| 資料表 | 內容 |
|---|---|
| `stations` | 站點（id 與前端路由 `/rent/:storeId` 一致）、服務時間 |
| `zones` | 站內置物櫃區域，含官方位置描述（例如「M3出口往臺鐵無障礙坡道旁」） |
| `locker_sizes` | 尺寸、每小時價格、可放什麼 |
| `lockers` | 每一格實體櫃位（尺寸、櫃號、是否維修中） |
| `payment_methods` | 付款方式選項 |
| `users` | 使用者（一般會員／管理者），密碼只存雜湊 |
| `sessions` | 登入憑證（只存 token 的雜湊），登入後 7 天有效、登出即失效 |
| `reservations` | 預約／訂單（時段、金額、狀態、付款方式、開櫃密碼、寄取時間） |
| `failed_attempts` | 登入失敗、開櫃密碼錯誤、註冊的次數與鎖定時間（`throttle.py`），過期紀錄會自動清掉 |
| `reservation_sources` | 待付款訂單是從哪個 IP 下的（限制同一個 IP 保留的格數）；付款、取消、逾時後就清掉 |
| `storage_items` | 逾期移出保管：保管案號、封條、物品描述、會同人員、逾時費、每日保管費、領回結算 |
| `user_status` | 會員是否被停權（沒有紀錄＝正常） |
| `system_settings` | 管理者後台「系統設定」存的營運參數（價格在 `locker_sizes`） |
| `admin_logs` | 管理者操作紀錄：誰、什麼時候、做了什麼（維修原因也從這裡讀） |

**訂單狀態：**
`pending_payment` 待付款 → `paid` 已付款 → `in_use` 使用中（已放入物品）→ `completed` 已取件
另外：`expired` 逾時未付款、`cancelled` 已取消、`moved` 逾期移出保管

**API 依時間判斷的狀態（不寫進資料庫）**
- `expired` 逾時未付款：待付款超過 10 分鐘，查詢時就會顯示 `expired`；資料庫要等下一次有人寫入（下單、付款…）才會真的改掉
- `missed` 逾期未使用：已付款，但預約時段結束都沒來寄物 → 預約查看頁歸到「歷史紀錄」、櫃位釋出、不能取消
- `overdue: true` 逾時未取件：使用中（已寄物）但超過結束時間 → 東西還在櫃子裡，留在「進行中」並提醒取件，取件時加收費用

**「已使用」的櫃位不存在資料庫裡，而是即時算出來**（`availability.py`）。一格櫃子在某段時間符合下列任一條件就不能用：
1. 櫃子維修中
2. 有已付款或使用中的預約，而且時段重疊
3. 有使用中、但已超過結束時間的預約（逾時未取）：取件或被移出前整格都不能用
4. 有待付款、還在 10 分鐘保留期內的預約，而且時段重疊

初始資料會放 82 筆 `in_use` 的示範預約（記在不能登入的「示範使用者」`demo@example.com` 名下），讓各站的剩餘數量和前端 `stores.js` 一模一樣。

---

## 📡 API 一覽

| 方法 | 路徑 | 用途 | 狀態 |
|---|---|---|---|
| GET | `/api/health` | 確認後端有沒有活著 | ✅ |
| GET | `/api/stations` | 所有站點＋各區位置、大小櫃總數／已使用數、服務時間（首頁地圖） | ✅ |
| GET | `/api/stations/{id}` | 單一站點（租借頁） | ✅ |
| GET | `/api/locker-sizes` | 尺寸、價格、可放什麼（租借頁） | ✅ |
| GET | `/api/payment-methods` | 付款方式選項（付款頁） | ✅ |
| GET | `/api/quote?size=&start=&end=&station_id=` | 試算金額，順便檢查 24 小時上限與服務時間（租借頁） | ✅ |
| GET | `/api/stations/{id}/lockers?start=&end=` | 該時段每一格能不能選、各尺寸剩幾格與金額（租借頁） | ✅ |
| POST | `/api/reservations` | 建立訂單（待付款，預設保留 10 分鐘）（租借頁「選好櫃子」，🔑） | ✅ |
| GET | `/api/reservations/{orderNo}` | 查訂單（憑證頁、付款頁、確認頁，🔑 只能查自己的） | ✅ |
| POST | `/api/reservations/{orderNo}/pay` | 模擬付款，產生開櫃密碼（付款頁，🔑 只能付自己的） | ✅ |
| POST | `/api/reservations/{orderNo}/unlock` | 模擬開櫃：第一次寄物、第二次取件（櫃位現場，憑開櫃密碼、不用登入） | ✅ |
| POST | `/api/reservations/{orderNo}/cancel` | 取消訂單（放入物品前才可以，🔑 只能取消自己的） | ✅ |
| DELETE | `/api/reservations/{orderNo}` | 刪除紀錄：只從預約查看隱藏，資料保留（逾時未付款、已取消才可以，🔑） | ✅ |
| POST | `/api/auth/register` | 註冊（name、email、phone、password） | ✅ |
| POST | `/api/auth/login` | 登入，回傳 token 和使用者資料 | ✅ |
| GET | `/api/auth/me` | 查目前登入的是誰（要帶 token） | ✅ |
| POST | `/api/auth/logout` | 登出，token 失效 | ✅ |
| PATCH | `/api/auth/me` | 修改自己的姓名、手機（個人檔案頁） | ✅ |
| POST | `/api/auth/change-password` | 修改密碼（個人檔案頁） | ✅ |
| GET | `/api/reservations/mine` | 我的所有預約，新的在前（預約查看頁，🔑） | ✅ |
| — | 管理者後台 `/api/admin/...` | 見下面「管理者後台 API」（👑） | ✅ |

🔑 = 要在 header 帶登入 token（`Authorization: Bearer <token>`），沒帶回 `401`。查別人的訂單一律回 `404`「找不到這筆訂單」（管理者帳號可以查全部）。
👑 = 要用管理者帳號（`role` 是 `admin`）登入：沒登入 `401`、一般會員 `403`。

**格式說明**
- `/api/stations` 的格式和前端 `STORES` 相同，只是每個 zone 多了 `location`、每個站多了 `serviceStart`、`serviceEnd`，所以 `utils/lockers.js` 不用改。
- 時間參數用 `2026-11-10T14:00` 這種格式（台灣時間）。前端用 `new Date().toISOString()` 送 UTC 時間也可以，後端會自動換算。
- `/api/quote` 範例：`/api/quote?size=small&start=2026-11-10T14:00&end=2026-11-10T15:01` → 計費 2 小時、20 元。不符規則時回傳 400，`detail` 會寫原因（例如「單次最多預約 24 小時」）。

---

## 🔐 登入 API 格式（給前端組員）

**測試帳號**（`seed_data.py`，沿用前端原本的測試帳號；正式上線前要刪掉）

| 角色 | Email | 密碼 |
|---|---|---|
| 一般使用者 | `user@test.com` | `123456` |
| 管理者 | `admin@gmail.com` | `admin123` |

（這兩組是事先放進資料庫的，不受「至少 8 個字元、不能是常見密碼」的新規則限制；自己註冊的帳號要符合新規則。）
管理者帳號以前是 `admin@test.com`：舊的資料庫啟動時會自動改名成 `admin@gmail.com`（密碼不變）。如果你已經自己用 `admin@gmail.com` 註冊了一般帳號，系統不會把它升成管理者，`admin@test.com` 會繼續當管理者。

前端已經寫好 `frontend/src/utils/auth.js`，直接用裡面的函式就好：`login()`、`register()`、`logout()`、`getCurrentUser()`、`checkLogin()`，以及呼叫其他 API 時加在 headers 的 `authHeader()`。

**登入** `POST /api/auth/login`
```json
{ "email": "user@test.com", "password": "123456" }
```
```json
{ "token": "（一長串）", "expiresAt": "2026-11-17T23:40:00",
  "user": { "id": 2, "name": "測試使用者", "email": "user@test.com", "phone": "0912345678", "role": "user" } }
```
帳號或密碼錯誤回 `401`。超過次數會回 `429`（訊息會說要等幾分鐘）：
- 同一個 Email 從同一個 IP，15 分鐘內錯 5 次 → 這個 Email 在這個 IP 鎖 15 分鐘（別人從其他地方打錯你的密碼，不會鎖到你）
- 同一個 IP 不管試哪些帳號，15 分鐘內總共錯 20 次 → 這個 IP 鎖 15 分鐘（擋「拿 123456 對很多帳號各試一次」）
- 不存在的 Email 也一樣計算，避免被拿來猜哪些 Email 有註冊

**註冊** `POST /api/auth/register`
```json
{ "name": "小黃", "email": "huang@test.com", "phone": "0912-345-678", "password": "abcdef" }
```
成功回 **201** 和 `user`（不會自動登入）。Email 重複回 `409`；Email 格式錯、沒填姓名、姓名超過 30 個字、沒填手機或手機格式錯、密碼不符合規則回 `400`。
密碼規則：8～128 個字元、不能是常見密碼（`12345678`、`password`、`1qaz2wsx`、`aaaaaaaa`、`23456789` 這類）、不能跟 Email 一樣（`security.py` 的 `new_password_problem`）。
同一個 IP 一小時內最多註冊 10 次（Email 重複的也算），超過回 `429`。
手機必填，只收台灣手機（09 開頭共 10 碼，可以有 `-` 或空格），存進資料庫時統一成 `0912345678`。

**之後的請求要帶上 token**，後端才知道是誰：
```
Authorization: Bearer <token>
```
例如建立訂單（一定要帶，訂單會記在這個人名下）：
```js
import { authHeader } from '../../utils/auth'
fetch('/api/reservations', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', ...authHeader() },
  body: JSON.stringify({ lockerId, start, end, agreeTerms: true }),
})
```
token 無效或過期會回 `401`「登入已失效，請重新登入」。

**查目前使用者** `GET /api/auth/me`（帶 token）→ `{ "user": {...} }`；沒登入回 `401`
**登出** `POST /api/auth/logout`（帶 token）→ `{ "ok": true }`

**修改個人資料** `PATCH /api/auth/me`（帶 token）
```json
{ "name": "黃小姐", "phone": "0911-222-333" }
```
只傳想改的欄位；手機不能改成空白，格式規則同註冊。Email 是帳號，不能改。回傳 `{ "user": {...} }`。

**修改密碼** `POST /api/auth/change-password`（帶 token）
```json
{ "currentPassword": "123456", "newPassword": "Locker-2026" }
```
目前密碼錯、新密碼不符合密碼規則（同註冊）、新舊相同都回 `400`；目前密碼跟登入共用失敗次數限制。改完後，其他裝置上的登入會失效，這台保持登入。

**我的預約** `GET /api/reservations/mine`（帶 token）→ 訂單陣列，每筆格式同「預約流程 API 格式」第 3 點。

前端已經做好的頁面：`/login`、`/register`、`/profile`（個人檔案）、`/orders`（預約查看）。後兩頁沒登入時會自動帶去登入，登入後再回到原本那頁。

---

## 🧾 預約流程 API 格式（給前端組員）

完整欄位與「直接試打」都在 http://localhost:8000/docs 。出錯時一律回傳 `{"detail": "中文錯誤訊息"}`，前端可以直接顯示 `detail`。

### 1. 租借頁：查這個時段有哪些櫃位可選
`GET /api/stations/store-taipei-arena/lockers?start=2026-11-10T15:00&end=2026-11-10T17:00`
```json
{
  "station": { "id": "store-taipei-arena", "name": "台北小巨蛋站" },
  "start": "2026-11-10T15:00:00", "end": "2026-11-10T17:00:00",
  "billableHours": 2,
  "sizes": [
    { "size": "large", "name": "大格", "pricePerHour": 20, "amount": 40, "total": 6, "available": 5 },
    { "size": "small", "name": "小格", "pricePerHour": 10, "amount": 20, "total": 20, "available": 19 }
  ],
  "zones": [
    { "name": "主區", "location": "近出口2",
      "lockers": [ { "id": 151, "code": "L001", "size": "large", "available": false },
                   { "id": 152, "code": "L002", "size": "large", "available": true } ] }
  ]
}
```

### 2. 租借頁「選好櫃子」：建立訂單
`POST /api/reservations`（🔑 要帶 token；管理者帳號回 `403`）
```json
{ "lockerId": 152, "start": "2026-11-10T15:00", "end": "2026-11-10T17:00", "agreeTerms": true }
```
成功回 **201** 和訂單資料（格式見第 3 點），`status` 是 `pending_payment`，`holdExpiresAt` 是付款期限。
常見錯誤：`401` 沒登入、`400` 時間不符規則／沒勾同意、`404` 櫃位不存在、`409` 這格已被訂走、維修中，或已經有 3 筆已付款／使用中的預約、`429` 同一個 IP 已經保留 3 格待付款。
同一個人前一筆還沒付款的訂單會自動變成「已取消」。
訂單編號是隨機碼，格式 `SAAD-日期-6 碼英數字`（例如 `SAAD-20261123-K7Q2M9`，不含容易看錯的 0、O、1、I、L），沒辦法照順序猜出別人的編號；以前建立的舊訂單保留原本的編號。

### 3. 憑證頁：查訂單
`GET /api/reservations/SAAD-20261123-K7Q2M9`（🔑 要帶 token，只能查自己的）
```json
{
  "orderNo": "SAAD-20261123-K7Q2M9", "status": "pending_payment", "statusText": "待付款",
  "station": { "id": "store-taipei-arena", "name": "台北小巨蛋站" },
  "zone": { "name": "主區", "location": "近出口2" },
  "locker": { "id": 152, "code": "L002", "size": "large", "sizeName": "大格" },
  "start": "2026-11-10T15:00:00", "end": "2026-11-10T17:00:00",
  "billableHours": 2, "pricePerHour": 20, "amount": 40, "extraAmount": 0,
  "holdExpiresAt": "2026-11-10T15:18:58",
  "paymentMethod": null, "paidAt": null, "accessCode": null,
  "depositedAt": null, "pickedUpAt": null, "createdAt": "2026-11-10T15:08:58"
}
```
`accessCode`（開櫃密碼）只有在已付款、使用中時才會有值。

### 4. 付款頁：付款
`POST /api/reservations/SAAD-20261123-K7Q2M9/pay`（🔑 要帶 token，只能付自己的）
```json
{ "paymentMethod": "linePay" }
```
成功回訂單資料，`status` 變成 `paid`，`accessCode` 會有 6 位數密碼。超過 10 分鐘才付款會回 `409`。

### 5. 開櫃模擬頁：開櫃
`POST /api/reservations/SAAD-20261123-K7Q2M9/unlock`（在櫃位現場操作，憑開櫃密碼，不用登入）
```json
{ "accessCode": "365794" }
```
```json
{ "action": "deposit", "message": "櫃門已開啟，請放入物品並關上櫃門。取件時請再輸入同一組密碼。",
  "reservation": { "...": "同第 3 點，status 變成 in_use" } }
```
第一次呼叫是寄物（`action: deposit`），第二次是取件（`action: pickup`，`status` 變 `completed`，逾時會有 `extraAmount`）。密碼錯誤回 `403`「開櫃密碼錯誤（還可以再試 N 次）」；同一筆訂單錯 5 次會暫停開櫃 15 分鐘，期間回 `429`。

### 6. 取消
`POST /api/reservations/SAAD-20261123-K7Q2M9/cancel`（不用 body，🔑 要帶 token，只能取消自己的）

---

## 👑 管理者後台 API（`admin.py`，給前端組員）

全部都要用管理者帳號登入（目前是 `admin@gmail.com`），沒登入回 `401`、一般會員回 `403`。前端 `pages/Admin/AdminPage.jsx` 用 `apiRequest` 呼叫，會自動帶 token；只有管理者看得到右上角選單的「管理者後台」，其他人直接打 `/admin` 也會看到「沒有權限」。管理者帳號不能預約：登入後直接進後台，租借頁的預約按鈕會停用、選單沒有「預約查看」。回傳格式跟原本的示範資料 `mockData.js` 一樣，所以各分頁幾乎不用改。每個會改資料的操作都記在 `admin_logs`。

| 方法 | 路徑 | 用途 |
|---|---|---|
| GET | `/api/admin/lockers` | 所有櫃位即時狀態：`available`、`pending`（保留待付款）、`paid`（已預約待放）、`in_use`、`overdue`（逾時未取，含 `overdueHours`、`storedHours`、`canMoveToStorage`）、`maintenance`（含 `note` 維修原因） |
| POST | `/api/admin/lockers/{id}/maintenance` | `{"maintenance": true, "note": "電子鎖異常"}` 設為維修（暫停預約）／`false` 解除；回傳 `affectedPaidOrders`＝還有幾筆已付款預約受影響 |
| POST | `/api/admin/lockers/{id}/emergency-unlock` | `{"reason", "operatorName"}` 緊急開櫃（只記錄，沒有接真的櫃子） |
| POST | `/api/admin/lockers/{id}/move-to-storage` | `{"sealNo", "itemDescription", "inspectorName"}` 移出保管：寄放滿設定時數（預設 24）而且已過結束時間才可以；訂單改 `moved`、記逾時費、櫃位釋出 |
| GET | `/api/admin/storage` | 保管清單（`daysStored` 不滿一天以一天計、`totalStorageFee`、`originalExtraFee`） |
| POST | `/api/admin/storage/{保管案號}/claim` | `{"remark"}` 旅客領回結案，回傳結算總額 `totalFee` |
| GET | `/api/admin/orders?days=30` | 所有人的訂單（最近 30 天建立的＋還在進行中的，最多 2000 筆；不含開櫃密碼） |
| POST | `/api/admin/orders/{orderNo}/cancel` | 取消任何人待付款／已付款的訂單 |
| GET | `/api/admin/users` | 會員列表（`totalOrders` 預約次數、`registeredAt`、`status`） |
| PATCH | `/api/admin/users/{id}` | `{"role": "admin"/"user"}` 切換權限、`{"status": "suspended"/"active"}` 停權／恢復；不能改自己、管理者不能停權、還有進行中訂單（待付款、已付款未結束、使用中）的會員不能設為管理者 |
| GET / PUT | `/api/admin/settings` | 系統設定（只送要改的欄位也可以），見下表 |
| GET | `/api/admin/logs?limit=100` | 管理者操作紀錄，新的在前 |

**系統設定**（`settings.py`；存了馬上生效，已經成立的訂單金額不變）

| 欄位 | 預設 | 範圍 | 影響 |
|---|---|---|---|
| `largePricePerHour`／`smallPricePerHour` | 20／10 | 0～1000 | 之後的報價、新訂單、逾時費（存在 `locker_sizes`） |
| `paymentHoldMinutes` | 10 | 1～60 | 新訂單的付款期限 |
| `maxBookingHours` | 24 | 1～24 | 單次預約上限（官方規定最多 24） |
| `storageFeePerDay`／`maxStorageDays` | 100／30 | — | 之後移出保管的物品 |
| `autoMoveThresholdHours` | 24 | 1～168 | 寄放滿幾小時可以移出保管 |
| `freeCancellationMinutes`／`warningNoticeHoursBeforeStorage` | 30／2 | — | 目前只儲存（系統還沒有退款、簡訊） |

---

## 🛡️ 資安與效能

### 資安
| 風險 | 怎麼防 |
|---|---|
| 知道訂單編號就能查別人的開櫃密碼、取消別人的訂單 | 查詢、付款、取消、刪除紀錄都要登入，只能操作自己的訂單；別人的訂單回 `404` |
| 訂單編號連號（`…-00083`），一猜就中 | 改成隨機碼（31⁶ ≈ 8.9 億種組合） |
| 不登入、用程式連續下單，幾秒內佔光整站櫃位 | 下單要登入；每人只能有 1 筆待付款、最多 3 筆已付款／使用中 |
| 註冊一堆假帳號，每個帳號佔 1 格（實測 3.6 秒佔光台北車站 87 格） | 同一個 IP 一小時最多註冊 10 個帳號；同一個 IP 同時最多保留 3 格待付款 |
| 用程式一直猜某個帳號的密碼、6 位數開櫃密碼 | 錯 5 次鎖 15 分鐘（`throttle.py`），紀錄存在資料庫，重啟也不會歸零 |
| 拿 `123456` 這種常見密碼對很多帳號各試一次（實測 20 個帳號猜中 4 個） | 新密碼至少 8 個字元、擋常見密碼；同一個 IP 總共錯 20 次就鎖 |
| 故意打錯別人的密碼，把別人的帳號鎖住 | 帳號的鎖用「Email＋IP」計算，只會鎖住打錯的那個地方 |
| 從登入失敗的回應時間猜出哪些 Email 有註冊 | 帳號不存在時也做一次一樣慢的密碼比對（`security.py`） |
| 塞超長的姓名、密碼，或幾百 MB 的請求拖垮伺服器 | 各欄位有長度上限（姓名 30、Email 254、密碼 128 字元）；超過 1MB 的請求在讀進記憶體前就拒絕（`main.py`） |
| 用亂編的 Email 一直登入，讓紀錄表無限長大 | 過期的次數紀錄自動清掉 |
| 在 header 寫假的 `X-Forwarded-For`，假裝自己是不同 IP 來繞過限制 | 預設不相信這個 header（uvicorn 預設會相信本機轉來的，`throttle.client_ip` 有另外處理） |

⚠️ **用 IP 判斷的取捨**：同一個網路（車站、學校的 Wi-Fi、手機網路）的人在外面看起來是同一個 IP，人多時可能被一起限制。數字都寫成常數可以調整（`throttle.py` 的 `LIMITS`、`rules.py` 的 `MAX_PENDING_PER_IP`）。從根本解決假帳號要靠簡訊驗證碼（見下面「正式上線還需要做的」）。
開發時大家都經過 Vite 轉送，IP 都是 127.0.0.1，所以這些限制是「整台電腦」一起算；測試時如果被鎖，等時間過或重建資料庫（`python init_db.py`）就好。

本來就有做的：密碼用 PBKDF2＋隨機 salt 雜湊、登入 token 在資料庫只存雜湊、SQL 全部參數化（不會被 SQL injection）、金額由後端計算（前端改不了價格）、開櫃密碼用安全亂數產生、多人同時搶同一格只會有一人成功。

### 效能（資料量大、很多人同時用的時候）
1. **只看「還會佔用櫃位」的訂單**：首頁每格櫃子都要問一次「現在有沒有被佔用」，以前會把已取件、已取消的歷史訂單全部翻一遍。現在加了只收進行中訂單的索引（`schema.sql` 的 `idx_reservations_active`），歷史訂單再多也只看那幾筆。
2. **查詢不拿寫入鎖**：預約查看、查訂單以前也會鎖住資料庫，大家排同一把鎖，等超過 5 秒就回 500。現在只有下單、付款、開櫃、取消這些「改資料」的動作才鎖（`reservations.run_read`）。
3. **WAL 模式**：SQLite 預設寫入時其他人不能讀；切成 WAL 後讀寫可以同時進行，等待上限也從 5 秒放寬到 15 秒（`db.py`）。
4. **租借頁只算一站**：以前查一站的櫃位時，會先把全部站點的剩餘數都算一遍。

壓力測試（塞入約一年份、25 萬筆歷史訂單，100 人同時操作；2 核心電腦，數字是中位數）：

| 情境 | 改善前 | 改善後 |
|---|---|---|
| 首頁 | 16.7 秒 | 0.16 秒 |
| 租借頁櫃位清單 | 23.9 秒 | 0.40 秒 |
| 預約查看 | 1.7 秒，6% 失敗 | 0.12 秒，0 失敗 |
| 混合（首頁 60%、預約查看 30%、下單 10%） | 10 秒，35% 失敗 | 0.14 秒，0 失敗 |

加到 300 人同時操作，混合情境中位數 0.64 秒，仍然 0 失敗。

### 正式上線還需要做的（課堂專案沒有實作）
**資安**
- 全站 HTTPS；CORS 只允許正式網域；關掉 `/docs` 測試頁；刪掉測試帳號（`admin@gmail.com`／`admin123` 是公開的，而且管理者可以看全部訂單、會員電話）
- 註冊時用簡訊驗證碼確認手機（從根本擋假帳號）；登入失敗多次後加 CAPTCHA
- 後端放在 nginx 等反向代理後面時，要把代理的 IP 填進 `throttle.py` 的 `TRUSTED_PROXIES`，不然所有人都會被當成同一個 IP
- 開櫃 QR Code 改成「綁定這筆訂單、有時效、有簽章」的代碼（現在前端顯示的是固定的示範網址）
- 串接真正的金流，並驗證金流商回傳的簽章（現在的付款是模擬的）
- 登入 token 改存在 httpOnly cookie（現在存在 localStorage，網頁若被注入惡意程式可能被偷走）
- 管理者後台的緊急開櫃目前只記錄，沒有接真的櫃子；免費取消、移出保管前的簡訊通知只存設定值，還沒有退款與簡訊服務
- 操作紀錄（誰在什麼時候登入、取消了哪筆訂單）、資料庫定期備份
- 依《個人資料保護法》寫隱私權政策（有存姓名、Email、手機、待付款期間的 IP）

**大量湧入**
- 啟動多個後端程序（登入的密碼雜湊很吃 CPU：50 人同時登入，最慢的要等將近 2 秒）；次數限制存在資料庫，多個程序可以共用
- 資料庫換成 PostgreSQL（SQLite 同一時間只能有一個人寫入）；首頁剩餘數可以快取幾秒
- 熱門時段（例如小巨蛋演唱會）的排隊機制，首頁剩餘數自動更新
- 在 nginx 或 CDN 依 IP 限制整體請求頻率，擋大量灌請求

---

## 🔌 前端串接方式（給前端組員）

**1. 在 `frontend/vite.config.js` 加 proxy**，前端打 `/api/...` 會自動轉給後端，不會遇到 CORS 問題：
```js
export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': 'http://localhost:8000' } },
})
```

**2. 把寫死的資料換成 fetch**，例如 `HomePage.jsx`：
```jsx
import { useEffect, useState } from 'react'

const [stores, setStores] = useState([])

useEffect(() => {
  fetch('/api/stations')
    .then((res) => res.json())
    .then(setStores)
}, [])

// 原本的 STORES.filter(...) 改成 stores.filter(...)
```

開發時要同時開兩個終端機：一個跑前端 `npm run dev`、一個跑後端 `uvicorn main:app --reload`。

---

## ❓ 常見問題

- **`uvicorn: command not found`**：忘了啟用虛擬環境，先跑 `source .venv/bin/activate`。
- **`Address already in use`**：8000 port 被占用，可能是另一個終端機已經開著後端。關掉那個，或改用 `uvicorn main:app --reload --port 8001`（前端 proxy 也要跟著改）。
- **`python3: command not found`／Mac 跳出要安裝開發者工具**：到 python.org 下載安裝 Python 3。
- **顯示「密碼錯誤次數過多」「這個網路登入失敗太多次」「這個網路註冊太多帳號了」「這個網路目前已有 3 筆待付款」**：碰到次數限制了（開發時整台電腦算同一個 IP）。等訊息說的時間過去，或跑 `python init_db.py` 重建資料庫（會清空資料）。
- **多了 `locker.db-wal`、`locker.db-shm`**：WAL 模式的暫存檔，正常現象，不要刪（後端開著時刪掉可能讓資料庫壞掉）。
