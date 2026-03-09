import { useState, useEffect } from 'react'
import EmployeeCard from './components/EmployeeCard'
import DetailPanel from './components/DetailPanel'
import { EMPLOYEES, STATUS_CONFIG, ROOMS } from './data'
import './App.css'

/** Live clock */
function Clock() {
  const [time, setTime] = useState(new Date())
  useEffect(() => {
    const t = setInterval(() => setTime(new Date()), 1000)
    return () => clearInterval(t)
  }, [])
  return (
    <span style={{ color: '#4ade80', fontFamily: 'Courier New', fontSize: '0.75rem', letterSpacing: '0.1em' }}>
      {time.toLocaleTimeString('zh-CN', { hour12: false })}
    </span>
  )
}

/** Single room tile */
function Room({ room, employees, onSelect }) {
  const cfg = STATUS_CONFIG[room.statusFilter[0]]
  return (
    <div
      className="p-4 pixel-border flex flex-col"
      style={{
        backgroundColor: cfg.bg,
        border: `2px solid ${cfg.color}44`,
        minHeight: 160,
        transition: 'border-color 300ms',
      }}
      onMouseEnter={e => e.currentTarget.style.borderColor = cfg.color + 'aa'}
      onMouseLeave={e => e.currentTarget.style.borderColor = cfg.color + '44'}
    >
      {/* Room header */}
      <div className="flex items-center gap-2 mb-3">
        <span style={{ fontSize: '0.9rem' }}>{room.icon}</span>
        <span
          className="text-xs font-bold tracking-widest"
          style={{ color: cfg.color, letterSpacing: '0.15em' }}
        >
          {room.title}
        </span>
        <span
          className="ml-auto text-xs px-1.5 py-0.5"
          style={{
            color: cfg.color,
            backgroundColor: cfg.color + '22',
            border: `1px solid ${cfg.color}44`,
            fontSize: '0.6rem',
          }}
        >
          {employees.length}人
        </span>
        {room.key === 'working' && <span className="blink text-xs" style={{ color: cfg.color }}>█</span>}
      </div>

      {/* Employees */}
      <div className="flex flex-wrap gap-4 flex-1">
        {employees.length === 0 ? (
          <div className="text-xs self-center w-full text-center" style={{ color: '#2d3748' }}>
            — 空 —
          </div>
        ) : (
          employees.map(e => (
            <EmployeeCard key={e.id} employee={e} onClick={onSelect} />
          ))
        )}
      </div>
    </div>
  )
}

export default function App() {
  const [selected, setSelected] = useState(null)
  const online = EMPLOYEES.filter(e => e.status !== 'offline').length

  return (
    <div className="min-h-screen p-4 md:p-6" style={{ backgroundColor: '#0d1117' }}>

      {/* ── Title bar ── */}
      <div
        className="mb-5 flex items-center gap-3 px-4 py-3 pixel-border"
        style={{ backgroundColor: '#0a0f1a', border: '1px solid #1e293b' }}
      >
        <span style={{ fontSize: '1.4rem' }}>🏢</span>
        <div>
          <h1
            className="font-bold tracking-widest glow-green"
            style={{ color: '#4ade80', fontFamily: 'Courier New', fontSize: '1.1rem', letterSpacing: '0.2em' }}
          >
            AI OFFICE
          </h1>
          <div className="text-xs mt-0.5" style={{ color: '#334155', letterSpacing: '0.05em' }}>
            员工: {EMPLOYEES.length} &nbsp;│&nbsp; 在线: {online} &nbsp;│&nbsp; 离线: {EMPLOYEES.length - online}
          </div>
        </div>

        <div className="ml-auto flex items-center gap-4">
          <Clock />
          <div className="flex items-center gap-1.5 text-xs" style={{ color: '#4ade80' }}>
            <span className="pulse-glow w-2 h-2 inline-block" style={{ backgroundColor: '#4ade80', color: '#4ade80' }} />
            LIVE
          </div>
        </div>
      </div>

      {/* ── Floor plan ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 mb-4">
        {ROOMS.map(room => (
          <Room
            key={room.key}
            room={room}
            employees={EMPLOYEES.filter(e => room.statusFilter.includes(e.status))}
            onSelect={setSelected}
          />
        ))}
      </div>

      {/* ── Legend ── */}
      <div
        className="flex gap-4 flex-wrap px-3 py-2 pixel-border"
        style={{ backgroundColor: '#0a0f1a', border: '1px solid #1e293b' }}
      >
        <span className="text-xs" style={{ color: '#334155', letterSpacing: '0.08em' }}>STATUS:</span>
        {Object.entries(STATUS_CONFIG).map(([key, cfg]) => (
          <div key={key} className="flex items-center gap-1.5 text-xs" style={{ color: cfg.color }}>
            <div className="w-2 h-2" style={{ backgroundColor: cfg.color }} />
            <span style={{ letterSpacing: '0.06em' }}>{cfg.label}</span>
          </div>
        ))}
        <span className="ml-auto text-xs" style={{ color: '#1e293b' }}>v0.1.0</span>
      </div>

      <DetailPanel employee={selected} onClose={() => setSelected(null)} />
    </div>
  )
}
