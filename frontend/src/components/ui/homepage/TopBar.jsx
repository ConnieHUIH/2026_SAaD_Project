import WelcomeTitle from './WelcomeTitle'
import UserProfile from '../UserProfile'

export default function TopBar() {
  return (
    <div style={{
        position: 'fixed',
        top: '15px',
        left: '15px',
        zIndex: 900,
        display: 'flex',
        flexDirection: 'row',    // 橫排
        gap: '12px',             // 框與框的間距
        alignItems: 'center',   // 各框以中線對齊,小框不會被拉高
        flexWrap: 'wrap',
        maxWidth: 'calc(100vw - 180px)'  // 避免擠到右上角切換按鈕
    }}>
      <WelcomeTitle />
      <UserProfile onClick={null} />
    </div>
  )
}