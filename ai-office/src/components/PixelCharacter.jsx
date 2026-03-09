import { useState, useEffect } from 'react'

const PIXEL_SIZE = 3

// 朝廷角色配色方案
const OUTFITS = {
  xiaoshuai: { 
    head: '#f5d0a9', 
    hat: '#f0f0e0', 
    hatBand: '#2d5a3d', 
    body: '#f5f5dc', 
    sleeve: '#e8e8d0', 
    belt: '#1a1a1a', 
    weapon: '#ffffff',
    shadow: '#4ade80'
  },
  analyst: { 
    head: '#f5d0a9', 
    hat: '#1e3a5f', 
    hatBand: '#c9a227', 
    body: '#1e40af', 
    sleeve: '#1e3a8a', 
    belt: '#ffd700', 
    weapon: '#d4a574',
    shadow: '#60a5fa'
  },
  architect: { 
    head: '#d4a574', 
    hat: '#374151', 
    hatBand: '#6b7280', 
    body: '#4b5563', 
    sleeve: '#374151', 
    belt: '#9ca3af', 
    weapon: '#f5e6c8',
    shadow: '#94a3b8'
  },
  designer: { 
    head: '#f5d0a9', 
    hat: '#be185d', 
    hatBand: '#fbbf24', 
    body: '#9d174d', 
    sleeve: '#be185d', 
    belt: '#fbbf24', 
    weapon: '#fef3c7',
    shadow: '#f472b6'
  },
  frontend: { 
    head: '#f5d0a9', 
    hat: '#065f46', 
    hatBand: '#34d399', 
    body: '#047857', 
    sleeve: '#065f46', 
    belt: '#fbbf24', 
    weapon: '#c0c0c0',
    shadow: '#34d399'
  },
  backend: { 
    head: '#f5d0a9', 
    hat: '#1c1917', 
    hatBand: '#dc2626', 
    body: '#292524', 
    sleeve: '#1c1917', 
    belt: '#dc2626', 
    weapon: '#71717a',
    shadow: '#fb923c'
  },
  tester: { 
    head: '#f5d0a9', 
    hat: '#1e1b4b', 
    hatBand: '#a78bfa', 
    body: '#312e81', 
    sleeve: '#1e1b4b', 
    belt: '#a78bfa', 
    weapon: '#fef3c7',
    shadow: '#a78bfa'
  },
}

// 像素块组件
function Pixel({ color, x, y, w = 1, h = 1, anim = null }) {
  const style = {
    position: 'absolute',
    left: x * PIXEL_SIZE,
    top: y * PIXEL_SIZE,
    width: w * PIXEL_SIZE,
    height: h * PIXEL_SIZE,
    backgroundColor: color,
    transition: anim ? 'transform 0.3s ease' : undefined,
  }
  return <div style={style} />
}

