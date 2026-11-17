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

---

## 📂 檔案說明

| 檔案 | 用途 |
|---|---|
| `main.py` | API 程式（啟動入口）：站點、計價、付款方式 |
| `auth.py` | 登入 API：註冊、登入、查目前使用者、登出、修改個人資料與密碼 |
| `security.py` | 密碼雜湊（PBKDF2）與登入憑證雜湊，只用 Python 內建套件 |
| `reservations.py` | 預約流程 API：建立訂單、付款、開櫃、取消 |
| `availability.py` | 判斷「某格櫃子在某段時間能不能用」的共用 SQL |
| `rules.py` | 業務規則：計費、24 小時上限、服務時間、10 分鐘付款保留 |
| `schema.sql` | 資料表結構 |
| `seed_data.py` | 初始資料（站點位置、格數、費率來自捷運官網；付款方式；示範帳號） |
| `init_db.py` | 依 `schema.sql` + `seed_data.py` 建立 `locker.db` |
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
| 存放逾 24 小時，物品移出、繼續收費保管 30 天 | 單次預約最長 24 小時（資料庫 CHECK＋`rules.py`）；訂單狀態 `moved`＝已移出，櫃位釋出；逾時取件依「不滿 1 小時以 1 小時計」加收（`extra_amount`） |
| 每次使用限關開 1 次，密碼也限用 1 次 | 付款後產生 6 位數 `access_code`；放入物品關門後鎖定，取件時再開 1 次，之後密碼失效 |
| 付款方式：投幣／悠遊卡／電子支付 | `payment_methods` 表：官方電子支付＋線上信用卡（投幣、實體悠遊卡只能現場用，不列入）；`GET /api/payment-methods` |
| 大格約放 29 吋、小格約放 20 吋行李箱 | `locker_sizes.capacity_note` |
| 嚴禁寄放易腐、易燃及危險物品 | 建立訂單時必須傳 `agreeTerms: true`（前端要讓使用者勾選同意） |
| 可用格數約每 3–5 分鐘更新 | 本系統從資料庫即時計算，沒有這個延遲 |

---

**組上決定的規則（不是官方規定）**
- 使用者自己選要哪一格櫃子
- 下單後 10 分鐘內沒付款，訂單自動失效（`expired`），櫃位釋出
- 首頁的剩餘數是「現在這一刻」能用的格數；租借頁依使用者選的時段另外查
- 建立訂單時有帶登入 token，就記在登入的人名下；沒帶的話先記在「示範使用者」名下（過渡期，`reservations.py` 的 `DEMO_USER_EMAIL`）
- 開始時間不能早於現在（容許 5 分鐘誤差）；只能在預約時段內開櫃寄物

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

**訂單狀態：**
`pending_payment` 待付款 → `paid` 已付款 → `in_use` 使用中（已放入物品）→ `completed` 已取件
另外：`expired` 逾時未付款、`cancelled` 已取消、`moved` 逾期移出保管

**API 依時間判斷的狀態（不寫進資料庫）**
- `missed` 逾期未使用：已付款，但預約時段結束都沒來寄物 → 預約查看頁歸到「歷史紀錄」、櫃位釋出、不能取消
- `overdue: true` 逾時未取件：使用中（已寄物）但超過結束時間 → 東西還在櫃子裡，留在「進行中」並提醒取件，取件時加收費用

**「已使用」的櫃位不存在資料庫裡，而是即時算出來**（`availability.py`）。一格櫃子在某段時間符合下列任一條件就不能用：
1. 櫃子維修中
2. 有已付款或使用中的預約，而且時段重疊
3. 有使用中、但已超過結束時間的預約（逾時未取）：取件或被移出前整格都不能用
4. 有待付款、還在 10 分鐘保留期內的預約，而且時段重疊

