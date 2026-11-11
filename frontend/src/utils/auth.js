// 登入、註冊:帳號密碼交給後端 /api/auth 驗證(密碼不會存在前端)
// 瀏覽器只記住兩樣東西:登入憑證 token、目前使用者的基本資料(顯示名字用)

const TOKEN_KEY = 'authToken';
const CURRENT_KEY = 'currentUser';

export const getToken = () => localStorage.getItem(TOKEN_KEY);

export const getCurrentUser = () =>
  JSON.parse(localStorage.getItem(CURRENT_KEY) || 'null');

// 呼叫需要登入的 API 時加在 headers 裡,例如:
// fetch('/api/reservations', { method: 'POST', headers: { 'Content-Type': 'application/json', ...authHeader() }, body })
export const authHeader = () => {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
};

// 登入狀態改變時通知畫面(例如右上角使用者選單要換名字)
// 想跟著更新的元件可以監聽:window.addEventListener(AUTH_CHANGE_EVENT, ...)
export const AUTH_CHANGE_EVENT = 'auth-change';
const notifyAuthChange = () => window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));

const saveUser = (user) => {
  localStorage.setItem(CURRENT_KEY, JSON.stringify(user));
  notifyAuthChange();
};

const saveLogin = (token, user) => {
  localStorage.setItem(TOKEN_KEY, token);
  saveUser(user);
};

const clearLogin = () => {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(CURRENT_KEY);
  notifyAuthChange();
};

// 呼叫後端,統一回傳 { ok: true, data } 或 { ok: false, status, message }
async function request(path, { method = 'GET', body } = {}) {
  try {
    const res = await fetch(path, {
      method,
      headers: { 'Content-Type': 'application/json', ...authHeader() },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, status: res.status, message: data.detail || '發生錯誤，請稍後再試' };
    }
    return { ok: true, data };
  } catch {
    return { ok: false, status: 0, message: '連不到伺服器，請確認後端有開' };
  }
}

// 登入成功:{ ok: true, user };失敗:{ ok: false, message }
export const login = async (email, password) => {
  const res = await request('/api/auth/login', { method: 'POST', body: { email, password } });
  if (!res.ok) return res;
  saveLogin(res.data.token, res.data.user);
  return { ok: true, user: res.data.user };
};

// 註冊成功:{ ok: true };失敗:{ ok: false, message }
export const register = async ({ name, email, phone, password }) => {
  const res = await request('/api/auth/register', { method: 'POST', body: { name, email, phone, password } });
  return res.ok ? { ok: true } : res;
};

export const logout = async () => {
  await request('/api/auth/logout', { method: 'POST' });
  clearLogin();
};

// 跟後端確認登入還有沒有效(例如過期了);回傳目前使用者或 null
export const checkLogin = async () => {
  if (!getToken()) return null;
  const res = await request('/api/auth/me');
  if (res.ok) {
    localStorage.setItem(CURRENT_KEY, JSON.stringify(res.data.user));
    return res.data.user;
  }
  if (res.status === 401) {
    clearLogin();
    return null;
  }
  return getCurrentUser(); // 後端沒開等狀況:先維持原本的登入狀態
};

// 修改姓名、手機:{ ok: true, user } 或 { ok: false, message }
export const updateProfile = async ({ name, phone }) => {
  const res = await request('/api/auth/me', { method: 'PATCH', body: { name, phone } });
  if (!res.ok) return res;
  saveUser(res.data.user);
  return { ok: true, user: res.data.user };
};

// 修改密碼:{ ok: true } 或 { ok: false, message }
export const changePassword = async (currentPassword, newPassword) => {
  const res = await request('/api/auth/change-password', {
    method: 'POST',
    body: { currentPassword, newPassword },
  });
  return res.ok ? { ok: true } : res;
};

// 其他頁面呼叫後端也可以用這個(會自動帶上登入 token),例如:
// const res = await apiRequest('/api/reservations/mine')
// if (res.ok) 用 res.data;否則顯示 res.message
export const apiRequest = request;
