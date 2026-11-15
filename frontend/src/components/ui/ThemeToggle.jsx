import { useState, useEffect } from 'react'

export default function ThemeToggle() {
  // 檢查目前 HTML 或是 localStorage 裡是不是 dark 模式
  const [isDark, setIsDark] = useState(() => {
    return document.documentElement.dataset.theme === 'dark' || localStorage.getItem('theme') === 'dark'
  })

  function toggleTheme() {
    const html = document.documentElement
    const next = html.dataset.theme === 'dark' ? 'light' : 'dark'
    html.dataset.theme = next
    localStorage.setItem('theme', next)
    
    // 切換時同步更新 React 狀態，讓圖示跟著換
    setIsDark(next === 'dark')
  }

  return (
    <button 
      className="btn-secondary theme-toggle" 
      onClick={toggleTheme} 
    >
      <img 
        src={isDark ? '/sun.svg' : '/moon.svg'} 
        alt="theme toggle" 
        style={{ width: '18px', height: '18px', objectFit: 'contain' }} 
      />
    </button>
  )
}