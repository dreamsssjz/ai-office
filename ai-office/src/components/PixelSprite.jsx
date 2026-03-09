import { useState, useEffect, useRef } from 'react'

const SPRITE_SCALE = 2 // 16px基础 * 2 = 32px显示
const FRAME_SIZE = 16 // 基础帧大小
const ANIMATION_FPS = 12 // 12fps复古帧率

// 角色配色方案 (32色限制调色板)
const PALETTE = {
  // 肤色
  skin: '#f5d0a9',
  skinDark: '#e5c099',
  // 头发
  hair: '#2a1f1a',
  // 衣服基础色
  white: '#f0f0e0',
  offWhite: '#e8e8d0',
  // 官职颜色
  prime: { hat: '#f0f0e0', band: '#2d5a3d', body: '#f5f5dc', sleeve: '#e8e8d0', belt: '#1a1a1a', accent: '#4ade80' },
  analyst: { hat: '#1e3a5f', band: '#c9a227', body: '#1e40af', sleeve: '#1e3a8a', belt: '#ffd700', accent: '#60a5fa' },
  architect: { hat: '#374151', band: '#6b7280', body: '#4b5563', sleeve: '#374151', belt: '#9ca3af', accent: '#94a3b8' },
  designer: { hat: '#be185d', band: '#fbbf24', body: '#9d174d', sleeve: '#be185d', belt: '#fbbf24', accent: '#f472b6' },
  frontend: { hat: '#065f46', band: '#34d399', body: '#047857', sleeve: '#065f46', belt: '#fbbf24', accent: '#34d399' },
  backend: { hat: '#1c1917', band: '#dc2626', body: '#292524', sleeve: '#1c1917', belt: '#dc2626', accent: '#fb923c' },
  tester: { hat: '#1e1b4b', band: '#a78bfa', body: '#312e81', sleeve: '#1e1b4b', belt: '#a78bfa', accent: '#a78bfa' },
  // 装饰色
  gold: '#ffd700',
  silver: '#c0c0c0',
  bronze: '#cd7f32',
  wood: '#8b4513',
  woodLight: '#d4a574',
  black: '#1a1a1a',
  paper: '#f5f5dc',
}

// 状态配置
export const STATUS_BUBBLES = {
  working: { icon: '💻', color: '#4ade80', label: '工作中' },
  meeting: { icon: '💬', color: '#facc15', label: '议事中' },
  idle: { icon: '☕', color: '#60a5fa', label: '休息中' },
  offline: { icon: '💤', color: '#6b7280', label: '离线' },
  urgent: { icon: '⚡', color: '#f87171', label: '紧急', blink: true },
  thinking: { icon: '🤔', color: '#a78bfa', label: '思考中' },
  done: { icon: '✓', color: '#4ade80', label: '已完成', pop: true },
}

// 像素块组件
function Pixel({ color, x, y, w = 1, h = 1 }) {
  return (
    <div style={{
      position: 'absolute',
      left: x * SPRITE_SCALE,
      top: y * SPRITE_SCALE,
      width: w * SPRITE_SCALE,
      height: h * SPRITE_SCALE,
      backgroundColor: color,
    }} />
  )
}

