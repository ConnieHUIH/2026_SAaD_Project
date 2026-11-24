import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import TopBar from '../../components/ui/homepage/TopBar'
import { updateProfile, changePassword, logout } from '../../utils/auth'
import useRequireLogin from '../../utils/useRequireLogin'
import './AccountPages.css'
import './ProfilePage.css'

const ROLE_TEXT = { user: '一般會員', admin: '管理者' }

// '2026-11-10T23:36:38' → '2026/11/10'
const formatDate = (iso) => {
  if (!iso) return '—'
  const d = new Date(iso)
  return `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`
}

// '0912345678' → '0912-345-678'(資料庫存 10 碼,顯示時加上分隔)
const formatPhone = (phone) => phone.replace(/^(\d{4})(\d{3})(\d{3})$/, '$1-$2-$3')

export default function ProfilePage() {
  const navigate = useNavigate()
  const [user, setUser] = useRequireLogin() // 沒登入會被帶去登入頁

  // 基本資料
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState({ name: '', phone: '' })
  const [profileMsg, setProfileMsg] = useState(null) // { type: 'success' | 'error', text }
  const [savingProfile, setSavingProfile] = useState(false)

  // 修改密碼
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' })
  const [pwMsg, setPwMsg] = useState(null)
  const [savingPw, setSavingPw] = useState(false)

  if (!user) {
    return (
      <div className="account-page">
        <TopBar />
        <p className="account-loading">載入中…</p>
      </div>
    )
  }

  const startEdit = () => {
    setForm({ name: user.name, phone: user.phone || '' })
    setProfileMsg(null)
    setEditing(true)
  }

  const saveProfile = async (e) => {
    e.preventDefault()
    setProfileMsg(null)
    setSavingProfile(true)
    const res = await updateProfile({ name: form.name, phone: form.phone })
    setSavingProfile(false)
    if (!res.ok) return setProfileMsg({ type: 'error', text: res.message })
    setUser(res.user)
    setEditing(false)
    setProfileMsg({ type: 'success', text: '個人資料已更新' })
  }

  const savePassword = async (e) => {
    e.preventDefault()
    setPwMsg(null)
    if (pw.next !== pw.confirm) {
      return setPwMsg({ type: 'error', text: '兩次輸入的新密碼不一樣' })
    }
    setSavingPw(true)
    const res = await changePassword(pw.current, pw.next)
    setSavingPw(false)
    if (!res.ok) return setPwMsg({ type: 'error', text: res.message })
    setPw({ current: '', next: '', confirm: '' })
    setPwMsg({ type: 'success', text: '密碼已更新，其他裝置需要重新登入' })
  }

  const handleLogout = async () => {
    await logout()
    navigate('/')
  }

  return (
    <div className="account-page">
      <TopBar />

      <main className="account-main">
        <div className="account-heading">
          <button className="btn-secondary account-back" onClick={() => navigate('/')}>⬅ 回地圖</button>
          <h2>個人檔案</h2>
        </div>

        {/* 基本資料 */}
        <section className="account-card">
          <div className="profile-summary">
            <div className="profile-avatar">{user.name.slice(0, 1)}</div>
            <div className="profile-summary-text">
              <p className="profile-name">{user.name}</p>
              <p className="profile-email">{user.email}</p>
            </div>
            <span className="profile-role">{ROLE_TEXT[user.role] || user.role}</span>
          </div>

          <div className="account-card-title">
            <h3>基本資料</h3>
            {!editing && <button className="btn-secondary" onClick={startEdit}>編輯</button>}
          </div>

          {editing ? (
            <form className="account-form" onSubmit={saveProfile}>
              <div className="account-field">
                <label htmlFor="profile-name">姓名</label>
                <input id="profile-name" value={form.name} maxLength={30} required
                       onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div className="account-field">
                <label htmlFor="profile-email">Email</label>
                <input id="profile-email" value={user.email} disabled />
                <span className="account-hint">Email 是登入帳號，不能修改</span>
              </div>
              <div className="account-field">
                <label htmlFor="profile-phone">手機</label>
                <input id="profile-phone" type="tel" inputMode="numeric" placeholder="例如 0912345678"
                       value={form.phone} required
                       onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                <span className="account-hint">逾時未取件或櫃位異常時，會用這支手機聯絡你</span>
              </div>

              {profileMsg && <p className={`account-message is-${profileMsg.type}`}>{profileMsg.text}</p>}

              <div className="account-btn-row">
                <button type="submit" className="account-btn" disabled={savingProfile}>
                  {savingProfile ? '儲存中…' : '儲存'}
                </button>
                <button type="button" className="btn-secondary account-btn-secondary"
                        onClick={() => { setEditing(false); setProfileMsg(null) }}>
                  取消
                </button>
              </div>
            </form>
          ) : (
            <>
              <dl className="profile-info">
                <div><dt>姓名</dt><dd>{user.name}</dd></div>
                <div><dt>Email</dt><dd>{user.email}</dd></div>
                <div><dt>手機</dt><dd>{user.phone ? formatPhone(user.phone) : <span className="profile-empty">未填寫</span>}</dd></div>
                <div><dt>身分</dt><dd>{ROLE_TEXT[user.role] || user.role}</dd></div>
                <div><dt>註冊日期</dt><dd>{formatDate(user.createdAt)}</dd></div>
              </dl>
              {profileMsg && <p className={`account-message is-${profileMsg.type}`}>{profileMsg.text}</p>}
            </>
          )}
        </section>

        {/* 修改密碼 */}
        <section className="account-card">
          <div className="account-card-title">
            <h3>修改密碼</h3>
          </div>
          <form className="account-form" onSubmit={savePassword}>
            <div className="account-field">
              <label htmlFor="pw-current">目前密碼</label>
              <input id="pw-current" type="password" autoComplete="current-password" required
                     value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} />
            </div>
            <div className="account-field">
              <label htmlFor="pw-next">新密碼</label>
              <input id="pw-next" type="password" autoComplete="new-password" minLength={8} required
                     placeholder="至少 8 個字元，不能用常見密碼"
                     value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} />
            </div>
            <div className="account-field">
              <label htmlFor="pw-confirm">再輸入一次新密碼</label>
              <input id="pw-confirm" type="password" autoComplete="new-password" minLength={8} required
                     value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} />
            </div>

            {pwMsg && <p className={`account-message is-${pwMsg.type}`}>{pwMsg.text}</p>}

            <div className="account-btn-row">
              <button type="submit" className="account-btn" disabled={savingPw}>
                {savingPw ? '更新中…' : '更新密碼'}
              </button>
            </div>
          </form>
        </section>

        {/* 其他操作 */}
        <section className="account-card account-btn-row profile-actions">
          {/* 管理者帳號不能預約,改成前往管理者後台 */}
          {user.role === 'admin'
            ? <button className="account-btn" onClick={() => navigate('/admin')}>前往管理者後台</button>
            : <button className="account-btn" onClick={() => navigate('/orders')}>查看我的預約</button>}
          <button className="btn-secondary account-btn-secondary" onClick={handleLogout}>登出</button>
        </section>
      </main>
    </div>
  )
}
