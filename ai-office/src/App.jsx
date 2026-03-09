import { useState, useEffect } from 'react'
import { EMPLOYEES, STATUS_CONFIG } from './data'
import CourtSceneV2 from './components/CourtSceneV2'
import './index.css'

export default function App() {
  const [time, setTime] = useState(new Date())
  
  useEffect(() => {
    const i = setInterval(() => setTime(new Date()), 1000)
    return () => clearInterval(i)
  }, [])
  
  const onlineCount = EMPLOYEES.filter(e => e.status !== 'offline').length

  return (
    <div style={{
      height: '100vh',
      display: 'flex',
      flexDirection: 'column',
      background: '#0d0806',
      fontFamily: 'system-ui, -apple-system, sans-serif',
      overflow: 'hidden',
    }}>
      {/* 顶部 - 圣旨风格标题栏 */}
      <header style={{
        background: 'linear-gradient(90deg, #1a0f0a 0%, #2a1810 50%, #1a0f0a 100%)',
        borderBottom: '3px solid #8b7355',
        padding: '12px 24px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexShrink: 0,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <h1 style={{ 
            margin: 0, 
            color: '#d4a574',
            fontSize: 24,
            letterSpacing: 4,
          }}>🏛️ AI 朝廷</h1>
          <div style={{ display: 'flex', gap: 16, fontSize: 14, color: '#8b7355' }}>
            <span>官员: {EMPLOYEES.length}</span>
            <span style={{ color: '#4ade80' }}>当值: {onlineCount}</span>
            <span style={{ color: '#6b7280' }}>告假: {EMPLOYEES.length - onlineCount}</span>
          </div>
        </div>
        <div style={{ color: '#d4a574', fontFamily: 'monospace' }}>
          {time.toLocaleTimeString('zh-CN')}
        </div>
      </header>

      {/* 2D 场景 - 使用 V2 版本 */}
      <CourtSceneV2 />
    </div>
  )
}
