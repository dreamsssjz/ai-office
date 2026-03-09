import { useState } from 'react'
import { STATUS_CONFIG } from '../data'

/** Format elapsed time from a timestamp */
function elapsed(startTime) {
  if (!startTime) return null
  const mins = Math.floor((Date.now() - startTime) / 60000)
  if (mins < 60) return `${mins}m`
  return `${Math.floor(mins / 60)}h ${mins % 60}m`
}

export default function EmployeeCard({ employee, onClick }) {
  const [hovered, setHovered] = useState(false)
  const cfg = STATUS_CONFIG[employee.status]
  const time = elapsed(employee.startTime)

  return (
    <div
      className="flex flex-col items-center gap-1 cursor-pointer card-appear"
      onClick={() => onClick(employee)}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      title={employee.task}
    >
      {/* Desk tile */}
      <div
        className="relative w-16 h-16 flex items-center justify-center pixel-border"
        style={{
          backgroundColor: cfg.bg,
          border: `2px solid ${cfg.color}`,
          transform: hovered ? 'scale(1.12) translateY(-2px)' : 'scale(1)',
          transition: 'transform 120ms ease, box-shadow 120ms ease',
          boxShadow: hovered
            ? `0 0 12px ${cfg.color}88, -2px 0 0 #000, 2px 0 0 #000, 0 -2px 0 #000, 0 2px 0 #000`
            : undefined,
        }}
      >
        {/* Status dot */}
        <div
          className="absolute top-1 right-1 w-2 h-2 pulse-glow"
          style={{ backgroundColor: cfg.color, color: cfg.color, borderRadius: 0 }}
        />
        {/* Avatar */}
        <span
          className={employee.status !== 'offline' ? 'float' : ''}
          style={{ fontSize: '1.6rem', lineHeight: 1 }}
        >
          {employee.emoji}
        </span>
        {/* Elapsed time badge */}
        {time && employee.status !== 'offline' && (
          <div
            className="absolute bottom-0 left-0 right-0 text-center"
            style={{
              fontSize: '0.45rem',
              backgroundColor: 'rgba(0,0,0,0.7)',
              color: cfg.color,
              letterSpacing: '0.05em',
              lineHeight: '1.4',
            }}
          >
            {time}
          </div>
        )}
      </div>

      {/* Name tag */}
      <div
        className="text-xs px-2 py-0.5 pixel-border"
        style={{
          backgroundColor: '#0f172a',
          color: cfg.color,
          border: `1px solid ${cfg.color}`,
          fontSize: '0.65rem',
          letterSpacing: '0.08em',
        }}
      >
        {employee.name}
      </div>
    </div>
  )
}
