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
| `main.py` | API 程式（啟動入口） |
| `rules.py` | 業務規則：計費、24 小時上限、服務時間檢查 |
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
| 存放逾 24 小時，物品移出、繼續收費保管 30 天 | 單次預約最長 24 小時（資料庫 CHECK＋`rules.py`）；訂單狀態 `moved`＝已移出，櫃位釋出 |
| 每次使用限關開 1 次，密碼也限用 1 次 | 付款後產生 `access_code`；開櫃放入記 `deposited_at`，取件記 `picked_up_at`，之後密碼失效 |
| 付款方式：投幣／悠遊卡／電子支付 | `payment_methods` 表：官方電子支付＋線上信用卡（投幣、實體悠遊卡只能現場用，不列入）；`GET /api/payment-methods` |
| 大格約放 29 吋、小格約放 20 吋行李箱 | `locker_sizes.capacity_note` |
| 嚴禁寄放易腐、易燃及危險物品 | 前端在租借前顯示並請使用者勾選同意（之後建立訂單 API 會要求勾選） |
| 可用格數約每 3–5 分鐘更新 | 本系統從資料庫即時計算，沒有這個延遲 |

---

## 🗄️ 資料表

| 資料表 | 內容 |
|---|---|
| `stations` | 站點（id 與前端路由 `/rent/:storeId` 一致）、服務時間 |
| `zones` | 站內置物櫃區域，含官方位置描述（例如「M3出口往臺鐵無障礙坡道旁」） |
| `locker_sizes` | 尺寸、每小時價格、可放什麼 |
| `lockers` | 每一格實體櫃位（尺寸、櫃號、是否維修中） |
| `payment_methods` | 付款方式選項 |
| `users` | 使用者（一般會員／管理者） |
| `reservations` | 預約／訂單（時段、金額、狀態、付款方式、開櫃密碼、寄取時間） |

**訂單狀態：**
`pending_payment` 待付款 → `paid` 已付款 → `in_use` 使用中（已放入物品）→ `completed` 已取件
另外：`moved` 逾期移出保管、`cancelled` 取消

**「已使用」的櫃位不存在資料庫裡，而是即時算出來。** 一格櫃子符合下列任一條件就算已使用：
1. 櫃子維修中
2. 有 `in_use` 的預約（東西還在裡面；取件或被移出後才釋出）
3. 有 `paid` 的預約，而且現在正好在它的預約時段內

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
| GET | `/api/stations/{id}/lockers?start=&end=` | 該時段可選的櫃位（租借頁） | 🚧 |
| POST | `/api/reservations` | 建立訂單，回傳訂單編號與金額 | 🚧 |
| GET | `/api/reservations/{orderNo}` | 查訂單（憑證頁） | 🚧 |
| POST | `/api/reservations/{orderNo}/pay` | 模擬付款，產生開櫃密碼（付款頁） | 🚧 |
| POST | `/api/reservations/{orderNo}/unlock` | 模擬開櫃（開櫃模擬頁） | 🚧 |

**格式說明**
- `/api/stations` 的格式和前端 `STORES` 相同，只是每個 zone 多了 `location`、每個站多了 `serviceStart`、`serviceEnd`，所以 `utils/lockers.js` 不用改。
- 時間參數用 `2026-11-10T14:00` 這種格式（台灣時間）。前端用 `new Date().toISOString()` 送 UTC 時間也可以，後端會自動換算。
- `/api/quote` 範例：`/api/quote?size=small&start=2026-11-10T14:00&end=2026-11-10T15:01` → 計費 2 小時、20 元。不符規則時回傳 400，`detail` 會寫原因（例如「單次最多預約 24 小時」）。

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
