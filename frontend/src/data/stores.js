// 模擬的店鋪資料:只存「實際櫃位」,剩餘櫃位與狀態由 utils/lockers.js 計算
export const STORES = [
  {
    id: 'store-taipei-station',
    name: '台北車站',
    address: '臺北市中正區黎明里忠孝西路1段49號',
    totalLockers: 20,
    usedLockers: 12
  },
  {
    id: 'store-songshan-airport',
    name: '松山機場站',
    address: '臺北市松山區敦化北路338號',
    totalLockers: 15,
    usedLockers: 13
  },
  {
    id: 'store-taipei-arena',
    name: '台北小巨蛋站',
    address: '臺北市松山區南京東路4段10之1號',
    totalLockers: 10,
    usedLockers: 10
  },
  {
    id: 'store-memorial-hall',
    name: '國父紀念館站',
    address: '臺北市信義區忠孝東路四段400號 B1',
    totalLockers: 10,
    usedLockers: 10
  }
]

// 依 id 找單一店家,租借頁會用到
export function getStoreById(id) {
  return STORES.find((store) => store.id === id)
}