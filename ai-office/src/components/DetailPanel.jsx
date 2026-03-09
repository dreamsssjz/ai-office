import { useEffect, useState } from 'react'
import { STATUS_CONFIG } from '../data'

function elapsed(startTime) {
  if (!startTime) return null
  const mins = Math.floor((Date.now() - startTime) / 60000)
  if (mins < 60) return `${mins} 分钟`
  return `${Math.floor(mins / 60)} 小时 ${mins % 60} 分钟`
}

export default function DetailPanel({ employee, onClose }) {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (employee) {
      setVisible(false)
      requestAnimationFrame(() => setVisible(true))
    }
  }, [employee])

  // Close on Escape
  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  if (!employee) return null
  const cfg = STATUS_CONFIG[employee.status]
  const time = elapsed(employee.startTime)

  return (
    <div
      className="fixed inset-0 flex items-center justify-center z-50"
      onClick={onClose}
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/70" style={{ backdropFilter: 'blur(2px)' }} />

      {/* Panel */}
      <div
        className={`relative z-10 pixel-border ${visible ? 'slide-in' : ''}`}
        style={{
          backgroundColor: '#0b1120',
          border: `2px solid ${cfg.color}`,
          minWidth: 320,
          maxWidth: 420,
          width: '90vw',
          boxShadow: `0 0 32px ${cfg.color}44, -2px 0 0 #000, 2px 0 0 #000, 0 -2px 0 #000, 0 2px 0 #000`,
        }}
        onClick={e => e.stopPropagation()}
      >
        {/* Title bar */}
        <div
          className="flex items-center gap-2 px-4 py-2 text-xs"
          style={{ backgroundColor: cfg.color + '22', borderBottom: `1px solid ${cfg.color}44` }}
        >
          <span className="blink" style={{ color: cfg.color }}>█</span>
          <span style={{ color: cfg.color, letterSpacing: '0.12em' }}>EMPLOYEE_PROFILE.exe</span>
          <button
            className="ml-auto pixel-btn px-2 py-0.5 cursor-pointer"
            style={{ color: cfg.color, border: `1px solid ${cfg.color}`, backgroundColor: 'transparent', fontSize: '0.65rem' }}
            onClick={onClose}
          >
            ✕
          </button>
        </div>

        <div className="p-5">
          {/* Header */}
          <div className="flex items-center gap-4 mb-5">
            <div
              className="w-16 h-16 flex items-center justify-center pixel-border flex-shrink-0"
              style={{ backgroundColor: cfg.bg, border: `2px solid ${cfg.color}` }}
            >
              <span className="float" style={{ fontSize: '2rem' }}>{employee.emoji}</span>
            </div>
            <div className="flex-1 min-w-0">
              <div
                className="font-bold text-lg leading-tight"
                style={{ color: cfg.color, fontFamily: 'Courier New', letterSpacing: '0.06em' }}
              >
                {employee.name}
              </div>
              <div className="text-xs mt-0.5" style={{ color: '#64748b' }}>{employee.role}</div>
              <div
                className="inline-block mt-1.5 text-xs px-2 py-0.5 pixel-border"
                style={{ color: cfg.color, border: `1px solid ${cfg.color}`, backgroundColor: cfg.bg, fontSize: '0.6rem', letterSpacing: '0.1em' }}
              >
                ● {cfg.label}
              </div>
            </div>
          </div>

          {/* Stats row */}
          {time && (
            <div
              className="flex gap-3 mb-4 text-xs"
              style={{ borderTop: `1px solid #1e293b`, borderBottom: `1px solid #1e293b`, padding: '8px 0' }}
            >
              <div style={{ color: '#475569' }}>⏱ 持续时间</div>
              <div style={{ color: cfg.color }}>{time}</div>
            </div>
          )}

          {/* Current task */}
          <div className="mb-4">
            <div className="text-xs mb-1.5 flex items-center gap-1" style={{ color: '#475569' }}>
              <span>▶</span> 当前任务
            </div>
            <div
              className="text-sm p-3 pixel-border leading-relaxed"
              style={{ backgroundColor: '#111827', color: '#cbd5e1', border: '1px solid #1e293b', fontSize: '0.8rem' }}
            >
              {employee.task}
            </div>
          </div>

          {/* History */}
          {employee.history?.length > 0 && (
            <div className="mb-5">
              <div className="text-xs mb-1.5 flex items-center gap-1" style={{ color: '#475569' }}>
                <span>◎</span> 历史任务
              </div>
              <div className="flex flex-col gap-1">
                {employee.history.map((h, i) => (
                  <div
                    key={i}
                    className="text-xs px-3 py-1.5 pixel-border"
                    style={{ backgroundColor: '#0f172a', color: '#64748b', border: '1px solid #1e293b', fontSize: '0.72rem' }}
                  >
                    <span style={{ color: '#334155', marginRight: 6 }}>{String(i + 1).padStart(2, '0')}.</span>
                    {h}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Close button */}
          <button
            className="w-full text-sm py-2 pixel-btn pixel-border cursor-pointer"
            style={{
              backgroundColor: '#111827',
              color: cfg.color,
              border: `1px solid ${cfg.color}`,
              letterSpacing: '0.15em',
              fontSize: '0.75rem',
            }}
            onClick={onClose}
          >
            [ 关闭档案 ]
          </button>
        </div>
      </div>
    </div>
  )
}