// 生成人物精灵像素数据 (16x20 基础尺寸)
function generateCharacterPixels(role, direction, walkFrame) {
  const colors = PALETTE[role] || PALETTE.prime
  const pixels = []
  const add = (x, y, color, w = 1, h = 1) => pixels.push({ x, y, color, w, h })
  
  // 行走动画偏移 (4帧循环)
  const legOffset = walkFrame === 0 ? [0, 0] : 
                    walkFrame === 1 ? [-1, 1] : 
                    walkFrame === 2 ? [0, 0] : [1, -1]
  const armSwing = walkFrame === 0 ? 0 : walkFrame === 1 ? -1 : walkFrame === 2 ? 0 : 1
  
  // 根据方向渲染
  if (direction === 'front' || direction === 'back') {
    // 腿部 (带行走动画)
    const leftLegY = 16 + (walkFrame % 2 === 0 ? 0 : legOffset[0])
    const rightLegY = 16 + (walkFrame % 2 === 0 ? 0 : legOffset[1])
    add(5, leftLegY, colors.body, 2, 4)
    add(9, rightLegY, colors.body, 2, 4)
    
    // 鞋子
    add(4, 24, PALETTE.black, 3, 2)
    add(9, 24, PALETTE.black, 3, 2)
    
    // 身体
    add(4, 8, colors.body, 8, 8)
    
    // 腰带
    add(4, 14, colors.belt, 8, 2)
    add(7, 14, PALETTE.gold, 2, 2) // 腰带扣
    
    // 手臂 (带摆动)
    const armY = 9 + armSwing
    add(2, armY, colors.sleeve, 2, 5)
    add(12, armY, colors.sleeve, 2, 5)
    add(2, armY + 5, PALETTE.skin, 2, 2) // 手
    add(12, armY + 5, PALETTE.skin, 2, 2)
    
    // 头部
    if (direction === 'front') {
      // 脸
      add(5, 2, PALETTE.skin, 6, 6)
      // 眼睛
      add(6, 5, PALETTE.black, 1, 1)
      add(9, 5, PALETTE.black, 1, 1)
      // 帽子
      add(4, 0, colors.hat, 8, 3)
      add(3, 2, colors.hat, 10, 3)
      add(3, 5, colors.band, 10, 1)
    } else {
      // 后脑勺
      add(5, 2, PALETTE.skin, 6, 6)
      // 帽子 (背面)
      add(4, 0, colors.hat, 8, 3)
      add(3, 2, colors.hat, 10, 3)
    }
    
    // 武器/道具
    if (role === 'prime') {
      // 羽扇
      add(13, 8, PALETTE.wood, 1, 6) // 柄
      add(12, 6, PALETTE.white, 3, 4) // 扇面
    } else if (role === 'backend') {
      // 长枪
      add(1, 4, PALETTE.wood, 1, 18)
      add(0, 2, PALETTE.silver, 3, 4)
    }
  } else {
    // 侧面 (left/right)
    const isLeft = direction === 'left'
    const flip = isLeft ? -1 : 1
    const baseX = isLeft ? 4 : 7
    
    // 腿部
    const legX1 = baseX + (walkFrame % 2 === 0 ? 0 : legOffset[0] * flip)
    const legX2 = baseX + (walkFrame % 2 === 0 ? 0 : legOffset[1] * flip)
    add(legX1, 16, colors.body, 2, 4)
    add(legX2, 16, colors.body, 2, 4)
    
    // 身体 (侧面)
    add(baseX, 8, colors.body, 5, 8)
    
    // 头部 (侧面)
    add(baseX + 1, 2, PALETTE.skin, 4, 6)
    add(baseX, 0, colors.hat, 5, 3)
    
    // 手臂
    const armX = isLeft ? 2 : 10
    add(armX, 9 + armSwing, colors.sleeve, 2, 5)
  }
  
  return pixels
}

// 像素精灵组件
export default function PixelSprite({ 
  role = 'prime', 
  direction = 'front', 
  isMoving = false,
  isWorking = false,
  status = 'idle',
  onClick,
  style = {}
}) {
  const [frame, setFrame] = useState(0)
  const [walkFrame, setWalkFrame] = useState(0)
  const frameRef = useRef(0)
  
  // 动画循环 (12fps)
  useEffect(() => {
    const interval = setInterval(() => {
      frameRef.current = (frameRef.current + 1) % 1000
      setFrame(frameRef.current)
      
      // 行走动画 (4帧循环，每4个tick换一帧)
      if (isMoving && frameRef.current % 4 === 0) {
        setWalkFrame(f => (f + 1) % 4)
      }
      
      // 工作动画
      if (isWorking && frameRef.current % 6 === 0) {
        setWalkFrame(f => (f + 1) % 4)
      }
    }, 1000 / ANIMATION_FPS)
    
    return () => clearInterval(interval)
  }, [isMoving, isWorking])
  
  const pixels = generateCharacterPixels(role, direction, walkFrame)
  const statusConfig = STATUS_BUBBLES[status] || STATUS_BUBBLES.idle
  
  return (
    <div 
      onClick={onClick}
      style={{
        position: 'relative',
        width: FRAME_SIZE * SPRITE_SCALE,
        height: (FRAME_SIZE + 4) * SPRITE_SCALE, // 额外空间给状态气泡
        cursor: onClick ? 'pointer' : 'default',
        ...style
      }}
    >
      {/* 状态气泡 */}
      <div style={{
        position: 'absolute',
        top: -8,
        left: '50%',
        transform: 'translateX(-50%)',
        display: 'flex',
        alignItems: 'center',
        gap: 2,
        background: 'rgba(0,0,0,0.8)',
        padding: '2px 6px',
        borderRadius: 10,
        border: `1px solid ${statusConfig.color}`,
        zIndex: 10,
        animation: statusConfig.blink ? 'blink 1s infinite' : statusConfig.pop ? 'pop 0.3s ease-out' : 'none',
      }}>
        <span style={{ fontSize: 10 }}>{statusConfig.icon}</span>
        <span style={{ fontSize: 9, color: statusConfig.color, whiteSpace: 'nowrap' }}>
          {statusConfig.label}
        </span>
      </div>
      
      {/* 精灵主体 */}
      <div style={{
        position: 'absolute',
        top: 8,
        left: 0,
        width: FRAME_SIZE * SPRITE_SCALE,
        height: 20 * SPRITE_SCALE,
      }}>
        {pixels.map((p, i) => (
          <Pixel key={i} {...p} />
        ))}
      </div>
      
      {/* CSS动画定义 */}
      <style>{`
        @keyframes blink {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.3; }
        }
        @keyframes pop {
          0% { transform: translateX(-50%) scale(0); }
          50% { transform: translateX(-50%) scale(1.2); }
          100% { transform: translateX(-50%) scale(1); }
        }
        @keyframes float {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-2px); }
        }
      `}</style>
    </div>
  )
}
