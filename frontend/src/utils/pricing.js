export const PRICE_PER_HOUR = { large: 20, small: 10 }
export const MAX_HOURS = 24        // 單次最長 24 小時
export const MAX_ADVANCE_DAYS = 7  // 最多提前一週預約

// 不滿 1 小時以 1 小時計(與後端一致)
export function billableHours(start, end) {
  const ms = new Date(end) - new Date(start)
  return Math.max(1, Math.ceil(ms / 3600000))
}

export function calcAmount(size, start, end) {
  return billableHours(start, end) * PRICE_PER_HOUR[size]
}

// 檢查時段,回傳錯誤訊息;空字串代表沒問題(營業時間不檢查)
export function validateRange(start, end) {
  const s = new Date(start)
  const e = new Date(end)
  if (isNaN(s) || isNaN(e)) return '請選擇開始與結束時間'
  if (e <= s) return '結束時間必須晚於開始時間'
  if (e - s > MAX_HOURS * 3600000) return `單次最多租借 ${MAX_HOURS} 小時`

  const now = new Date()
  if (s < new Date(now.getTime() - 3 * 60000)) return '開始時間不能早於現在' //3 min緩衝
  if (s - now > MAX_ADVANCE_DAYS * 24 * 3600000) return `只能預約 ${MAX_ADVANCE_DAYS} 天內的櫃子`
  return ''
}