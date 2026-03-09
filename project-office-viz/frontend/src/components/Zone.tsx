// 区域组件：工位区 / 会议室 / 健身房
// 动态渲染区域内的员工头像，支持折叠超出部分
import React from 'react'
import { Agent, AgentLocation } from '../store/agentStore'
import { AgentAvatar } from './AgentAvatar'

interface Props {
  title: string
  icon: string
  location: AgentLocation
  agents: Agent[]
  onAgentClick: (agent: Agent) => void
  // 布局变体：grid（工位区）| row（会议室）| wrap（健身房）
  layout?: 'grid' | 'row' | 'wrap'
  style?: React.CSSProperties
  // 会议室额外信息
  meetingInfo?: string
}

const MAX_VISIBLE = 12 // 超出后折叠

export const Zone: React.FC<Props> = ({
  title, icon, location, agents, onAgentClick,
  layout = 'wrap', style, meetingInfo,
}) => {
  const visible = agents.slice(0, MAX_VISIBLE)
  const overflow = agents.length - MAX_VISIBLE

  // 按状态统计（工位区显示）
  const stats = {
    working: agents.filter((a) => a.status === 'working').length,
    meeting: agents.filter((a) => a.status === 'meeting').length,
    idle: agents.filter((a) => a.status === 'idle').length,
  }

  return (
    <div
      style={{
        background: 'rgba(17, 24, 39, 0.7)',
        backdropFilter: 'blur(8px)',
        border: '1px solid #1E3A5F',
        borderRadius: 16,
        padding: '16px 20px',
        boxShadow: '0 0 20px rgba(0, 212, 255, 0.05)',
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
        position: 'relative',
        overflow: 'hidden',
        ...style,
      }}
    >
      {/* 区域顶部发光线 */}
      <div style={{
        position: 'absolute', top: 0, left: 20, right: 20, height: 1,
        background: 'linear-gradient(90deg, transparent, #00D4FF60, transparent)',
      }} />

      {/* 区域标题 */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 18 }}>{icon}</span>
          <span style={{ fontSize: 14, fontWeight: 600, color: '#F1F5F9', letterSpacing: '0.05em' }}>
            {title}
          </span>
          {/* 人数角标 */}
          <span style={{
            fontSize: 11, padding: '1px 7px', borderRadius: 10,
            background: 'rgba(0, 212, 255, 0.15)', color: '#00D4FF',
            border: '1px solid rgba(0, 212, 255, 0.3)',
          }}>
            {agents.length}
          </span>
        </div>
      </div>

      {/* 员工头像区域 */}
      {agents.length === 0 ? (
        <div style={{ color: '#6B7280', fontSize: 13, textAlign: 'center', padding: '20px 0' }}>
          暂无员工
        </div>
      ) : (
        <div style={{
          display: 'flex',
          flexWrap: layout === 'row' ? 'nowrap' : 'wrap',
          gap: layout === 'grid' ? '24px 20px' : '24px 16px',
          overflowX: layout === 'row' ? 'auto' : 'visible',
          paddingBottom: 20, // 为姓名标签留空间
        }}>
          {visible.map((agent) => (
            <AgentAvatar
              key={agent.id}
              agent={agent}
              onClick={onAgentClick}
              size={layout === 'row' ? 44 : 48}
            />
          ))}
          {/* 超出折叠标签 */}
          {overflow > 0 && (
            <div style={{
              width: 48, height: 48, borderRadius: '50%',
              background: 'rgba(0, 212, 255, 0.1)',
              border: '2px dashed rgba(0, 212, 255, 0.4)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 12, color: '#00D4FF', cursor: 'pointer',
            }}>
              +{overflow}
            </div>
          )}
        </div>
      )}

      {/* 底部信息栏 */}
      <div style={{ borderTop: '1px solid #1E3A5F', paddingTop: 8, fontSize: 12, color: '#6B7280' }}>
        {meetingInfo ? (
          <span>{meetingInfo}</span>
        ) : (
          <span>
            在线 {stats.working} · 会议 {stats.meeting} · 空闲 {stats.idle}
          </span>
        )}
      </div>
    </div>
  )
}
