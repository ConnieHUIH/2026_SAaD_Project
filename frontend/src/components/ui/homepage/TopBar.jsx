import WelcomeTitle from './WelcomeTitle'
import UserProfile from '../UserProfile'
import ThemeToggle from '../ThemeToggle'

export default function TopBar() {
  return (
    <div style={{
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
        <UserProfile onClick={null} />
      </div>
    </div>
  )
}