import { useEffect, useState } from 'react'

export default function useSvg(url, enabled) {
  const [src, setSrc] = useState('')
  useEffect(() => {
    if (!enabled) return
    let alive = true
    let objectUrl = ''
    fetch(url)
      .then((res) => { if (!res.ok) throw new Error(`HTTP ${res.status}`); return res.text() })
      .then((text) => {
        if (!alive || !text.includes('<svg')) return
        objectUrl = URL.createObjectURL(new Blob([text], { type: 'image/svg+xml' }))
        setSrc(objectUrl)
      })
      .catch((err) => console.warn('SVG 載入失敗，改用預設圖示:', err))
    return () => {
      alive = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [url, enabled])
  return src
}