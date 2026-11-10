// 某一種尺寸(large / small)的總數與已用數,跨所有區加總
function sumSize(store, size) {
  return store.zones.reduce(
    (acc, zone) => ({
      total: acc.total + zone[size].total,
      used: acc.used + zone[size].used
    }),
    { total: 0, used: 0 }
  )
}

// 大櫃 / 小櫃剩餘
export function getLargeAvailable(store) {
  const { total, used } = sumSize(store, 'large')
  return total - used
}

export function getSmallAvailable(store) {
  const { total, used } = sumSize(store, 'small')
  return total - used
}

// 全站總櫃數與剩餘
export function getTotal(store) {
  return sumSize(store, 'large').total + sumSize(store, 'small').total
}

export function getAvailable(store) {
  return getLargeAvailable(store) + getSmallAvailable(store)
}

// 依「剩餘 / 總數」判斷等級:level 越大越嚴重
export const LEVELS = [
  { level: 0, text: '空位充裕', color: '#28a745' },
  { level: 1, text: '櫃位稍滿', color: '#ffc107' },
  { level: 2, text: '即將滿櫃', color: '#ea7c1c' },
  { level: 3, text: '已額滿',   color: '#dc3545' }
]

function getLevel(available, total) {
  if (total === 0) return 3            // 該尺寸本站沒有櫃子,視為不可租
  if (available === 0) return 3
  const ratio = available / total      // 剩餘比例,越小越滿
  if (ratio <= 0.25) return 2
  if (ratio <= 0.5) return 1
  return 0
}

// 單一尺寸的狀態(Modal 可以分別顯示大櫃、小櫃的顏色)
export function getSizeStatus(store, size) {
  const { total, used } = sumSize(store, size)
  return LEVELS[getLevel(total - used, total)]
}

// 站點整體狀態:取大櫃、小櫃中「較嚴重」的那個,但只要有一種還能租就不算額滿
export function getStatus(store) {
  const large = getSizeStatus(store, 'large')
  const small = getSizeStatus(store, 'small')

  // 兩種都滿 → 已額滿
  if (large.level === 3 && small.level === 3) return LEVELS[3]

  // 其中一種滿了,另一種還有 → 至少顯示「即將滿櫃」
  const worst = Math.max(large.level, small.level)
  return LEVELS[Math.min(worst, 2)]
}