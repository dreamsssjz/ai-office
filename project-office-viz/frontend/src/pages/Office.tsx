// 主界面：俯视等距视角办公室
// 包含工位区、会议室、健身房三个区域
import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAgentStore, selectAgentsByLocation, Agent } from '../store/agentStore'
import { useWebSocket } from '../hooks/useWebSocket'
import { Zone } from '../components/Zone'
import { AgentCard } from '../components/AgentCard'

// 实时时钟
function Clock() {
  const [time, setTime] = useState(new Date())
  useEffect(() => {
    const t = setInterval(() => setTime(new Date()), 1000)
    return () => clearInterval(t)
  }, [])
  return (
    <span style={{ fontFamily: 'monospace', fontSize: 13, color: '#00D4FF' }}>
      {time.toLocaleTimeString('zh-CN', { hour12: false })}
    </span>
  )
}

export default function Office() {
  const navigate = useNavigate()
  const { wsConnected } = useWebSocket()
  const { agents, selectedAgentId, selectAgent } = useAgentStore()

  // 未登录跳转
  useEffect(() => {
    if (!localStorage.getItem('token')) {
      navigate('/login')
    }
  }, [navigate])

  const selectedAgent = selectedAgentId ? agents[selectedAgentId] : null

  // 按区域分组
  const deskAgents = selectAgentsByLocation(agents, 'desk')
  const meetingAgents = selectAgentsByLocation(agents, 'meeting_room')
  const gymAgents = selectAgentsByLocation(agents, 'gym')

  // 全局统计
  const allAgents = Object.values(agents)
  const totalOnline = allAgents.filter((a) => a.status !== 'offline').length
  const totalWorking = allAgents.filter((a) => a.status === 'working').length
  const totalIdle = allAgents.filter((a) => a.status === 'idle').length

  const handleAgentClick = (agent: Agent) => {
    selectAgent(agent.id)
  }

  const handleLogout = () => {
    localStorage.removeItem('token')
    navigate('/login')
  }

  return (
    <div style={{
      width: '100vw', height: '100vh',
      display: 'flex', flexDirection: 'column',
      background: '#0A0E1A',
      position: 'relative',
      overflow: 'hidden',
    }}>
      {/* ===== 顶部导航栏 ===== */}
      <header style={{
        height: 56, flexShrink: 0,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '0 24px',
        background: 'rgba(17, 24, 39, 0.9)',
        backdropFilter: 'blur(12px)',
        borderBottom: '1px solid #1E3A5F',
        zIndex: 100,
      }}>
        {/* Logo */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: 22 }}>🧠</span>
          <span style={{ fontSize: 16, fontWeight: 700, color: '#F1F5F9', letterSpacing: '0.08em' }}>
            AI OFFICE
          </span>
        </div>

        {/* 中间：时间 + WS 状态 */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <Clock />
          {/* WebSocket 连接状态指示 */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: wsConnected ? '#10B981' : '#F59E0B' }}>
            <span style={{
              width: 7, height: 7, borderRadius: '50%',
              background: wsConnected ? '#10B981' : '#F59E0B',
              animation: wsConnected ? 'pulse-green 2s infinite' : 'none',
            }} />
            {wsConnected ? '实时连接' : '重连中...'}
          </div>
        </div>

        {/* 右侧：通知 + 用户 */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <span style={{ fontSize: 18, cursor: 'pointer', opacity: 0.7 }}>🔔</span>
          <button
            onClick={handleLogout}
            style={{
              padding: '5px 14px', borderRadius: 6,
              background: 'rgba(0, 212, 255, 0.1)',
              border: '1px solid rgba(0, 212, 255, 0.3)',
              color: '#00D4FF', fontSize: 12, cursor: 'pointer',
            }}
          >
            退出
          </button>
        </div>
      </header>

      {/* ===== 主内容区 ===== */}
      <main style={{
        flex: 1, overflow: 'auto',
        padding: '20px 24px',
        display: 'flex', flexDirection: 'column', gap: 16,
      }}>
        {/* 上方两列：工位区 + 健身房 */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: 16, flex: '0 0 auto' }}>
          {/* 工位区（最大区域） */}
          <Zone
            title="工 位 区"
            icon="🖥️"
            location="desk"
            agents={deskAgents}
            onAgentClick={handleAgentClick}
            layout="wrap"
          />

          {/* 健身房 */}
          <Zone
            title="健 身 房"
            icon="🏋️"
            location="gym"
            agents={gymAgents}
            onAgentClick={handleAgentClick}
            layout="wrap"
          />
        </div>

        {/* 下方：会议室（全宽） */}
        <Zone
          title="会 议 室"
          icon="🤝"
          location="meeting_room"
          agents={meetingAgents}
          onAgentClick={handleAgentClick}
          layout="row"
          meetingInfo={
            meetingAgents.length > 0
              ? `会议进行中 · ${meetingAgents.length} 人参与`
              : '暂无进行中的会议'
          }
          style={{ flexShrink: 0 }}
        />
      </main>

      {/* ===== 底部全局状态栏 ===== */}
      <footer style={{
        height: 40, flexShrink: 0,
        display: 'flex', alignItems: 'center',
        padding: '0 24px',
        background: 'rgba(17, 24, 39, 0.9)',
        borderTop: '1px solid #1E3A5F',
        fontSize: 12, color: '#6B7280',
        gap: 24,
      }}>
        <span>📊 总员工 <strong style={{ color: '#F1F5F9' }}>{allAgents.length}</strong></span>
        <span>在线 <strong style={{ color: '#10B981' }}>{totalOnline}</strong></span>
        <span>任务进行中 <strong style={{ color: '#00D4FF' }}>{totalWorking}</strong></span>
        <span>空闲 <strong style={{ color: '#6B7280' }}>{totalIdle}</strong></span>
        <span style={{ marginLeft: 'auto', color: '#374151' }}>
          工位 {deskAgents.length} · 会议室 {meetingAgents.length} · 健身房 {gymAgents.length}
        </span>
      </footer>

      {/* ===== 员工详情卡片（弹层） ===== */}
      {selectedAgent && (
        <AgentCard
          agent={selectedAgent}
          onClose={() => selectAgent(null)}
        />
      )}
    </div>
  )
}
