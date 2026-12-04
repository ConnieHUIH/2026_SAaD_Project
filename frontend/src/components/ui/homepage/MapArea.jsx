import './MapArea.css'
import L from 'leaflet'
import { useEffect, useState } from 'react'
import { MapContainer, TileLayer, GeoJSON, Marker, ZoomControl, Tooltip, useMap } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import { getStatus } from '../../../utils/lockers'
import { wgs84GeoJson } from '../../../utils/convertGeoJson'

// 依滿位程度選顏色:0 綠 / 1 黃 / 2 橘 / 3 紅
const COLOR_NAMES = ['green', 'yellow', 'orange', 'red']

// 捷運線要不要加光暈:false = 乾淨(白色外框 + 線色),true = 原本的發光效果
const USE_GLOW = false

// 圖示快取:同顏色同大小只建立一次
const iconCache = {}
const getIcon = (level, size) => {
  const key = `${level}-${size}`
  if (!iconCache[key]) {
    iconCache[key] = new L.Icon({
      iconUrl: `/lockerMarker-${COLOR_NAMES[level]}.svg`, // 檔案放在 public/
      iconSize: [size, size],
      iconAnchor: [size / 2, size],
      popupAnchor: [0, -size]
    })
  }
  return iconCache[key]
}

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

  // 線不接收滑鼠事件(interactive: false):點線等於點地圖,不會出現手指游標或擋住圖釘
  const geojsonMarker = (feature) => {
    return {
      color: LINE_COLORS[feature.properties.RouteName] || '#888',
      weight: 3.5,
      opacity: 1,
      lineCap: 'round',
      lineJoin: 'round',
      interactive: false,
      className: USE_GLOW ? 'glow-line' : 'line-main'
    };
  };

const casingStyle = () => ({
  weight: 6.5,
  opacity: 1,
  lineCap: 'round',
  lineJoin: 'round',
  interactive: false,
  className: 'line-casing'
});


const outerGlowStyle = (feature) => ({
  color: LINE_COLORS[feature.properties.RouteName] || '#888',
  weight: 12,
  opacity: 0.22,
  lineCap: 'round',
  lineJoin: 'round',
  interactive: false
});

const innerGlowStyle = (feature) => ({
  color: LINE_COLORS[feature.properties.RouteName] || '#888',
  weight: 7,
  opacity: 0.5,
  lineCap: 'round',
  lineJoin: 'round',
  interactive: false
});

function ZoomLevelListener({ onZoomChange }) {
  const map = useMap()

  useEffect(() => {
    const updateZoom = () => onZoomChange(map.getZoom())

    updateZoom()
    map.on('zoomend', updateZoom)

    return () => {
      map.off('zoomend', updateZoom)
    }
  }, [map, onZoomChange])

  return null
}

const STATION_LABEL_ZOOM = 14

export default function MapArea({ stores, selectedStore, onSelect, onOpenModal}) {
  
  const [zoom, setZoom] = useState(13)
  // 設定中心點座標
  const center = [25.06265068, 121.54049683] // 預設中心

  return (
    <div className="map-area" onClick={(e) => e.stopPropagation()}>
      {/* key 改變時地圖會重建,才會移到新選的站點 */}      
    <MapContainer 
      center={center} 
      zoom={13} 
      zoomControl={false}
      style={{ height: '100%', width: '100%' }}
    >
        <ZoomLevelListener onZoomChange={setZoom} />

        {/* OpenStreetMap底圖 */}
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          referrerPolicy="origin"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          opacity={0.6}
        />
        {/* Map控制Zoom畫面大小的+-功能列(位置) */}
        <ZoomControl position="bottomright" />

        {/* 渲染捷運線:後渲染的在上面,所以順序是 外框/光暈 → 線 */}
        {USE_GLOW ? (
          <>
            <GeoJSON key="outer" data={wgs84GeoJson} style={outerGlowStyle} />
            <GeoJSON key="inner" data={wgs84GeoJson} style={innerGlowStyle} />
          </>
        ) : (
          <GeoJSON key="casing" data={wgs84GeoJson} style={casingStyle} />
        )}
        <GeoJSON
          key="line"
          data = {wgs84GeoJson}
          style = {geojsonMarker}
        />

        {/* 選取站點連動 & 跳出 StationModal 詳細視窗*/}
        {stores.map((store) => {
          const isSelected = selectedStore?.id === store.id
          const { level } = getStatus(store)
          return (
            <Marker
              key={store.id}
              position={[store.lat, store.lng]}
              icon={getIcon(level, isSelected ? 42 : 35)}
              zIndexOffset={isSelected ? 1000 : 0}   // 選到的站點圖釘蓋在其他上面
              eventHandlers={{ 
                click: () => {
                onSelect(store)
                onOpenModal(store)
              } 
            }}
            >
            {/* 縮放夠大時顯示站名;選到的站點縮小時也顯示,其他站點縮小時不顯示,避免標籤擠在一起 */}
            {(zoom >= STATION_LABEL_ZOOM || isSelected) && (
                <Tooltip
                  permanent
                  direction="top"
                  offset={[0, -20]}
                  className="station-name-tooltip"
                >
                  {store.name}
                </Tooltip>
            )}
            </Marker>
          )
        })}
      </MapContainer>
    </div>
  )
}