import { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { login, register } from '../../utils/auth';
import TopBar from '../../components/ui/homepage/TopBar';
import './AccountPages.css';
import './AuthPage.css';

export default function AuthPage({ mode = 'login' }) {
  const isLogin = mode === 'login';
  const navigate = useNavigate();
  const location = useLocation();
  // 從其他頁面被帶來登入時(例如沒登入就點「預約查看」),登入後回到原本那頁
  const from = location.state?.from || '/';
  const justRegistered = location.state?.registered; // 剛註冊完被帶到登入頁

  const [form, setForm] = useState({ name: '', email: location.state?.email || '', phone: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false); // 送出中,避免重複點

  const handleChange = (e) =>
    setForm({ ...form, [e.target.name]: e.target.value });

  // 帳號密碼交給後端驗證(utils/auth.js 會呼叫 /api/auth)
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (isLogin) {
        const res = await login(form.email, form.password);
        if (!res.ok) return setError(res.message);
        // 登入成功:回原本那頁(預設是首頁地圖)
        // 管理者帳號不能預約,所以直接進管理者後台(原本就是要去後台的頁面就照原本的)
        const isAdmin = res.user?.role === 'admin';
        navigate(isAdmin && !from.startsWith('/admin') ? '/admin' : from, { replace: true });
      } else {
        const res = await register(form);
        if (!res.ok) return setError(res.message);
        // 註冊成功:帶到登入頁,幫忙填好 Email
        navigate('/login', { state: { registered: true, email: form.email, from } });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="account-page">
      <TopBar />

      <main className="auth-main">
        <form className="account-card account-form auth-card" onSubmit={handleSubmit}>
          <div>
            <h2 className="auth-title">{isLogin ? '登入' : '註冊'}</h2>
            <p className="auth-subtitle">
              {isLogin ? '登入後即可預約置物櫃、查看訂單' : '建立帳號，開始預約置物櫃'}
            </p>
          </div>

          {isLogin && justRegistered && (
            <p className="account-message is-success">註冊成功，請登入</p>
          )}

          {!isLogin && (
            <div className="account-field">
              <label htmlFor="auth-name">姓名</label>
              <input id="auth-name" name="name" placeholder="請輸入姓名"
                     value={form.name} onChange={handleChange} required />
            </div>
          )}

          <div className="account-field">
            <label htmlFor="auth-email">Email</label>
            <input id="auth-email" name="email" type="email" placeholder="example@mail.com"
                   autoComplete="email"
                   value={form.email} onChange={handleChange} required />
          </div>

          {!isLogin && (
            <div className="account-field">
              <label htmlFor="auth-phone">手機</label>
              <input id="auth-phone" name="phone" type="tel" inputMode="numeric"
                     placeholder="例如 0912345678" autoComplete="tel"
                     value={form.phone} onChange={handleChange} required />
              <span className="account-hint">逾時未取件或櫃位異常時，會用這支手機聯絡你</span>
            </div>
          )}

          <div className="account-field">
            <label htmlFor="auth-password">密碼</label>
            <input id="auth-password" name="password" type="password"
                   placeholder={isLogin ? '請輸入密碼' : '至少 8 個字元'}
                   autoComplete={isLogin ? 'current-password' : 'new-password'}
                   minLength={isLogin ? undefined : 8}
                   value={form.password} onChange={handleChange} required />
            {!isLogin && (
              <span className="account-hint">不能用 12345678、password 這類常見密碼，也不能跟 Email 一樣</span>
            )}
          </div>

          {error && <p className="account-message is-error">{error}</p>}

          <button type="submit" className="account-btn" disabled={loading}>
            {loading ? '處理中…' : isLogin ? '登入' : '註冊'}
          </button>

          <p className="auth-switch">
            {isLogin ? (
              <>還沒有帳號？<Link to="/register" state={{ from }}>去註冊</Link></>
            ) : (
              <>已有帳號？<Link to="/login" state={{ from }}>去登入</Link></>
            )}
          </p>
          <button type="button" className="btn-secondary account-back" onClick={() => navigate('/')}>⬅ 回地圖</button>
        </form>
      </main>
    </div>
  );
}
