import { useState, useEffect } from 'react'
import PixelCharacter from './components/PixelCharacter'
import LeftPanel from './components/LeftPanel'
import { EMPLOYEES, STATUS_CONFIG, ROOMS } from './data'
import './App.css'

// 房间区域组件
function RoomArea({ room, employees, selectedId, onSelect }) {
  const cfg = STATUS_CONFIG[room.statusFilter[0]]
  
  return (
    <div
      className="room-area"
      style={{
        backgroundColor: cfg.bg,
        border: `2px solid ${cfg.color}44`,
        flex: 1,
        minHeight: '45%',
        padding: '16px',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* 房间标题 */}
      <div style={{
        position: 'absolute',
        top: 8,
        left: 12,
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        zIndex: 10,
      }}>
        <span style={{ fontSize: '1.2rem' }}>{room.icon}</span>
        <span style={{
          color: cfg.color,
          fontSize: '0.75rem',
          fontWeight: 'bold',
          letterSpacing: '0.15em',
        }}>{room.title}</span>
        <span style={{
          fontSize: '0.6rem',
          color: cfg.color,
          backgroundColor: cfg.color + '22',
          padding: '2px 6px',
          border: `1px solid ${cfg.color}44`,
        }}>{employees.length}人</span>
      </div>

      {/* 房间内的人物 */}
      <div style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: '24px',
        alignItems: 'flex-end',
        justifyContent: 'center',
        height: '100%',
        paddingTop: '32px',
        paddingBottom: '16px',
      }}>
        {employees.map((emp, idx) => (
          <div
            key={emp.id}
            onClick={() => onSelect(emp)}
            style={{
              cursor: 'pointer',
              transform: selectedId === emp.id ? 'scale(1.15)' : 'scale(1)',
              transition: 'transform 0.2s ease',
              filter: selectedId === emp.id ? `drop-shadow(0 0 8px ${emp.color})` : 'none',
            }}
          >
            <PixelCharacter employee={emp} />
            <div style={{
              textAlign: 'center',
              marginTop: '4px',
              fontSize: '0.65rem',
              color: emp.color,
              letterSpacing: '0.08em',
              backgroundColor: '#0f172a',
              padding: '2px 6px',
              border: `1px solid ${emp.color}66`,
              borderRadius: 0,
            }}>{emp.name}</div>
          </div>
        ))}
      </div>
    </div>
  )
}

export default function App() {
  const [selected, setSelected] = useState(null)
  const [currentTime, setCurrentTime] = useState(new Date())
  
  // 实时时钟
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  const online = EMPLOYEES.filter(e => e.status !== 'offline').length

  return (
    <div style={{
      minHeight: '100vh',
      backgroundColor: '#0a0a0a',
      display: 'flex',
      fontFamily: '"Courier New", monospace',
    }}>
      {/* 左侧面板 */}
      <LeftPanel 
        employees={EMPLOYEES}
        selected={selected}
        onSelect={setSelected}
        currentTime={currentTime}
      />

      {/* 右侧主视图 - 皇宫地图 */}
      <div style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        padding: '16px',
        gap: '12px',
      }}>
        {/* 顶部标题栏 */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '12px 16px',
          backgroundColor: '#0f0f0f',
          border: '1px solid #1a1a1a',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ fontSize: '1.5rem' }}>🏛️</span>
            <div>
              <h1 style={{
                color: '#ffd700',
                fontSize: '1.1rem',
                fontWeight: 'bold',
                letterSpacing: '0.2em',
                margin: 0,
                textShadow: '0 0 10px #ffd70055',
              }}>大明宫 AI 朝堂</h1>
              <div style={{
                color: '#666',
                fontSize: '0.7rem',
                marginTop: '2px',
              }}>臣僚: {EMPLOYEES.length} │ 当值: {online} │ 告假: {EMPLOYEES.length - online}</div>
            </div>
          </div>
          
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <span style={{ color: '#4ade80', fontSize: '0.75rem', letterSpacing: '0.1em' }}>
              {currentTime.toLocaleTimeString('zh-CN', { hour12: false })}
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span className="pulse-dot" style={{
                width: 8,
                height: 8,
                backgroundColor: '#4ade80',
                display: 'inline-block',
              }} />
              <span style={{ color: '#4ade80', fontSize: '0.7rem' }}>LIVE</span>
            </div>
          </div>
        </div>

        {/* 四大区域 */}
        <div style={{
          flex: 1,
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gridTemplateRows: '1fr 1fr',
          gap: '12px',
          minHeight: 0,
        }}>
          {ROOMS.map(room => (
            <RoomArea
              key={room.key}
              room={room}
              employees={EMPLOYEES.filter(e => room.statusFilter.includes(e.status))}
              selectedId={selected?.id}
              onSelect={setSelected}
            />
          ))}
        </div>

        {/* 底部状态图例 */}
        <div style={{
          display: 'flex',
          gap: 24,
          padding: '10px 16px',
          backgroundColor: '#0f0f0f',
          border: '1px solid #1a1a1a',
        }}>
          {Object.entries(STATUS_CONFIG).map(([key, cfg]) => (
            <div key={key} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <div style={{
                width: 8,
                height: 8,
                backgroundColor: cfg.color,
              }} />
              <span style={{ color: cfg.color, fontSize: '0.7rem', letterSpacing: '0.06em' }}>
                {cfg.label}
              </span>
            </div>
          ))}
          <div style={{ marginLeft: 'auto', color: '#333', fontSize: '0.65rem' }}>v2.0 朝廷版</div>
        </div>
      </div>
    </div>
  )
}
