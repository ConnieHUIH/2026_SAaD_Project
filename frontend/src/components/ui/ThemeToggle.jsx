function ThemeToggle() {
  function toggleTheme() {
    const html = document.documentElement
    const next = html.dataset.theme === 'dark' ? 'light' : 'dark'
    html.dataset.theme = next
    localStorage.setItem('theme', next)
  }

  return <button className="btn-secondary theme-toggle" onClick={toggleTheme}>☼ / ☾</button>
}

export default ThemeToggle