// 员工头像组件：圆形头像 + 状态光环 + hover tooltip
import React, { useState } from 'react'
import { Agent, AgentStatus } from '../store/agentStore'

interface Props {
  agent: Agent
  onClick: (agent: Agent) => void
  size?: number
}

// 状态 → 颜色 & 动画类名（与后端 DB 枚举保持一致）
const STATUS_CONFIG: Record<AgentStatus, { color: string; animation: string; label: string }> = {
  working:     { color: '#10B981', animation: 'pulse-green',    label: '工作中' },
  meeting:     { color: '#00D4FF', animation: 'pulse-cyan',     label: '会议中' },
  maintenance: { color: '#7C3AED', animation: 'breathe-purple', label: '维护中' },
  idle:        { color: '#6B7280', animation: 'none',           label: '空闲' },
  offline:     { color: '#374151', animation: 'none',           label: '离线' },
}

export const AgentAvatar: React.FC<Props> = ({ agent, onClick, size = 48 }) => {
  const cfg = STATUS_CONFIG[agent.status] ?? STATUS_CONFIG.offline
  const dotSize = Math.max(10, size * 0.22)
  const [imgError, setImgError] = useState(false)

  // 图片加载失败时降级显示名字首字母
  const renderAvatar = () => {
    if (agent.avatar.startsWith('http') && !imgError) {
      return (
        <img
          src={agent.avatar}
          alt={agent.name}
          style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }}
          onError={() => setImgError(true)}
        />
      )
    }
    // emoji 或降级首字母
    if (!agent.avatar.startsWith('http')) {
      return <>{agent.avatar}</>
    }
    return <>{agent.name.charAt(0)}</>
  }

  return (
    <div
      className="agent-avatar-wrap"
      onClick={() => onClick(agent)}
      title={`${agent.name} · ${cfg.label}`}
      style={{ position: 'relative', display: 'inline-flex', cursor: 'pointer' }}
    >
      {/* 头像圆圈 */}
      <div
        style={{
          width: size,
          height: size,
          borderRadius: '50%',
          background: 'linear-gradient(135deg, #1A2235, #0D1526)',
          border: `2px solid ${cfg.color}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: size * 0.45,
          transition: 'transform 0.2s, box-shadow 0.2s',
          boxShadow: `0 0 8px ${cfg.color}40`,
          userSelect: 'none',
        }}
        onMouseEnter={(e) => {
          const el = e.currentTarget as HTMLDivElement
          el.style.transform = 'scale(1.12)'
          el.style.boxShadow = `0 0 16px ${cfg.color}80`
        }}
        onMouseLeave={(e) => {
          const el = e.currentTarget as HTMLDivElement
          el.style.transform = 'scale(1)'
          el.style.boxShadow = `0 0 8px ${cfg.color}40`
        }}
      >
        {renderAvatar()}
      </div>

      {/* 状态指示灯 */}
      <span
        style={{
          position: 'absolute',
          bottom: 1,
          right: 1,
          width: dotSize,
          height: dotSize,
          borderRadius: '50%',
          background: cfg.color,
          border: '2px solid #0A0E1A',
          animation: cfg.animation !== 'none' ? `${cfg.animation} 2s infinite` : 'none',
        }}
      />

      {/* 姓名标签（始终显示，小字） */}
      <span
        style={{
          position: 'absolute',
          bottom: -18,
          left: '50%',
          transform: 'translateX(-50%)',
          fontSize: 11,
          color: '#94A3B8',
          whiteSpace: 'nowrap',
          pointerEvents: 'none',
        }}
      >
        {agent.name}
      </span>
    </div>
  )
}
