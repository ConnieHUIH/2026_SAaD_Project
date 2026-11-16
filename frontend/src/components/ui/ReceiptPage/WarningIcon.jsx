export default function WarningIcon({ size = 24 }) {
  return (
    <svg 
      width={size} 
      height={size} 
      viewBox="0 0 1024 1024" 
      xmlns="http://www.w3.org/2000/svg"
      style={{ flexShrink: 0 }}
    >
      {/* 外圈：黃色底與黑色邊框 */}
      <path 
        fill="#ffc107" 
        d="M512 64a448 448 0 1 1 0 896 448 448 0 0 1 0-896z" 
      />
      {/* 內部：黑色驚嘆號 (!) */}
      <path 
        fill="#000000" 
        d="M512 256a58.432 58.432 0 0 0-58.24 63.744l23.36 256.384a35.072 35.072 0 0 0 69.76 0l23.296-256.384A58.432 58.432 0 0 0 512 256zm0 512a51.2 51.2 0 1 0 0-102.4 51.2 51.2 0 0 0 0 102.4z" 
      />
    </svg>
  )
}