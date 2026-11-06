import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { login, register } from '../../utils/auth';
import './AuthPage.css';

export default function AuthPage({ mode = 'login' }) {
  const isLogin = mode === 'login';
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');

  const handleChange = (e) =>
    setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');

    if (isLogin) {
      const res = login(form.email, form.password);
      if (!res.ok) return setError(res.message);
      navigate('/'); // 登入成功回首頁(地圖)
    } else {
      const res = register(form);
      if (!res.ok) return setError(res.message);
      alert('註冊成功，請登入');
      navigate('/login');
    }
  };

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={handleSubmit}>
        <h2>{isLogin ? '登入' : '註冊'}</h2>

        {!isLogin && (
          <input name="name" placeholder="姓名" value={form.name}
                 onChange={handleChange} required />
        )}
        <input name="email" type="email" placeholder="Email"
               value={form.email} onChange={handleChange} required />
        <input name="password" type="password" placeholder="密碼"
               value={form.password} onChange={handleChange} required />

        {error && <p className="auth-error">{error}</p>}

        <button type="submit">{isLogin ? '登入' : '註冊'}</button>

        <p className="auth-switch">
          {isLogin ? (
            <>還沒有帳號？<Link to="/register">去註冊</Link></>
          ) : (
            <>已有帳號？<Link to="/login">去登入</Link></>
          )}
        </p>
        <Link to="/" className="auth-back">← 回地圖</Link>
      </form>
    </div>
  );
}