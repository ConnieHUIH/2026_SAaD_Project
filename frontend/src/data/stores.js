// 模擬的店鋪資料:只存「實際櫃位」,剩餘櫃位與狀態由 utils/lockers.js 計算
export const STORES = [
  {
    id: 'store-taipei-station',
    name: '台北車站',
    address: '臺北市中正區黎明里忠孝西路1段49號',
    line: 'BL 板南線 / R 淡水信義線',
    zones: [
      { name: '1 區: M3出口往臺鐵無障礙坡道旁', large: { total: 70, used: 16 }, small: { total: 42, used: 21 } },
      { name: '2 區: 捷運高鐵連通處', large: { total: 8, used: 3 },   small: { total: 20, used: 13 } }
    ],
    lat: 25.046180,
    lng: 121.517475,
  },
  {
    id: 'store-songshan-airport',
    name: '松山機場站',
    address: '臺北市松山區敦化北路338號',
    line: 'BR 文湖線',
    zones: [
      { name: '主區', large: { total: 2, used: 2 }, small: { total: 8, used: 4 } }
    ],
    lat: 25.063081,
    lng: 121.551614,
  },
  {
    id: 'store-taipei-arena',
    name: '台北小巨蛋站',
    address: '臺北市松山區南京東路4段10之1號',
    line: 'G 松山新店線',
    zones: [
      { name: '主區', large: { total: 6, used: 0 }, small: { total: 20, used: 1 } }
    ],
    lat: 25.051657,
    lng: 121.551496,
  },
  {
    id: 'store-memorial-hall',
    name: '國父紀念館站',
    address: '臺北市信義區忠孝東路四段400號 B1',
    line: 'BL 板南線',
    zones: [
      { name: '主區', large: { total: 12, used: 6 }, small: { total: 40, used: 16 } }
    ],
    lat: 25.041334,
    lng: 121.557392,
  }
]

// 依 id 找單一店家,租借頁會用到
export function getStoreById(id) {
  return STORES.find((store) => store.id === id)
}