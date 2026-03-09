import { useState, useEffect, useCallback, useRef } from 'react'
import { EMPLOYEES, STATUS_CONFIG } from '../data'
import PixelSprite, { STATUS_BUBBLES } from './PixelSprite'
import DayNightCycle, { TimeDisplay, getCurrentShichen } from './DayNightCycle'

const TILE_SIZE = 40
const GRID_W = 32
const GRID_H = 20

// 地图区域定义
const ZONES = {
  court: { 
    x: 1, y: 1, w: 14, h: 8, 
    name: '朝堂', 
    color: '#722F37',
    walkable: { x: [2, 13], y: [6, 8] }
  },
  study: { 
    x: 17, y: 1, w: 14, h: 8, 
    name: '御书房', 
    color: '#2F4F4F',
    walkable: { x: [18, 30], y: [4, 8] }
  },
  training: { 
    x: 1, y: 11, w: 14, h: 8, 
    name: '演武场', 
    color: '#556B2F',
    walkable: { x: [2, 13], y: [12, 18] }
  },
  quarters: { 
    x: 17, y: 11, w: 14, h: 8, 
    name: '厢房', 
    color: '#8B4513',
    walkable: { x: [18, 30], y: [13, 18] }
  },
}

// 角色映射
const ROLE_MAP = {
  xiaoshuai: 'prime',
  analyst: 'analyst',
  architect: 'architect',
  designer: 'designer',
  frontend: 'frontend',
  backend: 'backend',
  tester: 'tester',
}

// 获取官员所在区域
function getZoneAt(x, y) {
  for (const [key, zone] of Object.entries(ZONES)) {
    if (x >= zone.x && x < zone.x + zone.w && y >= zone.y && y < zone.y + zone.h) {
      return { key, ...zone }
    }
  }
  return null
}

// 获取官员应该在的区域
function getTargetZone(status) {
  const map = { working: 'court', meeting: 'study', idle: 'training', offline: 'quarters' }
  return ZONES[map[status] || 'court']
}

// 在区域内随机位置
function getRandomPosInZone(zone) {
  const margin = 1
  return {
    x: zone.x + margin + Math.random() * (zone.w - margin * 2),
    y: zone.y + margin + Math.random() * (zone.h - margin * 2),
  }
}

// 检查两个角色是否靠近
function areCharactersNear(char1, char2, distance = 3) {
  const dx = char1.x - char2.x
  const dy = char1.y - char2.y
  return Math.sqrt(dx * dx + dy * dy) < distance
}

