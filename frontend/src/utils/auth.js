import { users } from '../data/users';

const CURRENT_KEY = 'currentUser';
const REGISTERED_KEY = 'registeredUsers';

// 寫死的帳號 + 本次註冊的帳號
const getAllUsers = () => {
  const registered = JSON.parse(localStorage.getItem(REGISTERED_KEY) || '[]');
  return [...users, ...registered];
};

export const login = (email, password) => {
  const user = getAllUsers().find(
    (u) => u.email === email && u.password === password
  );
  if (!user) return { ok: false, message: '帳號或密碼錯誤' };

  const { password: _pw, ...safeUser } = user; // 不把密碼存進登入狀態
  localStorage.setItem(CURRENT_KEY, JSON.stringify(safeUser));
  return { ok: true, user: safeUser };
};

export const register = ({ name, email, password }) => {
  if (getAllUsers().some((u) => u.email === email)) {
    return { ok: false, message: '此 Email 已被註冊' };
  }
  const newUser = { id: Date.now(), name, email, password, role: 'user' };
  const registered = JSON.parse(localStorage.getItem(REGISTERED_KEY) || '[]');
  localStorage.setItem(REGISTERED_KEY, JSON.stringify([...registered, newUser]));
  return { ok: true };
};

export const getCurrentUser = () =>
  JSON.parse(localStorage.getItem(CURRENT_KEY) || 'null');

export const logout = () => localStorage.removeItem(CURRENT_KEY);