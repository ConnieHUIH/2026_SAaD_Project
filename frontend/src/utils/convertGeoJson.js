import proj4 from 'proj4';
import rawGeoJson from '../data/mrtLine.json';

// 1. 定義台灣 TWD97 二度分帶 (EPSG:3826)
proj4.defs(
  "EPSG:3826",
  "+proj=tmerc +lat_0=0 +lon_0=121 +k=0.9999 +x_0=250000 +y_0=0 +ellps=GRS80 +towgs84=0,0,0,0,0,0,0 +units=m +no_defs"
);

// 2. 遞迴轉換所有座標點
function transformCoords(coords) {
  if (typeof coords[0] === "number") {
    const [lng, lat] = proj4("EPSG:3826", "EPSG:4326", [coords[0], coords[1]]);
    return coords.length === 3 ? [lng, lat, coords[2]] : [lng, lat];
  }
  return coords.map(transformCoords);
}

// 3. 轉換整份 GeoJSON
function convertGeoJsonToWgs84(geojson) {
  const cloned = JSON.parse(JSON.stringify(geojson));
  delete cloned.crs; // 移除舊的座標系統標籤

  if (cloned.type === "FeatureCollection") {
    cloned.features.forEach((feature) => {
      if (feature.geometry?.coordinates) {
        feature.geometry.coordinates = transformCoords(feature.geometry.coordinates);
      }
    });
  } else if (cloned.type === "Feature" && cloned.geometry?.coordinates) {
    cloned.geometry.coordinates = transformCoords(cloned.geometry.coordinates);
  }
  return cloned;
}

// 4. 匯出已經轉好成經緯度的 GeoJSON 給 JSX 使用
export const wgs84GeoJson = convertGeoJsonToWgs84(rawGeoJson);