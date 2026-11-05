import './MapArea.css'
import { MapContainer, TileLayer, Marker, Popup, ZoomControl } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import L from 'leaflet'

  // 設定自訂圖示
  const makeIcon = (size) => new L.Icon({
    iconUrl: '/lockerMarker.jpg', // 替換為你想要的圖示
    iconSize: [size, size], // 圖示大小
    iconAnchor: [size / 2, size], // 圖示錨點
    popupAnchor: [0, -size] // 彈出視窗錨點
  });
  const normalIcon = makeIcon(30) // 一般圖示 dot
  const selectedIcon = makeIcon(42) // 選中圖示

export default function MapArea({ stores, selectedStore, onSelect, getInfo }) {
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
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        />
        <ZoomControl position="bottomright" />

        {/* 所有站點一直顯示,點擊才選取 */}
        {stores.map((store) => {
          const isSelected = selectedStore?.id === store.id
          const info = getInfo(store)
          return (
            <Marker
              key={store.id}
              position={[store.lat, store.lng]}
              icon={isSelected ? selectedIcon : normalIcon}
              eventHandlers={{ click: () => onSelect(store) }}
            >
              <Popup>
                <h3>{store.name}</h3>
                <p>可用櫃位:{info.available} / {info.total}</p>
              </Popup>
            </Marker>
          )
        })}
      </MapContainer>
    </div>
  )
}