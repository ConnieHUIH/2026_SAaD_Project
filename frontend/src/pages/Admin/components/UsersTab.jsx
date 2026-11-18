import React, { useState } from 'react'

export default function UsersTab({
  users,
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
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* 搜尋與篩選列 */}
      <div className="admin-card" style={{ padding: '18px 20px' }}>
        <div className="admin-toolbar">
          <div className="admin-search-box">
            <span>🔍</span>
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
              <option value="admin">系統管理者 (admin)</option>
              <option value="user">一般會員 (user)</option>
            </select>
          </div>
        </div>
      </div>

      {/* 使用者清單表格 */}
      <div className="admin-card">
        <div className="admin-card-header">
          <h2 className="admin-card-title">
            <span>👥</span> 會員帳號與權限清單
            <span style={{ fontSize: '13px', fontWeight: 'normal', color: 'var(--text-muted)', marginLeft: '8px' }}>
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
                            backgroundColor: user.role === 'admin' ? '#7da6c3' : '#adb5bd',
                            color: '#fff',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: 'bold',
                            fontSize: '12px',
                          }}
                        >
                          {user.name ? user.name[0] : 'U'}
                        </div>
                        <span style={{ fontWeight: 600 }}>{user.name}</span>
                      </div>
                    </td>
                    <td>{user.email}</td>
                    <td>{user.phone || '未綁定'}</td>
                    <td>
                      {user.role === 'admin' ? (
                        <span className="admin-tag tag-in_use">⭐ 系統管理員</span>
                      ) : (
                        <span className="admin-tag tag-completed">一般會員</span>
                      )}
                    </td>
                    <td>
                      {user.status === 'active' ? (
                        <span style={{ color: '#28a745', fontWeight: 600, fontSize: '12px' }}>● 正常</span>
                      ) : (
                        <span style={{ color: '#dc3545', fontWeight: 600, fontSize: '12px' }}>⚠️ 逾期警示</span>
                      )}
                    </td>
                    <td>{user.createdAt}</td>
                    <td>
                      <strong>{user.bookingCount}</strong> 次
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <div style={{ display: 'flex', gap: '6px', justifyContent: 'center' }}>
                        <button
                          className="btn-secondary-admin"
                          style={{ fontSize: '12px', padding: '4px 8px' }}
                          onClick={() => {
                            onToggleRole(user.id)
                            showToast(`已變更【${user.name}】身分權限為 ${user.role === 'admin' ? '一般會員' : '系統管理員'}！`)
                          }}
                        >
                          {user.role === 'admin' ? '降為會員' : '設為管理員'}
                        </button>
                        <button
                          className="btn-secondary-admin"
                          style={{ fontSize: '12px', padding: '4px 8px' }}
                          onClick={() => {
                            onToggleStatus(user.id)
                            showToast(`已切換【${user.name}】帳號狀態！`)
                          }}
                        >
                          {user.status === 'active' ? '標為警示' : '解除警示'}
                        </button>
                      </div>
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
