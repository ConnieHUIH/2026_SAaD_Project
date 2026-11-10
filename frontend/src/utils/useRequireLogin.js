import { useEffect, useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { checkLogin } from './auth'

// 需要登入才能看的頁面用(個人檔案、預約查看)
// 沒登入就帶去登入頁,登入後會自動回到這一頁
// 回傳 [user, setUser];確認完之前 user 是 null
export default function useRequireLogin() {
  const navigate = useNavigate()
  const location = useLocation()
  const [user, setUser] = useState(null)

  useEffect(() => {
    let alive = true
    checkLogin().then((current) => {
      if (!alive) return
      if (!current) navigate('/login', { replace: true, state: { from: location.pathname } })
      else setUser(current)
    })
    return () => { alive = false }
  }, [navigate, location.pathname])

  return [user, setUser]
}
