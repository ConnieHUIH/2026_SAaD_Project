import { useNavigate } from 'react-router-dom'
import ThemeToggle from '../../components/ui/ThemeToggle'
import UserProfile from '../../components/ui/UserProfile'
import NotificationCenter from '../../components/ui/NotificationCenter'
const HEADER_HEIGHT = 80 // 定義在元件內或獨立存成 config

export default function InnerPageTopBar() {
    const navigate = useNavigate()

    return(
      <header style={{
        position: 'sticky',
        top: 0,
        zIndex: 900,
        height: `${HEADER_HEIGHT}px`,
        boxSizing: 'border-box',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 24px',
        backgroundColor: 'var(--card-bg)',
        borderBottom: '1px solid var(--border)'
      }}>
        {/* 左側: 回前頁+站名 */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <button
                className="btn-secondary"
                style={{ borderRadius: '8px', height: '36px'}}
                onClick={() => navigate(-1)}
            >
                ⬅
            </button>
            <img 
                src="/logo.svg" 
                alt="logo" 
                style={{ width: '28px', height: '28px', objectFit: 'contain' }} 
            />
            <p style={{ fontSize: '20px', margin: 0 }}>台北捷運置物櫃線上預約系統</p>
        </div>

        {/* 右側: 深淺色模式(如果要浮起來position: 'fixed', right: '20px') & UserProfile */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px'}}>
            <ThemeToggle /> 
            <NotificationCenter />
            <UserProfile /> 
        </div>
      </header>
    )
}