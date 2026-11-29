import WelcomeTitle from './WelcomeTitle'
import UserProfile from '../UserProfile'
import ThemeToggle from '../ThemeToggle'
import NotificationCenter from '../NotificationCenter'
import './TopBar.css'

// 頂部標題列:首頁、登入註冊、個人檔案、預約查看都共用
export default function TopBar() {
  return (
    <div className="top-bar" style={{
        display: 'flex',
        flexDirection: 'row',    // 橫排
        justifyContent: 'space-between', // 標題靠左、按鈕靠右
        gap: '12px',             // 框與框的間距
        alignItems: 'center',   // 各框以中線對齊,小框不會被拉高
        flexWrap: 'wrap'
    }}>
      <WelcomeTitle />
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <ThemeToggle /> {/* 深淺色切換 */}
        <NotificationCenter />
        <UserProfile onClick={null} />
      </div>
    </div>
  )
}
