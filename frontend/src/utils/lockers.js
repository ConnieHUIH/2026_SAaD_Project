// 剩餘櫃位
export function getAvailable(store) {
  return store.totalLockers - store.usedLockers
}

// 狀態文字與顏色,全站統一規則
export function getStatus(store) {
  const available = getAvailable(store)
  const ratio = available / store.totalLockers

  if (available === 0) return { text: '已額滿', color: '#dc3545' }
  if (ratio <= 0.2)    return { text: '即將滿櫃', color: '#ffc107' }
  return { text: '空位充裕', color: '#28a745' }
}