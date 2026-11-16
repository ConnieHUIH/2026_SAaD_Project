export default function StepBar({ currentStep = 3 }) {
  const steps = [
    '選站點',
    '選時間與櫃位',
    '確認預約',
    '付款',
    '預約成功'
  ]

  return (
    <div style={{
      backgroundColor: 'var(--card-bg, #fff)',
      borderBottom: '1px solid var(--border, #ddd)',
      padding: '16px 24px',
      display: 'flex',
      justifyContent: 'center',
      alignItem: 'center'
    }}>
      <div style={{ display: 'flex', alignItems: 'center', width: '100%', maxWidth: '700px', justifyContent: 'space-between' }}>
        {steps.map((label, index) => {
          const stepNumber = index + 1
          const isActive = stepNumber === currentStep
          const isPassed = stepNumber < currentStep

          return (
            <div key={index} style={{ display: 'flex', alignItems: 'center', flex: index < steps.length - 1 ? 1 : 'none' }}>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', position: 'relative' }}>
                <div style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '50%',
                  backgroundColor: isActive || isPassed ? '#7da6c3' : 'var(--border, #e0e0e0)',
                  color: isActive || isPassed ? '#fff' : 'var(--text-muted, #666)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 'bold',
                  fontSize: '14px',
                  boxShadow: isActive ? '0 0 0 4px color-mix(in srgb, #7da6c3 30%, transparent)' : 'none'
                }}>
                  {stepNumber}
                </div>
                <span style={{
                  fontSize: '12px',
                  marginTop: '6px',
                  whiteSpace: 'nowrap',
                  color: isActive ? '#7da6c3' : 'var(--text-muted, #666)',
                  fontWeight: isActive ? 'bold' : 'normal'
                }}>
                  {label}
                </span>
              </div>
              {index < steps.length - 1 && (
                <div style={{
                  flex: 1,
                  height: '2px',
                  backgroundColor: stepNumber < currentStep ? '#7da6c3' : 'var(--border, #ddd)',
                  margin: '0 8px',
                  marginBottom: '20px'
                }} />
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}