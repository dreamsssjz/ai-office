import { useState, useEffect } from 'react'

// 时辰配置 (游戏内1天 = 现实24分钟 = 1440秒)
const SHICHEN = [
  { name: '子时', hour: 23, start: 0, end: 120, color: '#1A1A2E', brightness: 0.2, label: '深夜' },
  { name: '丑时', hour: 1, start: 120, end: 240, color: '#1A1A2E', brightness: 0.25, label: '深夜' },
  { name: '寅时', hour: 3, start: 240, end: 360, color: '#2C3E50', brightness: 0.3, label: '凌晨' },
  { name: '卯时', hour: 5, start: 360, end: 480, color: '#FFD4A3', brightness: 0.6, label: '清晨' },
  { name: '辰时', hour: 7, start: 480, end: 600, color: '#FFF8DC', brightness: 0.9, label: '上午' },
  { name: '巳时', hour: 9, start: 600, end: 720, color: '#FFF8DC', brightness: 1.0, label: '上午' },
  { name: '午时', hour: 11, start: 720, end: 840, color: '#FFF8DC', brightness: 1.0, label: '正午' },
  { name: '未时', hour: 13, start: 840, end: 960, color: '#FFF8DC', brightness: 0.95, label: '下午' },
  { name: '申时', hour: 15, start: 960, end: 1080, color: '#FFD4A3', brightness: 0.85, label: '下午' },
  { name: '酉时', hour: 17, start: 1080, end: 1200, color: '#FFA07A', brightness: 0.7, label: '黄昏' },
  { name: '戌时', hour: 19, start: 1200, end: 1320, color: '#2C3E50', brightness: 0.4, label: '夜晚' },
  { name: '亥时', hour: 21, start: 1320, end: 1440, color: '#1A1A2E', brightness: 0.25, label: '夜晚' },
]

// 获取当前时辰
export function getCurrentShichen(dayProgress) {
  const seconds = (dayProgress % 1) * 1440 // 一天1440秒
  return SHICHEN.find(s => seconds >= s.start && seconds < s.end) || SHICHEN[0]
}

// 昼夜切换遮罩组件
export function DayNightOverlay({ brightness }) {
  return (
    <div style={{
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: '#000',
      opacity: 1 - brightness,
      pointerEvents: 'none',
      zIndex: 100,
      transition: 'opacity 1s ease',
    }} />
  )
}

// 时辰显示组件
export function TimeDisplay({ dayProgress, isPaused, onToggle }) {
  const shichen = getCurrentShichen(dayProgress)
  const hour = Math.floor((dayProgress % 1) * 24)
  const minute = Math.floor(((dayProgress % 1) * 24 * 60) % 60)
  
  return (
    <div style={{
      position: 'absolute',
      top: 10,
      right: 10,
      background: 'rgba(0,0,0,0.8)',
      border: '2px solid #8b7355',
      borderRadius: 8,
      padding: '8px 12px',
      zIndex: 101,
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: 4,
    }}>
      <div style={{ color: '#FFD700', fontSize: 18, fontWeight: 'bold' }}>
        {shichen.name}
      </div>
      <div style={{ color: '#d4a574', fontSize: 12 }}>
        {String(hour).padStart(2, '0')}:{String(minute).padStart(2, '0')} · {shichen.label}
      </div>
      <button
        onClick={onToggle}
        style={{
          marginTop: 4,
          padding: '4px 12px',
          background: isPaused ? '#4ade80' : '#8b4513',
          border: 'none',
          borderRadius: 4,
          color: '#fff',
          fontSize: 11,
          cursor: 'pointer',
        }}
      >
        {isPaused ? '▶ 继续' : '⏸ 暂停'}
      </button>
    </div>
  )
}

// 主昼夜系统组件
export default function DayNightCycle({ children }) {
  const [dayProgress, setDayProgress] = useState(0.5) // 0-1，0.5表示正午12点
  const [isPaused, setIsPaused] = useState(false)
  
  // 时间推进 (24分钟 = 1天)
  useEffect(() => {
    if (isPaused) return
    
    const interval = setInterval(() => {
      setDayProgress(p => (p + 1 / (24 * 60)) % 1) // 每秒推进1/1440
    }, 1000)
    
    return () => clearInterval(interval)
  }, [isPaused])
  
  const shichen = getCurrentShichen(dayProgress)
  
  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      {/* 亮度遮罩 */}
      <DayNightOverlay brightness={shichen.brightness} />
      
      {/* 时间显示 */}
      <TimeDisplay 
        dayProgress={dayProgress} 
        isPaused={isPaused}
        onToggle={() => setIsPaused(!isPaused)}
      />
      
      {/* 内容 */}
      <div style={{ 
        width: '100%', 
        height: '100%',
        filter: `brightness(${shichen.brightness})`,
        transition: 'filter 1s ease',
      }}>
        {children}
      </div>
    </div>
  )
}
