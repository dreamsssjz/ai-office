import { useState, useEffect, useCallback, useRef } from 'react'
import { EMPLOYEES, STATUS_CONFIG } from '../data'

const TILE_SIZE = 40
const GRID_W = 32
const GRID_H = 20

// 地图区域定义（带边界限制）
const ZONES = {
  court: { 
    x: 1, y: 1, w: 14, h: 8, 
    name: '朝堂', 
    color: '#722F37',
    walkable: { x: [2, 13], y: [6, 8] } // 可行走区域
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

// 像素人物配色
const OUTFITS = {
  xiaoshuai: { head: '#f5d0a9', hat: '#e8e8e8', hatBand: '#2d5a3d', body: '#f0f0e0', sleeve: '#e0e0d0', belt: '#8b4513', weapon: '#deb887', name: '丞相' },
  analyst: { head: '#f5d0a9', hat: '#1e3a5f', hatBand: '#c9a227', body: '#1e40af', sleeve: '#1e3a8a', belt: '#ffd700', weapon: '#f5f5dc', name: '翰林' },
  architect: { head: '#f5d0a9', hat: '#374151', hatBand: '#6b7280', body: '#4b5563', sleeve: '#374151', belt: '#9ca3af', weapon: '#d4d4d8', name: '工部' },
  designer: { head: '#f5d0a9', hat: '#be185d', hatBand: '#fbbf24', body: '#9d174d', sleeve: '#be185d', belt: '#fbbf24', weapon: '#fef3c7', name: '礼部' },
  frontend: { head: '#f5d0a9', hat: '#065f46', hatBand: '#34d399', body: '#047857', sleeve: '#065f46', belt: '#fbbf24', weapon: '#c0c0c0', name: '兵侍' },
  backend: { head: '#f5d0a9', hat: '#1c1917', hatBand: '#dc2626', body: '#292524', sleeve: '#1c1917', belt: '#dc2626', weapon: '#71717a', name: '兵尚' },
  tester: { head: '#f5d0a9', hat: '#1e1b4b', hatBand: '#a78bfa', body: '#312e81', sleeve: '#1e1b4b', belt: '#a78bfa', weapon: '#fef3c7', name: '御史' },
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

// 精细的像素人物组件
function CharacterSprite({ outfit, direction, frame, isMoving, isInteracting }) {
  const scale = 2.5
  const walkCycle = frame % 4
  
  // 腿部摆动
  const legLeft = isMoving ? (walkCycle === 0 || walkCycle === 1 ? 0 : 2) : 0
  const legRight = isMoving ? (walkCycle === 2 || walkCycle === 3 ? 0 : 2) : 0
  
  // 手臂摆动
  const armSwing = isMoving ? (walkCycle < 2 ? -1 : 1) : 0
  
  // 交互动画
  const interactBounce = isInteracting ? (frame % 2 === 0 ? -2 : 0) : 0
  
  const getPixels = () => {
    const pixels = []
    const add = (x, y, color, w = 1, h = 1) => {
      pixels.push({ x, y, color, w, h })
    }
    
    const c = outfit
    
    // 统一尺寸：16x20 像素人物
    if (direction === 'front') {
      // 腿
      add(5, 16 + legLeft, c.body, 2, 4)
      add(9, 16 + legRight, c.body, 2, 4)
      // 身体
      add(4, 8, c.body, 8, 8)
      add(4, 13, c.belt, 8, 2)
      // 手臂
      add(2, 9 + armSwing, c.sleeve, 2, 5)
      add(12, 9 - armSwing, c.sleeve, 2, 5)
      // 头
      add(5, 2 + interactBounce, c.head, 6, 6)
      // 帽子
      add(4, 0 + interactBounce, c.hat, 8, 3)
      add(4, 3 + interactBounce, c.hatBand, 8, 1)
      // 武器
      add(13, 8, c.weapon, 2, 6)
    } else if (direction === 'back') {
      add(5, 16 + legLeft, c.body, 2, 4)
      add(9, 16 + legRight, c.body, 2, 4)
      add(4, 8, c.body, 8, 8)
      add(4, 13, c.belt, 8, 2)
      add(2, 9, c.sleeve, 2, 5)
      add(12, 9, c.sleeve, 2, 5)
      add(5, 2, c.head, 6, 6)
      add(4, 0, c.hat, 8, 3)
    } else if (direction === 'left') {
      add(4 + legLeft/2, 16, c.body, 2, 4)
      add(7 - legRight/2, 16, c.body, 2, 4)
      add(4, 8, c.body, 5, 8)
      add(2, 9 + armSwing, c.sleeve, 2, 5)
      add(4, 2, c.head, 5, 6)
      add(4, 0, c.hat, 5, 3)
      add(1, 9, c.weapon, 1, 6)
    } else {
      add(7 - legLeft/2, 16, c.body, 2, 4)
      add(4 + legRight/2, 16, c.body, 2, 4)
      add(5, 8, c.body, 5, 8)
      add(10, 9 + armSwing, c.sleeve, 2, 5)
      add(5, 2, c.head, 5, 6)
      add(5, 0, c.hat, 5, 3)
      add(10, 9, c.weapon, 1, 6)
    }
    
    return pixels
  }
  
  const pixels = getPixels()
  
  return (
    <div style={{ 
      position: 'relative', 
      width: 16 * scale, 
      height: 20 * scale,
      transform: `translateY(${isInteracting ? -4 : 0}px)`,
      transition: 'transform 0.1s',
    }}>
      {pixels.map((p, i) => (
        <div key={i} style={{
          position: 'absolute',
          left: p.x * scale,
          top: p.y * scale,
          width: p.w * scale,
          height: p.h * scale,
          backgroundColor: p.color,
          boxShadow: p.color === c.weapon ? '0 0 2px rgba(255,215,0,0.5)' : 'none',
        }} />
      ))}
    </div>
  )
}

// 精细的场景装饰
function Decoration({ type, x, y }) {
  const scale = TILE_SIZE / 10
  
  const renderThrone = () => (
    <div style={{ position: 'absolute', left: x * TILE_SIZE, top: y * TILE_SIZE }}>
      {/* 台阶 */}
      <div style={{ position: 'absolute', width: 120, height: 20, background: '#8B7355', left: 0, top: 100 }} />
      {/* 椅背 */}
      <div style={{ position: 'absolute', width: 80, height: 100, background: '#8B0000', left: 20, top: 0, borderRadius: '40px 40px 0 0' }} />
      <div style={{ position: 'absolute', width: 60, height: 80, background: '#FFD700', left: 30, top: 10, borderRadius: '30px 30px 0 0', opacity: 0.3 }} />
      {/* 龙纹 */}
      <div style={{ position: 'absolute', width: 20, height: 30, background: '#FFD700', left: 50, top: 30, borderRadius: '50%' }} />
      {/* 扶手 */}
      <div style={{ position: 'absolute', width: 20, height: 60, background: '#FFD700', left: 10, top: 40, borderRadius: '10px' }} />
      <div style={{ position: 'absolute', width: 20, height: 60, background: '#FFD700', left: 90, top: 40, borderRadius: '10px' }} />
      {/* 椅座 */}
      <div style={{ position: 'absolute', width: 100, height: 30, background: '#8B0000', left: 10, top: 70, border: '3px solid #FFD700' }} />
    </div>
  )
  
  const renderDesk = () => (
    <div style={{ position: 'absolute', left: x * TILE_SIZE, top: y * TILE_SIZE }}>
      <div style={{ width: 140, height: 50, background: '#654321', borderRadius: 4, border: '2px solid #8B4513' }}>
        {/* 桌面物品 */}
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
        {/* 横杆 */}
        <div style={{ position: 'absolute', width: 56, height: 4, background: '#C0C0C0', left: 2, top: 30 }} />
        <div style={{ position: 'absolute', width: 56, height: 4, background: '#C0C0C0', left: 2, top: 70 }} />
        {/* 武器 */}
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
        {/* 床垫 */}
        <div style={{ position: 'absolute', width: 72, height: 100, background: '#F0E68C', left: 4, top: 15, borderRadius: 4 }} />
        {/* 枕头 */}
        <div style={{ position: 'absolute', width: 50, height: 20, background: '#FFF', left: 15, top: 20, borderRadius: 10 }} />
        {/* 被子褶皱 */}
        <div style={{ position: 'absolute', width: 60, height: 3, background: '#DAA520', left: 10, top: 60, opacity: 0.5 }} />
      </div>
    </div>
  )
  
  const renderCandle = () => (
    <div style={{ position: 'absolute', left: x * TILE_SIZE, top: y * TILE_SIZE }}>
      <div style={{ width: 16, height: 40, background: '#8B7355', borderRadius: '2px', position: 'relative' }}>
        <div style={{ position: 'absolute', width: 12, height: 12, background: '#FFD700', left: 2, top: -8, borderRadius: '50%', boxShadow: '0 0 10px #FFD700' }} />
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

// 检查两个角色是否靠近（用于互动）
function areCharactersNear(char1, char2, distance = 3) {
  const dx = char1.x - char2.x
  const dy = char1.y - char2.y
  return Math.sqrt(dx * dx + dy * dy) < distance
}

export default function CourtScene() {
  // 初始化角色位置（在各自区域）
  const initChars = useRef(
    EMPLOYEES.map((emp, i) => {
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
  const [frame, setFrame] = useState(0)
  const frameRef = useRef(0)
  
  // 动画帧
  useEffect(() => {
    const i = setInterval(() => {
      frameRef.current = (frameRef.current + 1) % 1000
      setFrame(frameRef.current)
    }, 200)
    return () => clearInterval(i)
  }, [])
  
  // 自动移动和互动逻辑
  useEffect(() => {
    const interval = setInterval(() => {
      setCharacters(prev => {
        let updated = [...prev]
        
        // 每个角色的AI行为
        updated = updated.map((char, idx) => {
          // 如果正在移动，继续移动
          if (char.isMoving && char.targetX !== null) {
            const dx = char.targetX - char.x
            const dy = char.targetY - char.y
            const dist = Math.sqrt(dx * dx + dy * dy)
            
            if (dist < 0.2) {
              return { ...char, isMoving: false, targetX: null, targetY: null }
            }
            
            const speed = 0.08
            let newX = char.x + (dx / dist) * speed
            let newY = char.y + (dy / dist) * speed
            
            // 保持在区域内
            const zone = getZoneAt(newX, newY)
            if (!zone) {
              // 越界了，找最近的安全位置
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
          
          // 随机决定新动作（10%概率）
          if (Math.random() < 0.1) {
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
    // 朝堂
    { type: 'throne', x: 6, y: 2 },
    { type: 'desk', x: 4, y: 6 },
    { type: 'candle', x: 2, y: 2 },
    { type: 'candle', x: 13, y: 2 },
    { type: 'pillar', x: 1, y: 1 },
    { type: 'pillar', x: 14, y: 1 },
    // 御书房
    { type: 'studyDesk', x: 22, y: 4 },
    { type: 'bookshelf', x: 18, y: 1 },
    { type: 'bookshelf', x: 30, y: 1 },
    { type: 'candle', x: 25, y: 1 },
    // 演武场
    { type: 'weaponRack', x: 2, y: 12 },
    { type: 'weaponRack', x: 12, y: 12 },
    { type: 'dummy', x: 7, y: 15 },
    // 厢房
    { type: 'bed', x: 20, y: 13 },
    { type: 'bed', x: 28, y: 13 },
  ]

  return (
    <div style={{ display: 'flex', height: '100vh', background: '#0d0806' }}>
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
      
      {/* 游戏场景 */}
      <div style={{ flex: 1, position: 'relative', overflow: 'hidden' }}>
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
            const outfit = OUTFITS[char.id]
            return (
              <div
                key={char.id}
                onClick={(e) => { e.stopPropagation(); setSelected(char) }}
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
                  cursor: 'pointer',
                  zIndex: selected?.id === char.id ? 20 : 10,
                  filter: selected?.id === char.id ? 'drop-shadow(0 0 10px #FFD700)' : 'none',
                }}
              >
                {/* 互动指示器 */}
                {char.isInteracting && (
                  <div style={{
                    position: 'absolute',
                    top: -25,
                    background: '#FFD700',
                    color: '#000',
                    padding: '2px 6px',
                    borderRadius: 4,
                    fontSize: 10,
                    fontWeight: 'bold',
                    animation: 'float 1s infinite',
                  }}>💬</div>
                )}
                <CharacterSprite 
                  outfit={outfit}
                  direction={char.direction}
                  frame={frame}
                  isMoving={char.isMoving}
                  isInteracting={char.isInteracting}
                />
                <div style={{
                  fontSize: 11,
                  color: '#FFD700',
                  marginTop: 4,
                  background: 'rgba(0,0,0,0.7)',
                  padding: '2px 6px',
                  borderRadius: 4,
                  whiteSpace: 'nowrap',
                  fontWeight: selected?.id === char.id ? 'bold' : 'normal',
                  border: selected?.id === char.id ? '1px solid #FFD700' : 'none',
                }}>{outfit.name}</div>
              </div>
            )
          })}
        </div>
        
        {/* 提示 */}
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
        }}>
          {selected ? `控制: ${OUTFITS[selected.id].name} (WASD/方向键移动)` : '点击官员选择控制'}
        </div>
      </div>
      
      {/* 侧边栏 */}
      <div style={{
        width: 260,
        background: '#1a0f0a',
        borderLeft: '2px solid #8b7355',
        padding: 16,
        overflowY: 'auto',
      }}>
        <h3 style={{ color: '#FFD700', borderBottom: '2px solid #8b7355', paddingBottom: 8, margin: '0 0 12px' }}>
          朝廷百官
        </h3>
        
        {characters.map(char => {
          const outfit = OUTFITS[char.id]
          const status = STATUS_CONFIG[char.status]
          const zone = getZoneAt(char.x, char.y)
          return (
            <div
              key={char.id}
              onClick={() => setSelected(char)}
              style={{
                padding: 10,
                marginTop: 8,
                background: selected?.id === char.id ? '#2a1810' : 'rgba(42,24,16,0.5)',
                borderRadius: 6,
                cursor: 'pointer',
                border: selected?.id === char.id ? '2px solid #FFD700' : '1px solid #8b7355',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div style={{ transform: 'scale(0.4)', transformOrigin: 'left', marginLeft: -10 }}>
                  <CharacterSprite outfit={outfit} direction="front" frame={0} isMoving={false} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ color: '#FFD700', fontSize: 14, fontWeight: 'bold' }}>{outfit.name}</div>
                  <div style={{ color: '#8b7355', fontSize: 10 }}>{char.title}</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 2 }}>
                    <span style={{ color: status.color, fontSize: 10 }}>● {status.label}</span>
                    {char.isInteracting && <span style={{ color: '#FFD700', fontSize: 10 }}>💬 交谈中</span>}
                  </div>
                  <div style={{ color: '#666', fontSize: 9, marginTop: 2 }}>📍 {zone?.name || '走廊'}</div>
                </div>
              </div>
            </div>
          )
        })}
        
        {selected && (
          <div style={{ marginTop: 16, padding: 12, background: '#2a1810', borderRadius: 6, border: '1px solid #FFD700' }}>
            <h4 style={{ color: '#FFD700', margin: '0 0 10px', fontSize: 14 }}>
              {OUTFITS[selected.id].name} - {selected.title}
            </h4>
            <div style={{ color: '#8b7355', fontSize: 11, marginBottom: 4 }}>职责: {selected.role}</div>
            <div style={{ color: '#a0a0a0', fontSize: 10, marginTop: 8 }}>当前任务:</div>
            <div style={{ color: '#d4a574', fontSize: 12, lineHeight: 1.4 }}>{selected.task}</div>
            {selected.isInteracting && (
              <div style={{ color: '#FFD700', fontSize: 11, marginTop: 8, padding: '4px 8px', background: 'rgba(255,215,0,0.1)', borderRadius: 4 }}>
                💬 正在与 {OUTFITS[selected.interactingWith]?.name || '其他官员'} 交谈
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
