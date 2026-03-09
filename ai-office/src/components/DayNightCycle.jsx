import { useState, useEffect } from 'react'

// 时辰配置（基于现实北京时间）
// 23-1点: 子时, 1-3点: 丑时, 3-5点: 寅时, 5-7点: 卯时
// 7-9点: 辰时, 9-11点: 巳时, 11-13点: 午时, 13-15点: 未时
// 15-17点: 申时, 17-19点: 酉时, 19-21点: 戌时, 21-23点: 亥时
const SHICHEN_CONFIG = [
  // 深夜：基础亮度 0.45（能看清轮廓）+ 光源效果
  { name: '子时', hour: 23, endHour: 1, color: '#1A1A2E', brightness: 0.45, label: '深夜' },
  { name: '丑时', hour: 1, endHour: 3, color: '#1A1A2E', brightness: 0.45, label: '深夜' },
  // 凌晨：基础亮度 0.5（微亮）
  { name: '寅时', hour: 3, endHour: 5, color: '#2C3E50', brightness: 0.5, label: '凌晨' },
  // 清晨：逐渐转亮
  { name: '卯时', hour: 5, endHour: 7, color: '#FFD4A3', brightness: 0.65, label: '清晨' },
  // 白天：正常亮度
  { name: '辰时', hour: 7, endHour: 9, color: '#FFF8DC', brightness: 0.9, label: '上午' },
  { name: '巳时', hour: 9, endHour: 11, color: '#FFF8DC', brightness: 1.0, label: '上午' },
  { name: '午时', hour: 11, endHour: 13, color: '#FFF8DC', brightness: 1.0, label: '正午' },
  { name: '未时', hour: 13, endHour: 15, color: '#FFF8DC', brightness: 0.95, label: '下午' },
  { name: '申时', hour: 15, endHour: 17, color: '#FFD4A3', brightness: 0.85, label: '下午' },
  // 黄昏：逐渐转暗
  { name: '酉时', hour: 17, endHour: 19, color: '#FFA07A', brightness: 0.75, label: '黄昏' },
  // 夜晚：基础亮度 0.5 + 光源逐渐点亮
  { name: '戌时', hour: 19, endHour: 21, color: '#2C3E50', brightness: 0.5, label: '夜晚' },
  // 夜晚：基础亮度 0.45 + 光源完全点亮
  { name: '亥时', hour: 21, endHour: 23, color: '#1A1A2E', brightness: 0.45, label: '夜晚' },
]

// 获取当前北京时间
function getBeijingTime() {
  const now = new Date()
  // 转换为北京时间 (UTC+8)
  const beijingTime = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Shanghai' }))
  return beijingTime
}

// 根据现实时间获取当前时辰
export function getCurrentShichen() {
  const beijingTime = getBeijingTime()
  const hour = beijingTime.getHours()
  
  // 找到对应的时辰（考虑跨天的情况）
  for (const shichen of SHICHEN_CONFIG) {
    if (shichen.hour === 23 && shichen.endHour === 1) {
      // 子时特殊处理 (23:00 - 01:00)
      if (hour >= 23 || hour < 1) {
        return shichen
      }
    } else if (hour >= shichen.hour && hour < shichen.endHour) {
      return shichen
    }
  }
  
  return SHICHEN_CONFIG[0] // 默认返回子时
}

// 获取当前时间字符串
function getTimeString() {
  const beijingTime = getBeijingTime()
  const hours = String(beijingTime.getHours()).padStart(2, '0')
  const minutes = String(beijingTime.getMinutes()).padStart(2, '0')
  const seconds = String(beijingTime.getSeconds()).padStart(2, '0')
  return { hours, minutes, seconds, full: `${hours}:${minutes}:${seconds}` }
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
export function TimeDisplay() {
  const [timeString, setTimeString] = useState(getTimeString())
  const [shichen, setShichen] = useState(getCurrentShichen())
  
  // 每秒更新时间
  useEffect(() => {
    const interval = setInterval(() => {
      setTimeString(getTimeString())
      setShichen(getCurrentShichen())
    }, 1000)
    
    return () => clearInterval(interval)
  }, [])
  
  return (
    <div style={{
      position: 'absolute',
      top: 10,
      right: 10,
      background: 'rgba(0,0,0,0.8)',
      border: '2px solid #8b7355',
      borderRadius: 8,
      padding: '10px 14px',
      zIndex: 101,
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: 4,
      minWidth: 120,
    }}>
      <div style={{ color: '#FFD700', fontSize: 20, fontWeight: 'bold' }}>
        {shichen.name}
      </div>
      <div style={{ color: '#d4a574', fontSize: 14, fontFamily: 'monospace' }}>
        {timeString.full}
      </div>
      <div style={{ color: '#8b7355', fontSize: 11 }}>
        {shichen.label} · 北京时间
      </div>
      <div style={{ 
        color: shichen.brightness > 0.5 ? '#4ade80' : '#f87171', 
        fontSize: 10,
        marginTop: 2,
        display: 'flex',
        alignItems: 'center',
        gap: 4
      }}>
        <span style={{ 
          width: 6, 
          height: 6, 
          borderRadius: '50%', 
          backgroundColor: shichen.brightness > 0.5 ? '#4ade80' : '#f87171',
          display: 'inline-block'
        }} />
        {shichen.brightness > 0.5 ? '日间' : '夜间'}
      </div>
    </div>
  )
}

// 主昼夜系统组件
export default function DayNightCycle({ children }) {
  const [shichen, setShichen] = useState(getCurrentShichen())
  
  // 每秒更新时辰
  useEffect(() => {
    const interval = setInterval(() => {
      setShichen(getCurrentShichen())
    }, 1000)
    
    return () => clearInterval(interval)
  }, [])
  
  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      {/* 亮度遮罩 */}
      <DayNightOverlay brightness={shichen.brightness} />
      
      {/* 时间显示 */}
      <TimeDisplay />
      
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