// 任务进度条组件
function TaskProgressBar({ task, progress, priority = 'normal' }) {
  const priorityColors = {
    low: '#60a5fa',
    normal: '#4ade80',
    high: '#facc15',
    urgent: '#f87171'
  }
  const color = priorityColors[priority] || priorityColors.normal
  
  return (
    <div style={{ marginTop: 8 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#a0a0a0', marginBottom: 4 }}>
        <span style={{ color: '#d4a574' }}>{task}</span>
        <span style={{ color }}>{progress}%</span>
      </div>
      <div style={{
        width: '100%',
        height: 6,
        backgroundColor: '#333',
        borderRadius: 3,
        overflow: 'hidden',
        border: '1px solid #555'
      }}>
        <div style={{
          width: `${progress}%`,
          height: '100%',
          backgroundColor: color,
          borderRadius: 3,
          transition: 'width 0.3s ease',
          boxShadow: `0 0 8px ${color}50`
        }} />
      </div>
    </div>
  )
}

// 官员详情面板组件
function OfficialDetailPanel({ official, onClose, allOfficials }) {
  if (!official) return null
  
  const role = ROLE_MAP[official.id]
  const status = STATUS_CONFIG[official.status]
  const partner = official.isInteracting ? allOfficials.find(c => c.id === official.interactingWith) : null
  
  // 模拟任务数据
  const tasks = [
    { name: official.task || '暂无任务', progress: Math.floor(Math.random() * 40) + 60, priority: 'normal' },
    { name: '本周目标完成度', progress: Math.floor(Math.random() * 30) + 70, priority: 'high' },
  ]
  
  // 模拟统计数据
  const stats = {
    tasksCompleted: Math.floor(Math.random() * 20) + 10,
    codeCommits: Math.floor(Math.random() * 50) + 20,
    collaborations: Math.floor(Math.random() * 15) + 5,
    efficiency: Math.floor(Math.random() * 20) + 80
  }
  
  return (
    <>
      {/* 遮罩层 */}
      <div 
        onClick={onClose}
        style={{
          position: 'fixed',
          top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: 'rgba(0,0,0,0.7)',
          zIndex: 200,
        }}
      />
      
      {/* 面板 */}
      <div style={{
        position: 'fixed',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        width: 360,
        background: 'linear-gradient(180deg, #2a1810 0%, #1a0f0a 100%)',
        border: '3px solid #8b7355',
        borderRadius: 12,
        padding: 20,
        zIndex: 201,
        boxShadow: '0 0 40px rgba(0,0,0,0.8), 0 0 20px rgba(255,215,0,0.2)',
        animation: 'panelIn 0.3s ease-out'
      }}>
        {/* 关闭按钮 */}
        <button
          onClick={onClose}
          style={{
            position: 'absolute',
            top: 10,
            right: 10,
            background: 'transparent',
            border: '1px solid #8b7355',
            borderRadius: 4,
            color: '#8b7355',
            width: 28,
            height: 28,
            cursor: 'pointer',
            fontSize: 16,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
        >×</button>
        
        {/* 头部信息 */}
        <div style={{ display: 'flex', gap: 16, marginBottom: 16 }}>
          <div style={{
            width: 80,
            height: 80,
            background: '#1a0f0a',
            border: '2px solid #FFD700',
            borderRadius: 8,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            position: 'relative'
          }}>
            <PixelSprite
              role={role}
              direction="front"
              status={official.status}
              style={{ transform: 'scale(1.5)' }}
            />
            <div style={{
              position: 'absolute',
              bottom: -8,
              background: status.color,
              color: '#000',
              padding: '2px 8px',
              borderRadius: 10,
              fontSize: 10,
              fontWeight: 'bold'
            }}>{status.label}</div>
          </div>
          
          <div style={{ flex: 1 }}>
            <h2 style={{ color: '#FFD700', margin: '0 0 4px', fontSize: 20 }}>{official.name}</h2>
            <div style={{ color: '#8b7355', fontSize: 13, marginBottom: 4 }}>{official.title}</div>
            <div style={{ color: '#a0a0a0', fontSize: 11 }}>{official.role}</div>
            {official.character && (
              <div style={{ color: '#d4a574', fontSize: 11, marginTop: 4 }}>
                原型: {official.character} {official.emoji}
              </div>
            )}
          </div>
        </div>
        
        {/* 互动状态 */}
        {partner && (
          <div style={{
            background: 'rgba(255,215,0,0.1)',
            border: '1px solid #FFD700',
            borderRadius: 6,
            padding: 10,
            marginBottom: 16,
            display: 'flex',
            alignItems: 'center',
            gap: 8
          }}>
            <span style={{ fontSize: 16 }}>💬</span>
            <span style={{ color: '#FFD700', fontSize: 12 }}>
              正在与 <strong>{partner.name}</strong> 交谈
            </span>
          </div>
        )}
        
        {/* 任务进度 */}
        <div style={{
          background: 'rgba(0,0,0,0.3)',
          borderRadius: 8,
          padding: 12,
          marginBottom: 16
        }}>
          <h3 style={{ color: '#FFD700', margin: '0 0 12px', fontSize: 14, borderBottom: '1px solid #8b7355', paddingBottom: 6 }}>
            📋 当前任务
          </h3>
          {tasks.map((task, i) => (
            <TaskProgressBar key={i} task={task.name} progress={task.progress} priority={task.priority} />
          ))}
        </div>
        
        {/* 统计数据 */}
        <div style={{
          background: 'rgba(0,0,0,0.3)',
          borderRadius: 8,
          padding: 12,
          marginBottom: 16
        }}>
          <h3 style={{ color: '#FFD700', margin: '0 0 12px', fontSize: 14, borderBottom: '1px solid #8b7355', paddingBottom: 6 }}>
            📊 本周统计
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <StatItem label="完成任务" value={stats.tasksCompleted} unit="个" />
            <StatItem label="代码提交" value={stats.codeCommits} unit="次" />
            <StatItem label="协作次数" value={stats.collaborations} unit="次" />
            <StatItem label="工作效率" value={stats.efficiency} unit="%" />
          </div>
        </div>
        
        {/* 历史记录 */}
        {official.history && official.history.length > 0 && (
          <div style={{
            background: 'rgba(0,0,0,0.3)',
            borderRadius: 8,
            padding: 12
          }}>
            <h3 style={{ color: '#FFD700', margin: '0 0 12px', fontSize: 14, borderBottom: '1px solid #8b7355', paddingBottom: 6 }}>
              📜 近期记录
            </h3>
            <div style={{ maxHeight: 100, overflowY: 'auto' }}>
              {official.history.slice().reverse().map((item, i) => (
                <div key={i} style={{
                  color: '#8b7355',
                  fontSize: 11,
                  padding: '4px 0',
                  borderBottom: i < official.history.length - 1 ? '1px dotted #333' : 'none'
                }}>
                  • {item}
                </div>
              ))}
            </div>
          </div>
        )}
        
        {/* 操作按钮 */}
        <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
          <button style={{
            flex: 1,
            padding: '8px 12px',
            background: '#8b4513',
            border: 'none',
            borderRadius: 6,
            color: '#fff',
            fontSize: 12,
            cursor: 'pointer'
          }}>💬 发送消息</button>
          <button style={{
            flex: 1,
            padding: '8px 12px',
            background: '#2d5a3d',
            border: 'none',
            borderRadius: 6,
            color: '#fff',
            fontSize: 12,
            cursor: 'pointer'
          }}>📋 分配任务</button>
        </div>
      </div>
      
      <style>{`
        @keyframes panelIn {
          0% { transform: translate(-50%, -50%) scale(0.8); opacity: 0; }
          100% { transform: translate(-50%, -50%) scale(1); opacity: 1; }
        }
      `}</style>
    </>
  )
}

// 统计项组件
function StatItem({ label, value, unit }) {
  return (
    <div style={{ textAlign: 'center', padding: '6px 0', background: 'rgba(255,255,255,0.05)', borderRadius: 4 }}>
      <div style={{ color: '#FFD700', fontSize: 16, fontWeight: 'bold' }}>{value}{unit}</div>
      <div style={{ color: '#8b7355', fontSize: 10 }}>{label}</div>
    </div>
  )
}

// 地砖组件
function FloorTile({ x, y, color, isBorder }) {
  const shade = isBorder ? -40 : ((x + y) % 2 === 0 ? -10 : 0)
  const adjustColor = (hex, amt) => {
    const num = parseInt(hex.replace('#', ''), 16)
    const r = Math.max(0, Math.min(255, (num >> 16) + amt))
    const g = Math.max(0, Math.min(255, ((num >> 8) & 0x00FF) + amt))
    const b = Math.max(0, Math.min(255, (num & 0x0000FF) + amt))
    return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`
  }
  
  return (
    <div style={{
      position: 'absolute',
      left: x * TILE_SIZE,
      top: y * TILE_SIZE,
      width: TILE_SIZE,
      height: TILE_SIZE,
      backgroundColor: adjustColor(color, shade),
      border: isBorder ? '2px solid #3d2817' : '1px solid rgba(0,0,0,0.1)',
    }} />
  )
}

// 场景装饰
function Decoration({ type, x, y }) {
  const renderThrone = () => (
    <div style={{ position: 'absolute', left: x * TILE_SIZE, top: y * TILE_SIZE }}>
      <div style={{ position: 'absolute', width: 120, height: 20, background: '#8B7355', left: 0, top: 100 }} />
      <div style={{ position: 'absolute', width: 80, height: 100, background: '#8B0000', left: 20, top: 0, borderRadius: '40px 40px 0 0' }} />
      <div style={{ position: 'absolute', width: 60, height: 80, background: '#FFD700', left: 30, top: 10, borderRadius: '30px 30px 0 0', opacity: 0.3 }} />
      <div style={{ position: 'absolute', width: 20, height: 30, background: '#FFD700', left: 50, top: 30, borderRadius: '50%' }} />
      <div style={{ position: 'absolute', width: 20, height: 60, background: '#FFD700', left: 10, top: 40, borderRadius: '10px' }} />
      <div style={{ position: 'absolute', width: 20, height: 60, background: '#FFD700', left: 90, top: 40, borderRadius: '10px' }} />
      <div style={{ position: 'absolute', width: 100, height: 30, background: '#8B0000', left: 10, top: 70, border: '3px solid #FFD700' }} />
    </div>
  )
  
  const renderDesk = () => (
    <div style={{ position: 'absolute', left: x * TILE_SIZE, top: y * TILE_SIZE }}>
      <div style={{ width: 140, height: 50, background: '#654321', borderRadius: 4, border: '2px solid #8B4513' }}>
        <div style={{ position: 'absolute', width: 30, height: 20, background: '#F5F5DC', left: 20, top: 10, borderRadius: 2 }} />
        <div style={{ position: 'absolute', width: 15, height: 25, background: '#2F4F4F', left: 100, top: 5 }} />
      </div>
      <div style={{ position: 'absolute', width: 10, height: 30, background: '#654321', left: 10, top: 50 }} />
      <div style={{ position: 'absolute', width: 10, height: 30, background: '#654321', left: 120, top: 50 }} />
    </div>
  )
  
  const renderBookshelf = () => (
    <div style={{ position: 'absolute', left: x * TILE_SIZE, top: y * TILE_SIZE }}>
      <div style={{ width: 50, height: 120, background: '#8B4513', border: '2px solid #654321' }}>
        {[0, 1, 2, 3].map(i => (
          <div key={i} style={{ height: 28, borderBottom: '1px solid #654321', padding: '4px 2px', display: 'flex', gap: 2 }}>
            {Array(4).fill(0).map((_, j) => (
              <div key={j} style={{ width: 8, height: 20, background: ['#228B22', '#1E90FF', '#8B0000', '#DAA520'][j], borderRadius: 1 }} />
            ))}
          </div>
        ))}
      </div>
    </div>
  )
  
  const renderWeaponRack = () => (
    <div style={{ position: 'absolute', left: x * TILE_SIZE, top: y * TILE_SIZE }}>
      <div style={{ width: 60, height: 120, background: '#8B4513', border: '2px solid #654321' }}>
        <div style={{ position: 'absolute', width: 56, height: 4, background: '#C0C0C0', left: 2, top: 30 }} />
        <div style={{ position: 'absolute', width: 56, height: 4, background: '#C0C0C0', left: 2, top: 70 }} />
        {[15, 28, 41].map((left, i) => (
          <div key={i}>
            <div style={{ position: 'absolute', width: 4, height: 50, background: '#C0C0C0', left, top: 30, borderRadius: '2px 2px 0 0' }} />
            <div style={{ position: 'absolute', width: 8, height: 15, background: '#8B4513', left: left - 2, top: 25 }} />
          </div>
        ))}
      </div>
    </div>
  )
  
  const renderBed = () => (
    <div style={{ position: 'absolute', left: x * TILE_SIZE, top: y * TILE_SIZE }}>
      <div style={{ width: 80, height: 120, background: '#8B4513', border: '2px solid #654321', borderRadius: 4 }}>
        <div style={{ position: 'absolute', width: 72, height: 100, background: '#F0E68C', left: 4, top: 15, borderRadius: 4 }} />
        <div style={{ position: 'absolute', width: 50, height: 20, background: '#FFF', left: 15, top: 20, borderRadius: 10 }} />
        <div style={{ position: 'absolute', width: 60, height: 3, background: '#DAA520', left: 10, top: 60, opacity: 0.5 }} />
      </div>
    </div>
  )
  
  const renderCandle = () => (
    <div style={{ position: 'absolute', left: x * TILE_SIZE, top: y * TILE_SIZE }}>
      <div style={{ width: 16, height: 40, background: '#8B7355', borderRadius: '2px', position: 'relative' }}>
        <div style={{ 
          position: 'absolute', 
          width: 12, 
          height: 12, 
          background: '#FFD700', 
          left: 2, 
          top: -8, 
          borderRadius: '50%', 
          boxShadow: '0 0 10px #FFD700',
          animation: 'flicker 0.5s infinite alternate'
        }} />
      </div>
    </div>
  )
  
  const renderPillar = () => (
    <div style={{ position: 'absolute', left: x * TILE_SIZE, top: y * TILE_SIZE }}>
      <div style={{ width: 32, height: 200, background: 'linear-gradient(90deg, #8B7355, #D4A574, #8B7355)', borderRadius: '4px' }}>
        <div style={{ position: 'absolute', width: 36, height: 10, background: '#D4A574', left: -2, top: 0, borderRadius: 2 }} />
        <div style={{ position: 'absolute', width: 36, height: 10, background: '#D4A574', left: -2, bottom: 0, borderRadius: 2 }} />
      </div>
    </div>
  )
  
  const renderTrainingDummy = () => (
    <div style={{ position: 'absolute', left: x * TILE_SIZE, top: y * TILE_SIZE }}>
      <div style={{ width: 30, height: 60, background: '#8B4513', borderRadius: '15px 15px 0 0', position: 'relative' }}>
        <div style={{ position: 'absolute', width: 24, height: 24, background: '#DEB887', left: 3, top: 5, borderRadius: '50%' }} />
        <div style={{ position: 'absolute', width: 40, height: 8, background: '#8B7355', left: -5, top: 30 }} />
      </div>
    </div>
  )
  
  const items = {
    throne: renderThrone,
    desk: renderDesk,
    bookshelf: renderBookshelf,
    weaponRack: renderWeaponRack,
    bed: renderBed,
    candle: renderCandle,
    pillar: renderPillar,
    dummy: renderTrainingDummy,
  }
  
  const Component = items[type]
  return Component ? <Component /> : null
}

export default function CourtSceneV2() {
  // 初始化角色位置
  const initChars = useRef(
    EMPLOYEES.map((emp) => {
      const zone = getTargetZone(emp.status)
      const pos = getRandomPosInZone(zone)
      return {
        ...emp,
        ...pos,
        direction: ['front', 'back', 'left', 'right'][Math.floor(Math.random() * 4)],
        isMoving: false,
        targetX: null,
        targetY: null,
        isInteracting: false,
        interactingWith: null,
      }
    })
  ).current
  
  const [characters, setCharacters] = useState(initChars)
  const [selected, setSelected] = useState(null)
  const [detailOfficial, setDetailOfficial] = useState(null) // 详情面板显示的官员
  
  // 自动移动和互动逻辑
  useEffect(() => {
    const interval = setInterval(() => {
      setCharacters(prev => {
        let updated = [...prev]
        
        // 每个角色的AI行为
        updated = updated.map((char) => {
          // 如果正在移动，继续移动
          if (char.isMoving && char.targetX !== null) {
            const dx = char.targetX - char.x
            const dy = char.targetY - char.y
            const dist = Math.sqrt(dx * dx + dy * dy)
            
            if (dist < 0.2) {
              return { ...char, isMoving: false, targetX: null, targetY: null }
            }
            
            const speed = 0.06
            let newX = char.x + (dx / dist) * speed
            let newY = char.y + (dy / dist) * speed
            
            // 保持在区域内
            const zone = getZoneAt(newX, newY)
            if (!zone) {
              const targetZone = getTargetZone(char.status)
              const safePos = getRandomPosInZone(targetZone)
              return { ...char, targetX: safePos.x, targetY: safePos.y }
            }
            
            let newDirection = char.direction
            if (Math.abs(dx) > Math.abs(dy)) {
              newDirection = dx > 0 ? 'right' : 'left'
            } else {
              newDirection = dy > 0 ? 'front' : 'back'
            }
            
            return { ...char, x: newX, y: newY, direction: newDirection }
          }
          
          // 随机决定新动作（5%概率）
          if (Math.random() < 0.05) {
            const targetZone = getTargetZone(char.status)
            const pos = getRandomPosInZone(targetZone)
            return { ...char, targetX: pos.x, targetY: pos.y, isMoving: true }
          }
          
          return char
        })
        
        // 检测互动
        updated = updated.map((char, i) => {
          let isInteracting = false
          let interactingWith = null
          
          for (let j = 0; j < updated.length; j++) {
            if (i !== j && areCharactersNear(char, updated[j], 2.5)) {
              isInteracting = true
              interactingWith = updated[j].id
              break
            }
          }
          
          return { ...char, isInteracting, interactingWith }
        })
        
        return updated
      })
    }, 100)
    
    return () => clearInterval(interval)
  }, [])
  
  // 键盘控制选中角色
  useEffect(() => {
    const handleKey = (e) => {
      if (!selected) return
      const speed = 0.3
      const moves = {
        ArrowUp: { dy: -speed, dir: 'back' },
        ArrowDown: { dy: speed, dir: 'front' },
        ArrowLeft: { dx: -speed, dir: 'left' },
        ArrowRight: { dx: speed, dir: 'right' },
        w: { dy: -speed, dir: 'back' },
        s: { dy: speed, dir: 'front' },
        a: { dx: -speed, dir: 'left' },
        d: { dx: speed, dir: 'right' },
      }
      const move = moves[e.key]
      if (!move) return
      
      setCharacters(prev => prev.map(char => {
        if (char.id !== selected.id) return char
        const newX = Math.max(0, Math.min(GRID_W - 1, char.x + (move.dx || 0)))
        const newY = Math.max(0, Math.min(GRID_H - 1, char.y + (move.dy || 0)))
        return { ...char, x: newX, y: newY, direction: move.dir, isMoving: true }
      }))
      
      setTimeout(() => {
        setCharacters(prev => prev.map(char => 
          char.id === selected.id ? { ...char, isMoving: false } : char
        ))
      }, 300)
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [selected])

  // 装饰物配置
  const decorations = [
    { type: 'throne', x: 6, y: 2 },
    { type: 'desk', x: 4, y: 6 },
    { type: 'candle', x: 2, y: 2 },
    { type: 'candle', x: 13, y: 2 },
    { type: 'pillar', x: 1, y: 1 },
    { type: 'pillar', x: 14, y: 1 },
    { type: 'bookshelf', x: 18, y: 1 },
    { type: 'bookshelf', x: 30, y: 1 },
    { type: 'candle', x: 25, y: 1 },
    { type: 'weaponRack', x: 2, y: 12 },
    { type: 'weaponRack', x: 12, y: 12 },
    { type: 'dummy', x: 7, y: 15 },
    { type: 'bed', x: 20, y: 13 },
    { type: 'bed', x: 28, y: 13 },
  ]

  return (
    <div style={{ display: 'flex', height: '100vh', background: '#0d0806' }}>
      {/* 主场景区域 */}
      <div style={{ flex: 1, position: 'relative', overflow: 'hidden' }}>
        <DayNightCycle>
          <div style={{ 
            position: 'absolute',
            width: GRID_W * TILE_SIZE,
            height: GRID_H * TILE_SIZE,
          }}>
            {/* 绘制地砖和区域 */}
            {Object.entries(ZONES).map(([key, zone]) => (
              <div key={key}>
                {/* 区域背景 */}
                <div style={{
                  position: 'absolute',
                  left: zone.x * TILE_SIZE - 5,
                  top: zone.y * TILE_SIZE - 5,
                  width: zone.w * TILE_SIZE + 10,
                  height: zone.h * TILE_SIZE + 10,
                  background: '#2a1810',
                  border: '3px solid #8b7355',
                  borderRadius: 8,
                }} />
                {/* 区域标题 */}
                <div style={{
                  position: 'absolute',
                  left: zone.x * TILE_SIZE + 10,
                  top: zone.y * TILE_SIZE + 5,
                  color: '#d4a574',
                  fontSize: 16,
                  fontWeight: 'bold',
                  textShadow: '2px 2px 4px rgba(0,0,0,0.8)',
                  zIndex: 5,
                }}>{zone.name}</div>
                {/* 地砖 */}
                {Array.from({ length: zone.h }, (_, y) =>
                  Array.from({ length: zone.w }, (_, x) => (
                    <FloorTile
                      key={`${key}-${x}-${y}`}
                      x={zone.x + x}
                      y={zone.y + y}
                      color={zone.color}
                      isBorder={x === 0 || x === zone.w - 1 || y === 0 || y === zone.h - 1}
                    />
                  ))
                )}
              </div>
            ))}
            
            {/* 装饰物 */}
            {decorations.map((item, i) => (
              <Decoration key={i} {...item} />
            ))}
            
            {/* 人物 */}
            {characters.map(char => {
              const role = ROLE_MAP[char.id]
              const isSelected = selected?.id === char.id
              
              return (
                <div
                  key={char.id}
                  style={{
                    position: 'absolute',
                    left: char.x * TILE_SIZE,
                    top: char.y * TILE_SIZE,
                    width: TILE_SIZE,
                    height: TILE_SIZE,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: isSelected ? 20 : 10,
                    filter: isSelected ? 'drop-shadow(0 0 10px #FFD700)' : 'none',
                  }}
                >
                  <PixelSprite
                    role={role}
                    direction={char.direction}
                    isMoving={char.isMoving}
                    isWorking={char.status === 'working'}
                    status={char.status}
                    onClick={() => {
                      setSelected(char)
                      setDetailOfficial(char)
                    }}
                    style={{
                      transform: isSelected ? 'scale(1.1)' : 'scale(1)',
                      transition: 'transform 0.2s ease',
                    }}
                  />
                  
                  {/* 名字标签 */}
                  <div style={{
                    fontSize: 10,
                    color: '#FFD700',
                    marginTop: 20,
                    background: 'rgba(0,0,0,0.8)',
                    padding: '2px 6px',
                    borderRadius: 4,
                    whiteSpace: 'nowrap',
                    fontWeight: isSelected ? 'bold' : 'normal',
                    border: isSelected ? '1px solid #FFD700' : 'none',
                  }}>{char.name}</div>
                  
                  {/* 互动指示 */}
                  {char.isInteracting && (
                    <div style={{
                      position: 'absolute',
                      top: -15,
                      background: '#FFD700',
                      color: '#000',
                      padding: '2px 6px',
                      borderRadius: 10,
                      fontSize: 10,
                      animation: 'float 1s infinite',
                    }}>💬</div>
                  )}
                </div>
              )
            })}
          </div>
        </DayNightCycle>
        
        {/* 操作提示 */}
        <div style={{
          position: 'absolute',
          bottom: 10,
          left: 10,
          color: '#d4a574',
          fontSize: 12,
          background: 'rgba(0,0,0,0.8)',
          padding: '10px 14px',
          borderRadius: 4,
          border: '1px solid #8b7355',
          zIndex: 102,
        }}>
          {selected ? `控制: ${selected.name} (WASD/方向键移动)` : '点击官员选择控制'}
        </div>
      </div>
      
      {/* 侧边栏 */}
      <div style={{
        width: 280,
        background: '#1a0f0a',
        borderLeft: '2px solid #8b7355',
        padding: 16,
        overflowY: 'auto',
      }}>
        <h3 style={{ 
          color: '#FFD700', 
          borderBottom: '2px solid #8b7355', 
          paddingBottom: 8, 
          margin: '0 0 12px',
          fontSize: 18,
        }}>
          朝廷百官
        </h3>
        
        {characters.map(char => {
          const role = ROLE_MAP[char.id]
          const status = STATUS_CONFIG[char.status]
          const zone = getZoneAt(char.x, char.y)
          const isSelected = selected?.id === char.id
          
          return (
            <div
              key={char.id}
              onClick={() => {
                setSelected(char)
                setDetailOfficial(char)
              }}
              style={{
                padding: 10,
                marginTop: 8,
                background: isSelected ? '#2a1810' : 'rgba(42,24,16,0.5)',
                borderRadius: 6,
                cursor: 'pointer',
                border: isSelected ? '2px solid #FFD700' : '1px solid #8b7355',
                transition: 'all 0.2s ease',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {/* 小头像 */}
                <PixelSprite
                  role={role}
                  direction="front"
                  status={char.status}
                  style={{ transform: 'scale(0.5)', transformOrigin: 'left top' }}
                />
                <div style={{ flex: 1, minWidth: 0, marginLeft: 20 }}>
                  <div style={{ color: '#FFD700', fontSize: 14, fontWeight: 'bold' }}>
                    {char.name}
                  </div>
                  <div style={{ color: '#8b7355', fontSize: 10 }}>{char.title}</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 2 }}>
                    <span style={{ color: status.color, fontSize: 10 }}>● {status.label}</span>
                    {char.isInteracting && (
                      <span style={{ color: '#FFD700', fontSize: 10 }}>💬 交谈中</span>
                    )}
                  </div>
                  <div style={{ color: '#666', fontSize: 9, marginTop: 2 }}>
                    📍 {zone?.name || '走廊'}
                  </div>
                </div>
              </div>
            </div>
          )
        })}
        
        {/* 选中角色详情 */}
        {selected && (
          <div style={{ 
            marginTop: 16, 
            padding: 12, 
            background: '#2a1810', 
            borderRadius: 6, 
            border: '1px solid #FFD700' 
          }}>
            <h4 style={{ color: '#FFD700', margin: '0 0 10px', fontSize: 14 }}>
              {selected.name} - {selected.title}
            </h4>
            <div style={{ color: '#8b7355', fontSize: 11, marginBottom: 4 }}>
              职责: {selected.role}
            </div>
            <div style={{ color: '#a0a0a0', fontSize: 10, marginTop: 8 }}>当前任务:</div>
            <div style={{ color: '#d4a574', fontSize: 12, lineHeight: 1.4 }}>
              {selected.task}
            </div>
            
            {selected.isInteracting && (
              <div style={{ 
                color: '#FFD700', 
                fontSize: 11, 
                marginTop: 8, 
                padding: '4px 8px', 
                background: 'rgba(255,215,0,0.1)', 
                borderRadius: 4 
              }}>
                💬 正在与 {characters.find(c => c.id === selected.interactingWith)?.name || '其他官员'} 交谈
              </div>
            )}
            
            {/* 历史记录 */}
            <div style={{ color: '#a0a0a0', fontSize: 10, marginTop: 12 }}>近期记录:</div>
            <div style={{ marginTop: 4 }}>
              {selected.history?.slice(-3).map((item, i) => (
                <div key={i} style={{ 
                  color: '#8b7355', 
                  fontSize: 10, 
                  padding: '2px 0',
                  borderBottom: i < 2 ? '1px dotted #333' : 'none'
                }}>
                  • {item}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
      
      {/* 详情面板 */}
      {detailOfficial && (
        <OfficialDetailPanel
          official={detailOfficial}
          onClose={() => setDetailOfficial(null)}
          allOfficials={characters}
        />
      )}

      {/* CSS动画 */}
      <style>{`
        @keyframes flicker {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.8; transform: scale(0.95); }
        }
        @keyframes float {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-3px); }
        }
      `}</style>
    </div>
  )
}
