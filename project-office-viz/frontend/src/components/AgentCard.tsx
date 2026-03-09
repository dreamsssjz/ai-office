// 员工详情卡片：点击头像后弹出的玻璃拟态浮层
import React, { useEffect, useRef } from 'react'
import { Agent, AgentStatus } from '../store/agentStore'

interface Props {
  agent: Agent
  onClose: () => void
}

const STATUS_LABEL: Record<AgentStatus, string> = {
  working:     '● 工作中',
  meeting:     '● 会议中',
  maintenance: '● 维护中',
  idle:        '● 空闲',
  offline:     '● 离线',
}

const STATUS_COLOR: Record<AgentStatus, string> = {
  working:     '#10B981',
  meeting:     '#00D4FF',
  maintenance: '#7C3AED',
  idle:        '#6B7280',
  offline:     '#374151',
}

export const AgentCard: React.FC<Props> = ({ agent, onClose }) => {
  const cardRef = useRef<HTMLDivElement>(null)

  // 点击卡片外部关闭
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (cardRef.current && !cardRef.current.contains(e.target as Node)) {
        onClose()
      }
    }
    // 延迟绑定，避免触发打开的那次点击
    const timer = setTimeout(() => document.addEventListener('mousedown', handler), 50)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('mousedown', handler)
    }
  }, [onClose])

  const statusColor = STATUS_COLOR[agent.status]

  return (
    // 全屏遮罩（半透明）
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'rgba(0,0,0,0.4)',
      }}
    >
      <div
        ref={cardRef}
        style={{
          width: 320,
          background: 'rgba(26, 34, 53, 0.95)',
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
          border: '1px solid rgba(0, 212, 255, 0.2)',
          borderRadius: 12,
          boxShadow: '0 8px 32px rgba(0, 212, 255, 0.15)',
          animation: 'fadeIn 0.18s ease-out',
          overflow: 'hidden',
        }}
      >
        {/* 头部：头像 + 基本信息 */}
        <div style={{ padding: '16px 16px 12px', display: 'flex', gap: 12, alignItems: 'center', borderBottom: '1px solid #1E3A5F' }}>
          <div style={{
            width: 52, height: 52, borderRadius: '50%',
            border: `2px solid ${statusColor}`,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 26, background: '#0D1526',
            boxShadow: `0 0 12px ${statusColor}50`,
            flexShrink: 0,
          }}>
            {agent.avatar.startsWith('http')
              ? <img src={agent.avatar} alt={agent.name} style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }} />
              : agent.avatar}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 15, fontWeight: 600, color: '#F1F5F9' }}>{agent.name}</div>
            <div style={{ fontSize: 12, color: '#94A3B8', marginTop: 2 }}>{agent.role}</div>
            <div style={{ fontSize: 12, color: statusColor, marginTop: 4 }}>{STATUS_LABEL[agent.status]}</div>
          </div>
          {/* 关闭按钮 */}
          <button
            onClick={onClose}
            style={{ background: 'none', border: 'none', color: '#6B7280', cursor: 'pointer', fontSize: 18, lineHeight: 1, padding: 4 }}
          >×</button>
        </div>

        {/* 当前任务 */}
        <div style={{ padding: '12px 16px', borderBottom: '1px solid #1E3A5F' }}>
          <div style={{ fontSize: 11, color: '#94A3B8', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.05em' }}>📋 当前任务</div>
          {agent.currentTask ? (
            <>
              <div style={{ fontSize: 13, color: '#F1F5F9', marginBottom: 8 }}>{agent.currentTask}</div>
              {/* 进度条 */}
              <div style={{ height: 4, background: '#1E3A5F', borderRadius: 2, overflow: 'hidden', marginBottom: 4 }}>
                <div style={{
                  height: '100%',
                  width: `${agent.taskProgress}%`,
                  background: 'linear-gradient(90deg, #00D4FF, #7C3AED)',
                  borderRadius: 2,
                  transition: 'width 0.5s ease',
                }} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#94A3B8' }}>
                <span>进度 {agent.taskProgress}%</span>
                {agent.taskEta && <span>预计完成：{agent.taskEta}</span>}
              </div>
            </>
          ) : (
            <div style={{ fontSize: 13, color: '#6B7280' }}>暂无任务</div>
          )}
        </div>

        {/* 今日统计 */}
        <div style={{ padding: '12px 16px', borderBottom: '1px solid #1E3A5F' }}>
          <div style={{ fontSize: 11, color: '#94A3B8', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.05em' }}>📈 今日统计</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px 16px' }}>
            {[
              { label: '任务完成', value: agent.stats.tasksCompleted },
              { label: '响应时间', value: agent.stats.responseTime },
              { label: '代码行数', value: agent.stats.codeLines.toLocaleString() },
              { label: '准确率', value: agent.stats.accuracy },
            ].map(({ label, value }) => (
              <div key={label}>
                <div style={{ fontSize: 11, color: '#94A3B8' }}>{label}</div>
                <div style={{ fontSize: 14, fontWeight: 600, color: '#00D4FF', fontFamily: 'monospace' }}>{value}</div>
              </div>
            ))}
          </div>
        </div>

        {/* 最近活动 */}
        <div style={{ padding: '12px 16px', borderBottom: '1px solid #1E3A5F' }}>
          <div style={{ fontSize: 11, color: '#94A3B8', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.05em' }}>🕐 最近活动</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {agent.recentActivity.slice(0, 3).map((item, i) => (
              <div key={i} style={{ display: 'flex', gap: 8, fontSize: 12 }}>
                <span style={{ color: '#00D4FF', fontFamily: 'monospace', flexShrink: 0 }}>{item.time}</span>
                <span style={{ color: '#94A3B8' }}>{item.desc}</span>
              </div>
            ))}
          </div>
        </div>

        {/* 操作按钮 */}
        <div style={{ padding: '12px 16px', display: 'flex', gap: 8 }}>
          <button
            disabled
            title="功能开发中"
            style={{
              flex: 1, padding: '8px 0', borderRadius: 8, border: '1px solid #00D4FF40',
              background: 'rgba(0, 212, 255, 0.05)', color: '#00D4FF80', fontSize: 13, cursor: 'not-allowed',
            }}
          >
            发送指令
          </button>
          <button
            disabled
            title="功能开发中"
            style={{
              flex: 1, padding: '8px 0', borderRadius: 8, border: '1px solid #7C3AED40',
              background: 'rgba(124, 58, 237, 0.05)', color: '#7C3AED80', fontSize: 13, cursor: 'not-allowed',
            }}
          >
            查看详情
          </button>
        </div>
      </div>
    </div>
  )
}
