export default function UserProfile({ onClick }) {
  return (
    <button
      onClick={onClick}
      aria-label="使用者"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: '70px',
        minHeight: '70px',
        boxSizing: 'border-box',
        backgroundColor: 'var(--card-bg)',
        color: ' #7da6c3',
        border: '1px solid var(--border)',
        borderRadius: '12px',
        boxShadow: '0 2px 6px #7da6c3',
        cursor: 'pointer',
        padding: 0
      }}
    >
        <svg width="30" height="30" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="1.6"
            strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="8" r="4" />
            <path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8" />
        </svg>
    </button>
  )
}