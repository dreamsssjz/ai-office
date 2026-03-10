import { useState, useEffect } from 'react'
import { EMPLOYEES, STATUS_CONFIG } from './data'
import CourtSceneV2 from './components/CourtSceneV2'
import './index.css'

// Agent ID 映射：data.js中的id -> OpenClaw agent ID
const AGENT_MAP = {
  xiaoshuai: 'main',
  analyst: 'analyst',
  architect: 'architect',
  designer: 'designer',
  frontend: 'frontend',
  backend: 'backend',
  tester: 'tester',
}

export default function App() {
  const [time, setTime] = useState(new Date())
  const [employees, setEmployees] = useState(EMPLOYEES)
  const [lastSync, setLastSync] = useState(null)
  
  // 时钟更新
  useEffect(() => {
    const i = setInterval(() => setTime(new Date()), 1000)
    return () => clearInterval(i)
  }, [])
  
  // 状态同步：每30秒轮询一次
  useEffect(() => {
    const syncStatus = async () => {
      try {
        // 尝试从本地存储加载上次状态
        const cached = localStorage.getItem('agent-status-cache')
        const cacheTime = localStorage.getItem('agent-status-time')
        
        // 从 status.json 获取状态（如果存在）
        const response = await fetch('/status.json?t=' + Date.now(), { 
          cache: 'no-store'
        }).catch(() => null)
        
        let activeAgents = new Set()
        
        if (response && response.ok) {
          const data = await response.json()
          activeAgents = new Set(data.activeAgents || [])
          setLastSync(new Date(data.updatedAt || Date.now()))
        } else if (cached && cacheTime) {
          // 使用缓存
          const data = JSON.parse(cached)
          activeAgents = new Set(data.activeAgents || [])
          setLastSync(new Date(parseInt(cacheTime)))
        }
        
        // 更新员工状态
        setEmployees(prev => prev.map(emp => {
          const agentId = AGENT_MAP[emp.id]
          const isActive = activeAgents.has(agentId)
          
          if (isActive && emp.status === 'offline') {
            // 上线
            return {
              ...emp,
              status: 'working',
              task: emp.task.replace('告假中，等待召唤', '处理分配的任务'),
              startTime: Date.now()
            }
          } else if (!isActive && emp.status !== 'offline') {
            // 下线
            return {
              ...emp,
              status: 'offline',
              task: '告假中，等待召唤',
              startTime: null
            }
          }
          return emp
        }))
      } catch (err) {
        console.error('状态同步失败:', err)
      }
    }
    
    // 立即执行一次
    syncStatus()
    
    // 每30秒同步
    const interval = setInterval(syncStatus, 30000)
    return () => clearInterval(interval)
  }, [])
  
  const onlineCount = employees.filter(e => e.status !== 'offline').length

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
            <span>官员: {employees.length}</span>
            <span style={{ color: '#4ade80' }}>当值: {onlineCount}</span>
            <span style={{ color: '#6b7280' }}>告假: {employees.length - onlineCount}</span>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <span style={{ 
            color: lastSync ? '#6b7280' : '#ef4444', 
            fontSize: 12,
            fontFamily: 'monospace'
          }}>
            {lastSync ? `同步: ${lastSync.toLocaleTimeString('zh-CN')}` : '未同步'}
          </span>
          <span style={{ color: '#d4a574', fontFamily: 'monospace' }}>
            {time.toLocaleTimeString('zh-CN')}
          </span>
        </div>
      </header>

      {/* 2D 场景 - 使用 V2 版本 */}
      <CourtSceneV2 employees={employees} />
    </div>
  )
}
