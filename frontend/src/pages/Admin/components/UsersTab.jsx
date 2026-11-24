import { useState } from 'react'

export default function UsersTab({
  users,
  currentUserId,
  onToggleRole,
  onToggleStatus,
  showToast,
}) {
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedRole, setSelectedRole] = useState('all')

  const filteredUsers = users.filter((u) => {
    if (selectedRole !== 'all' && u.role !== selectedRole) return false
    if (searchTerm.trim()) {
      const q = searchTerm.trim().toLowerCase()
      const matchName = u.name.toLowerCase().includes(q)
      const matchEmail = u.email.toLowerCase().includes(q)
      const matchPhone = u.phone && u.phone.includes(q)
      if (!matchName && !matchEmail && !matchPhone) return false
    }
    return true
  })

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* 搜尋與篩選列 */}
      <div className="admin-card">
        <div className="admin-toolbar">
          <div className="admin-search-box">
            <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>搜尋</span>
            <input
              type="text"
              placeholder="搜尋使用者姓名、Email 或手機電話..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
              >
                ✕
              </button>
            )}
          </div>

          <div className="admin-filter-group">
            <select
              className="admin-select"
              value={selectedRole}
              onChange={(e) => setSelectedRole(e.target.value)}
            >
              <option value="all">所有身分角色</option>
              <option value="admin">系統管理員 (admin)</option>
              <option value="user">一般會員 (user)</option>
            </select>
          </div>
        </div>
      </div>

      {/* 使用者清單表格 */}
      <div className="admin-card">
        <div className="admin-card-header">
          <h2 className="admin-card-title">
            <span>會員帳號與權限清單</span>
            <span style={{ fontSize: '13px', fontWeight: 'normal', color: 'var(--text-muted)' }}>
              （共 {filteredUsers.length} 位會員）
            </span>
          </h2>
        </div>

        <div className="admin-table-wrapper">
          <table className="admin-table">
            <thead>
              <tr>
                <th>會員姓名</th>
                <th>電子郵件</th>
                <th>聯絡電話</th>
                <th>身分權限</th>
                <th>帳號狀態</th>
                <th>註冊日期</th>
                <th>累計預約次數</th>
                <th style={{ textAlign: 'center' }}>權限管理</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan="8" style={{ textAlign: 'center', padding: '36px', color: 'var(--text-muted)' }}>
                    查無符合條件的使用者
                  </td>
                </tr>
              ) : (
                filteredUsers.map((user) => (
                  <tr key={user.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <div
                          style={{
                            width: 28,
                            height: 28,
                            borderRadius: '50%',
                            backgroundColor: user.role === 'admin' ? '#7da6c3' : 'var(--border)',
                            color: user.role === 'admin' ? '#ffffff' : 'var(--text)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: 600,
                            fontSize: '12px',
                          }}
                        >
                          {user.name ? user.name[0] : 'U'}
                        </div>
                        <span style={{ fontWeight: 600 }}>{user.name}</span>
                      </div>
                    </td>
                    <td>{user.email}</td>
                    <td>{user.phone || '無電話紀錄'}</td>
                    <td>
                      {user.role === 'admin' ? (
                        <span className="admin-tag tag-in_use">系統管理員</span>
                      ) : (
                        <span className="admin-tag">一般會員</span>
                      )}
                    </td>
                    <td>
                      {user.status === 'active' ? (
                        <span className="admin-tag tag-available">正常啟用</span>
                      ) : (
                        <span className="admin-tag tag-overdue">已停權</span>
                      )}
                    </td>
                    <td style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{user.registeredAt}</td>
                    <td style={{ fontWeight: 600 }}>{user.totalOrders || 0} 次</td>
                    <td style={{ textAlign: 'center' }}>
                      {user.id === currentUserId ? (
                        <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>目前登入的帳號</span>
                      ) : (
                      <div style={{ display: 'flex', gap: '6px', justifyContent: 'center' }}>
                        <button
                          className="btn-secondary-admin"
                          style={{ padding: '3px 8px', fontSize: '11px' }}
                          onClick={async () => {
                            if (await onToggleRole(user.id)) showToast(`已變更【${user.name}】的身分權限！`)
                          }}
                        >
                          {user.role === 'admin' ? '降為會員' : '設為管理員'}
                        </button>
                        <button
                          className={user.status === 'active' ? 'btn-danger-admin' : 'btn-primary-admin'}
                          style={{ padding: '3px 8px', fontSize: '11px' }}
                          onClick={async () => {
                            if (await onToggleStatus(user.id)) {
                              showToast(user.status === 'active'
                                ? `已停權【${user.name}】：可以登入查看訂單，但不能預約、付款。`
                                : `已恢復【${user.name}】的帳號。`)
                            }
                          }}
                        >
                          {user.status === 'active' ? '停權' : '恢復'}
                        </button>
                      </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