export default function PixelCharacter({ employee }) {
  const outfit = OUTFITS[employee.id] || OUTFITS.xiaoshuai
  const isOffline = employee.status === 'offline'
  const isWorking = employee.status === 'working'
  const isMeeting = employee.status === 'meeting'
  const isIdle = employee.status === 'idle'
  
  // 动画帧
  const [frame, setFrame] = useState(0)
  
  useEffect(() => {
    let interval
    if (isWorking) {
      interval = setInterval(() => setFrame(f => (f + 1) % 4), 400)
    } else if (isMeeting) {
      interval = setInterval(() => setFrame(f => (f + 1) % 3), 600)
    } else if (isIdle) {
      interval = setInterval(() => setFrame(f => (f + 1) % 4), 800)
    }
    return () => clearInterval(interval)
  }, [employee.status])

  // 计算动画偏移
  const armOffset = isWorking ? (frame % 2 === 0 ? 0 : 1) : 0
  const headOffset = isMeeting ? (frame === 1 ? 1 : 0) : 0
  const bodySway = isIdle ? (frame % 2 === 0 ? 0 : 1) : 0

  return (
    <div style={{ 
      position: 'relative', 
      width: 16 * PIXEL_SIZE, 
      height: 26 * PIXEL_SIZE,
      opacity: isOffline ? 0.4 : 1,
      filter: isOffline ? 'grayscale(100%)' : 'none',
      transform: `translateX(${bodySway}px)`,
      transition: 'transform 0.3s ease',
    }}>
      {/* === 头部 (16×10) === */}
      {/* 帽子顶部 */}
      <Pixel color={outfit.hat} x={4} y={0} w={8} h={2} />
      {/* 帽子主体 */}
      <Pixel color={outfit.hat} x={3} y={2} w={10} h={3} />
      {/* 帽带/头带 */}
      <Pixel color={outfit.hatBand} x={3} y={5} w={10} h={1} />
      {/* 脸部 */}
      <Pixel color={outfit.head} x={5} y={3} w={6} h={5} />
      {/* 眼睛 */}
      <Pixel color="#1a1a1a" x={6} y={5} w={1} h={1} />
      <Pixel color="#1a1a1a" x={9} y={5} w={1} h={1} />
      
      {/* === 身体 (16×16) === */}
      {/* 躯干 */}
      <Pixel color={outfit.body} x={4} y={8} w={8} h={10} />
      {/* 衣服细节 - 领口 */}
      <Pixel color={outfit.hatBand} x={6} y={8} w={4} h={1} />
      
      {/* === 手臂 (动态) === */}
      {/* 左臂 */}
      <Pixel 
        color={outfit.sleeve} 
        x={2} 
        y={9 + armOffset} 
        w={2} 
        h={5} 
      />
      {/* 左手 */}
      <Pixel color={outfit.head} x={2} y={14 + armOffset} w={2} h={2} />
      
      {/* 右臂 - 根据角色显示武器 */}
      <Pixel 
        color={outfit.sleeve} 
        x={12} 
        y={9 + armOffset} 
        w={2} 
        h={5} 
      />
      {/* 右手 */}
      <Pixel color={outfit.head} x={12} y={14 + armOffset} w={2} h={2} />
      
      {/* === 武器/道具 === */}
      {/* 丞相 - 羽扇 */}
      {employee.id === 'xiaoshuai' && (
        <>
          {/* 扇柄 */}
          <Pixel color="#8b4513" x={14} y={10} w={1} h={6} />
          {/* 扇面 */}
          <Pixel 
            color={outfit.weapon} 
            x={13} 
            y={8 + armOffset} 
            w={3} 
            h={4} 
          />
          {/* 扇羽 */}
          <Pixel color="#e8e8e8" x={13} y={7 + armOffset} w={1} h={1} />
          <Pixel color="#e8e8e8" x={14} y={6 + armOffset} w={1} h={1} />
          <Pixel color="#e8e8e8" x={15} y={7 + armOffset} w={1} h={1} />
        </>
      )}
      
      {/* 翰林院学士 - 奏折 */}
      {employee.id === 'analyst' && (
        <>
          <Pixel color={outfit.weapon} x={1} y={11} w={2} h={5} />
          <Pixel color="#8b4513" x={1} y={10} w={2} h={1} />
        </>
      )}
      
      {/* 工部尚书 - 图纸卷轴 */}
      {employee.id === 'architect' && (
        <>
          <Pixel color={outfit.weapon} x={1} y={10} w={2} h={6} />
          <Pixel color="#8b4513" x={0} y={10} w={1} h={6} />
        </>
      )}
      
      {/* 礼部尚书 - 玉笏 */}
      {employee.id === 'designer' && (
        <>
          <Pixel color={outfit.weapon} x={13} y={8} w={2} h={8} />
          <Pixel color="#fbbf24" x={13} y={7} w={2} h={1} />
        </>
      )}
      
      {/* 兵部侍郎 - 长剑 */}
      {employee.id === 'frontend' && (
        <>
          {/* 剑柄 */}
          <Pixel color="#8b4513" x={14} y={10} w={2} h={2} />
          {/* 剑身 */}
          <Pixel color={outfit.weapon} x={14} y={12} w={2} h={10} />
          {/* 剑尖 */}
          <Pixel color="#e8e8e8" x={14} y={22} w={2} h={1} />
        </>
      )}
      
      {/* 兵部尚书 - 长枪 */}
      {employee.id === 'backend' && (
        <>
          {/* 枪杆 */}
          <Pixel color="#8b4513" x={1} y={4} w={1} h={18} />
          {/* 枪头 */}
          <Pixel color={outfit.weapon} x={0} y={2} w={3} h={4} />
          {/* 红缨 */}
          <Pixel color="#dc2626" x={0} y={5} w={3} h={2} />
        </>
      )}
      
      {/* 御史 - 弹劾奏折 */}
      {employee.id === 'tester' && (
        <>
          <Pixel color="#1a1a1a" x={1} y={11} w={2} h={5} />
          <Pixel color="#d4a574" x={1} y={10} w={2} h={1} />
        </>
      )}
      
      {/* === 腰带 === */}
      <Pixel color={outfit.belt} x={4} y={14} w={8} h={2} />
      {/* 腰带扣 */}
      <Pixel color="#ffd700" x={7} y={14} w={2} h={2} />
      
      {/* === 腿部 === */}
      {/* 左腿 */}
      <Pixel color={outfit.body} x={5} y={16} w={2} h={8} />
      {/* 左鞋 */}
      <Pixel color="#1a1a1a" x={4} y={24} w={3} h={2} />
      
      {/* 右腿 */}
      <Pixel color={outfit.body} x={9} y={16} w={2} h={8} />
      {/* 右鞋 */}
      <Pixel color="#1a1a1a" x={9} y={24} w={3} h={2} />
      
      {/* === 状态指示 === */}
      {isWorking && (
        <div style={{
          position: 'absolute',
          top: -12,
          left: '50%',
          transform: 'translateX(-50%)',
          fontSize: '0.6rem',
          color: outfit.shadow,
          animation: 'blink 1s infinite',
        }}>●</div>
      )}
      
      {isMeeting && (
        <div style={{
          position: 'absolute',
          top: -12,
          left: '50%',
          transform: 'translateX(-50%)',
          fontSize: '0.6rem',
          color: '#facc15',
        }}>💬</div>
      )}
      
      {isIdle && (
        <div style={{
          position: 'absolute',
          top: -12,
          left: '50%',
          transform: 'translateX(-50%)',
          fontSize: '0.6rem',
          color: '#60a5fa',
        }}>☕</div>
      )}
      
      {isOffline && (
        <div style={{
          position: 'absolute',
          top: -12,
          left: '50%',
          transform: 'translateX(-50%)',
          fontSize: '0.6rem',
          color: '#6b7280',
        }}>💤</div>
      )}
    </div>
  )
}