初始資料會放 82 筆 `in_use` 的示範預約，讓各站的剩餘數量和前端 `stores.js` 一模一樣。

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
| POST | `/api/reservations` | 建立訂單（待付款，保留 10 分鐘）（租借頁「選好櫃子」） | ✅ |
| GET | `/api/reservations/{orderNo}` | 查訂單（憑證頁、付款頁、確認頁） | ✅ |
| POST | `/api/reservations/{orderNo}/pay` | 模擬付款，產生開櫃密碼（付款頁） | ✅ |
| POST | `/api/reservations/{orderNo}/unlock` | 模擬開櫃：第一次寄物、第二次取件（開櫃模擬頁） | ✅ |
| POST | `/api/reservations/{orderNo}/cancel` | 取消訂單（放入物品前才可以） | ✅ |
| POST | `/api/auth/register` | 註冊（name、email、phone、password） | ✅ |
| POST | `/api/auth/login` | 登入，回傳 token 和使用者資料 | ✅ |
| GET | `/api/auth/me` | 查目前登入的是誰（要帶 token） | ✅ |
| POST | `/api/auth/logout` | 登出，token 失效 | ✅ |
| PATCH | `/api/auth/me` | 修改自己的姓名、手機（個人檔案頁） | ✅ |
| POST | `/api/auth/change-password` | 修改密碼（個人檔案頁） | ✅ |
| GET | `/api/reservations/mine` | 我的所有預約，新的在前（預約查看頁，要登入） | ✅ |
| — | 管理者數據 | 時程表第 8、9 項 | 🚧 |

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
| 管理者 | `admin@test.com` | `admin123` |

前端已經寫好 `frontend/src/utils/auth.js`，直接用裡面的函式就好：`login()`、`register()`、`logout()`、`getCurrentUser()`、`checkLogin()`，以及呼叫其他 API 時加在 headers 的 `authHeader()`。

**登入** `POST /api/auth/login`
```json
{ "email": "user@test.com", "password": "123456" }
```
```json
{ "token": "（一長串）", "expiresAt": "2026-11-17T23:40:00",
  "user": { "id": 2, "name": "測試使用者", "email": "user@test.com", "phone": "0912345678", "role": "user" } }
```
帳號或密碼錯誤回 `401`。

**註冊** `POST /api/auth/register`
```json
{ "name": "小黃", "email": "huang@test.com", "phone": "0912-345-678", "password": "abcdef" }
```
成功回 **201** 和 `user`（不會自動登入）。Email 重複回 `409`；Email 格式錯、密碼少於 6 個字元、沒填姓名、沒填手機或手機格式錯回 `400`。
手機必填，只收台灣手機（09 開頭共 10 碼，可以有 `-` 或空格），存進資料庫時統一成 `0912345678`。

**之後的請求要帶上 token**，後端才知道是誰：
```
Authorization: Bearer <token>
```
例如建立訂單時帶上，訂單就會記在這個人名下：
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
{ "currentPassword": "123456", "newPassword": "newpass1" }
```
目前密碼錯、新密碼少於 6 個字元、新舊相同都回 `400`。改完後，其他裝置上的登入會失效，這台保持登入。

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
`POST /api/reservations`
```json
{ "lockerId": 152, "start": "2026-11-10T15:00", "end": "2026-11-10T17:00", "agreeTerms": true }
```
成功回 **201** 和訂單資料（格式見第 3 點），`status` 是 `pending_payment`，`holdExpiresAt` 是付款期限。
常見錯誤：`400` 時間不符規則／沒勾同意、`404` 櫃位不存在、`409` 這格已被訂走或維修中。

### 3. 憑證頁：查訂單
`GET /api/reservations/SAAD-20261110-00083`
```json
{
  "orderNo": "SAAD-20261110-00083", "status": "pending_payment", "statusText": "待付款",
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
`POST /api/reservations/SAAD-20261110-00083/pay`
```json
{ "paymentMethod": "linePay" }
```
成功回訂單資料，`status` 變成 `paid`，`accessCode` 會有 6 位數密碼。超過 10 分鐘才付款會回 `409`。

### 5. 開櫃模擬頁：開櫃
`POST /api/reservations/SAAD-20261110-00083/unlock`
```json
{ "accessCode": "365794" }
```
```json
{ "action": "deposit", "message": "櫃門已開啟，請放入物品並關上櫃門。取件時請再輸入同一組密碼。",
  "reservation": { "...": "同第 3 點，status 變成 in_use" } }
```
第一次呼叫是寄物（`action: deposit`），第二次是取件（`action: pickup`，`status` 變 `completed`，逾時會有 `extraAmount`）。密碼錯誤回 `403`。

### 6. 取消
`POST /api/reservations/SAAD-20261110-00083/cancel`（不用 body）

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
