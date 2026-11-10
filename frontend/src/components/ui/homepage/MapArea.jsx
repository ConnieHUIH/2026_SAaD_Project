import './MapArea.css'
import { MapContainer, TileLayer, GeoJSON, Marker, ZoomControl } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import L from 'leaflet'
import mrtLine from '../../../data/mrtLine.json'
import StationModal from './StationModal'

  // 設定自訂圖示
  const makeIcon = (size) => new L.Icon({
    iconUrl: '/lockerMarker.jpg', // 替換為你想要的圖示
    iconSize: [size, size], // 圖示大小
    iconAnchor: [size / 2, size], // 圖示錨點
    popupAnchor: [0, -size] // 彈出視窗錨點
  });
  const normalIcon = makeIcon(30) // 一般圖示 dot
  const selectedIcon = makeIcon(42) // 選中圖示

  // 設定捷運線樣式
  const LINE_COLORS = {
    '淡水線' : "#E3002C",
    '蘆洲線' : "#F8B61C",
    '板橋線' : "#0070BD",
    '中和線' : "#F8B61C",
    '新店線' : "#008659",
    '碧潭支線' : "#CEDC00",
    '新莊線' : "#F8B61C",
    '木柵線' : "#C48C31",
    '南港線' : "#0070BD",
    '信義線' : "#E3002C",
    '松山線' : "#008659",
    '小南門線' : "#008659",
    '內湖線' : "#C48C31",
    '環狀線' : "#FFDB00",
    '信義線東延段' : "#C48C31",
  }
  const geojsonMarker = (feature) => {
    return {
      color: LINE_COLORS[feature.properties.RouteName] || '#888',
      weight: 5,
      opacity:0.85
    };
  };

export default function MapArea({ stores, selectedStore, onSelect, onOpenModal}) {
  // 設定中心點座標
  const center = selectedStore ? [selectedStore.lat, selectedStore.lng] : [25.06265068, 121.54049683] // 預設中心

  return (
    <div className="map-area" onClick={(e) => e.stopPropagation()}>
      {/* key 改變時地圖會重建,才會移到新選的站點 */}      
    <MapContainer 
      key={selectedStore? selectedStore.id : 'default'}
      center={center} 
      zoom={13} 
      zoomControl={false}
      style={{ height: '100%', width: '100%' }}
    >

        {/* OpenStreetMap底圖 */}
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        />
        {/* Map控制Zoom畫面大小的+-功能列(位置) */}
        <ZoomControl position="bottomright" />

        {/* 渲染捷運線*/}
        <GeoJSON
          data = {mrtLine}
          style = {geojsonMarker}
        />

        {/* 選取站點連動 & 跳出 StationModal 詳細視窗*/}
        {stores.map((store) => {
          const isSelected = selectedStore?.id === store.id
          return (
            <Marker
              key={store.id}
              position={[store.lat, store.lng]}
              icon={isSelected ? selectedIcon : normalIcon}
              eventHandlers={{ click: () => {
                if (selectedStore ?.id === store.id) onOpenModal(store)
                else onSelect(store)
              }  
              }}
            >

            </Marker>
          )
        })}
      </MapContainer>
    </div>
  )
}