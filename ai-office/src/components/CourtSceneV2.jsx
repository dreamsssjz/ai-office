import { useState, useEffect, useCallback, useRef, useMemo } from 'react'
// employees prop 会覆盖 EMPLOYEES，用于动态状态同步
import { EMPLOYEES, STATUS_CONFIG, UNASSIGNED_TASKS, PRIORITY_CONFIG } from '../data'
import PixelSprite, { STATUS_BUBBLES } from './PixelSprite'
import DayNightCycle, { TimeDisplay, getCurrentShichen } from './DayNightCycle'

const TILE_SIZE = 40
const GRID_W = 32
const GRID_H = 20

// 地图区域定义
const ZONES = {
  court: { 
    x: 1, y: 1, w: 14, h: 8, 
    name: '朝堂', 
    color: '#722F37',
    walkable: { x: [2, 13], y: [6, 8] }
  },
  study: { 
    x: 17, y: 1, w: 14, h: 8, 
    name: '御书房', 
    color: '#2F4F4F',
    walkable: { x: [18, 30], y: [4, 8] }
  },
  training: { 
    x: 1, y: 11, w: 14, h: 8, 
    name: '演武场', 
    color: '#556B2F',
    walkable: { x: [2, 13], y: [12, 18] }
  },
  quarters: { 
    x: 17, y: 11, w: 14, h: 8, 
    name: '厢房', 
    color: '#8B4513',
    walkable: { x: [18, 30], y: [13, 18] }
  },
}

// 角色映射
const ROLE_MAP = {
  xiaoshuai: 'prime',
  analyst: 'analyst',
  architect: 'architect',
  designer: 'designer',
  frontend: 'frontend',
  backend: 'backend',
  tester: 'tester',
}

// 文武分类
const CIVIL_MILITARY_MAP = {
  xiaoshuai: 'civil',
  analyst: 'civil',
  architect: 'civil',
  designer: 'civil',
  frontend: 'military',
  backend: 'military',
  tester: 'civil',
}

// 光源配置
const LIGHT_SOURCES = [
  { type: 'candle', x: 2, y: 2, zone: 'court', name: '龙烛' },
  { type: 'candle', x: 13, y: 2, zone: 'court', name: '凤烛' },
  { type: 'candle', x: 7, y: 6, zone: 'court', name: '御烛' },
  { type: 'lantern', x: 18, y: 2, zone: 'study', name: '书灯' },
  { type: 'lantern', x: 29, y: 2, zone: 'study', name: '墨灯' },
  { type: 'lantern', x: 25, y: 6, zone: 'study', name: '文灯' },
  { type: 'lantern', x: 20, y: 13, zone: 'quarters', name: '睡灯' },
  { type: 'lantern', x: 28, y: 13, zone: 'quarters', name: '眠灯' },
  { type: 'lantern', x: 24, y: 17, zone: 'quarters', name: '夜灯' },
  { type: 'torch', x: 2, y: 12, zone: 'training', name: '武火' },
  { type: 'torch', x: 13, y: 12, zone: 'training', name: '战火' },
  { type: 'brazier', x: 7, y: 14, zone: 'training', name: '演武火盆' },
  { type: 'torch', x: 4, y: 17, zone: 'training', name: '训练火' },
  { type: 'torch', x: 10, y: 17, zone: 'training', name: '操练火' },
]

// 获取当前北京时间的小时
function getBeijingHour() {
  const now = new Date()
  const beijingTime = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Shanghai' }))
  return beijingTime.getHours()
}

// 计算光源亮度
function calculateLightIntensity(hour) {
  if (hour >= 21 && hour < 23) {
    return 1
  } else if (hour >= 19 && hour < 21) {
    return 0.3 + (hour - 19 + (new Date().getMinutes() / 60)) * 0.35
  } else if (hour >= 23 || hour < 5) {
    return 1
  }
  return 0
}

// 获取官员所在区域
function getZoneAt(x, y) {
  for (const [key, zone] of Object.entries(ZONES)) {
    if (x >= zone.x && x < zone.x + zone.w && y >= zone.y && y < zone.y + zone.h) {
      return { key, ...zone }
    }
  }
  return null
}

// 智能场景分配
function getSmartTargetZone(status, officialId, isReporting = false) {
  const type = CIVIL_MILITARY_MAP[officialId] || 'civil'
  
  if (isReporting) {
    return ZONES.study
  }
  
  if (status === 'working') {
    return type === 'civil' ? ZONES.court : ZONES.training
  } else if (status === 'meeting') {
    return ZONES.study
  } else {
    return ZONES.quarters
  }
}

// 基于 ID 的伪随机数
function getStableRandom(id, index = 0) {
  const hash = id.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0)
  const seed = hash + index * 997
  return ((seed * 9301 + 49297) % 233280) / 233280
}

// 生成稳定的统计数据
function generateStableStats(officialId) {
  return {
    tasksCompleted: Math.floor(getStableRandom(officialId, 1) * 20) + 10,
    codeCommits: Math.floor(getStableRandom(officialId, 2) * 50) + 20,
    collaborations: Math.floor(getStableRandom(officialId, 3) * 15) + 5,
    efficiency: Math.floor(getStableRandom(officialId, 4) * 20) + 80
  }
}

// 生成稳定的任务进度
function generateStableTasks(officialId, taskName) {
  return [
    { 
      name: taskName || '暂无任务', 
      progress: Math.floor(getStableRandom(officialId, 5) * 40) + 60, 
      priority: getStableRandom(officialId, 6) > 0.7 ? 'high' : 'normal' 
    },
    { 
      name: '本周目标完成度', 
      progress: Math.floor(getStableRandom(officialId, 7) * 30) + 70, 
      priority: 'high' 
    },
  ]
}

// 在区域内随机位置
function getRandomPosInZone(zone) {
  const margin = 1.5
  return {
    x: zone.x + margin + Math.random() * (zone.w - margin * 2),
    y: zone.y + margin + Math.random() * (zone.h - margin * 2),
  }
}

// 检查两个角色是否靠近
function areCharactersNear(char1, char2, distance = 3) {
  const dx = char1.x - char2.x
  const dy = char1.y - char2.y
  return Math.sqrt(dx * dx + dy * dy) < distance
}

// 任务进度条组件
function TaskProgressBar({ task, progress, priority = 'normal' }) {
  const priorityColors = {
    low: '#60a5fa',
    normal: '#4ade80',
    high: '#facc15',
    urgent: '#f87171'
  }
  const color = priorityColors[priority] || priorityColors.normal
  
  return (
    <div style={{ marginTop: 8 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#a0a0a0', marginBottom: 4 }}>
        <span style={{ color: '#d4a574' }}>{task}</span>
        <span style={{ color }}>{progress}%</span>
      </div>
      <div style={{
        width: '100%',
        height: 6,
        backgroundColor: '#333',
        borderRadius: 3,
        overflow: 'hidden',
        border: '1px solid #555'
      }}>
        <div style={{
          width: `${progress}%`,
          height: '100%',
          backgroundColor: color,
          borderRadius: 3,
          transition: 'width 0.3s ease',
          boxShadow: `0 0 8px ${color}50`
        }} />
      </div>
    </div>
  )
}

// 统计项组件
function StatItem({ label, value, unit }) {
  return (
    <div style={{ textAlign: 'center', padding: '6px 0', background: 'rgba(255,255,255,0.05)', borderRadius: 4 }}>
      <div style={{ color: '#FFD700', fontSize: 16, fontWeight: 'bold' }}>{value}{unit}</div>
      <div style={{ color: '#8b7355', fontSize: 10 }}>{label}</div>
    </div>
  )
}

// 消息对话框组件
function MessageDialog({ official, onClose, onSendMessage, messages }) {
  const [inputMessage, setInputMessage] = useState('')
  
  const handleSend = () => {
    if (inputMessage.trim()) {
      onSendMessage(inputMessage.trim())
      setInputMessage('')
    }
  }
  
  return (
    <>
      <div onClick={onClose} style={{
        position: 'fixed',
        top: 0, left: 0, right: 0, bottom: 0,
        backgroundColor: 'rgba(0,0,0,0.7)',
        zIndex: 210,
      }} />
      
      <div style={{
        position: 'fixed',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        width: 380,
        background: 'linear-gradient(180deg, #2a1810 0%, #1a0f0a 100%)',
        border: '3px solid #8b7355',
        borderRadius: 12,
        padding: 20,
        zIndex: 211,
        boxShadow: '0 0 40px rgba(0,0,0,0.8)',
      }}>
        <button onClick={onClose} style={{
          position: 'absolute',
          top: 10, right: 10,
          background: 'transparent',
          border: '1px solid #8b7355',
          borderRadius: 4,
          color: '#8b7355',
          width: 28, height: 28,
          cursor: 'pointer',
          fontSize: 16,
        }}>×</button>
        
        <h3 style={{ color: '#FFD700', margin: '0 0 16px', fontSize: 18 }}>
          💬 与 {official.name} 对话
        </h3>
        
        {/* 消息历史 */}
        <div style={{
          height: 200,
          background: 'rgba(0,0,0,0.3)',
          borderRadius: 8,
          padding: 12,
          overflowY: 'auto',
          marginBottom: 12,
          border: '1px solid #3d2817',
        }}>
          {messages.length === 0 ? (
            <div style={{ color: '#666', textAlign: 'center', paddingTop: 80 }}>
              暂无消息，开始对话吧
            </div>
          ) : (
            messages.map((msg, i) => (
              <div key={i} style={{
                marginBottom: 10,
                textAlign: msg.from === 'me' ? 'right' : 'left',
              }}>
                {/* 显示发送者标签 */}
                <div style={{
                  fontSize: 10,
                  color: msg.from === 'me' ? '#4ade80' : '#FFD700',
                  marginBottom: 2,
                  paddingLeft: msg.from === 'me' ? 0 : 4,
                  paddingRight: msg.from === 'me' ? 4 : 0,
                }}>
                  {msg.from === 'me' ? '我' : official.name}
                </div>
                <div style={{
                  display: 'inline-block',
                  maxWidth: '80%',
                  padding: '8px 12px',
                  borderRadius: 12,
                  background: msg.from === 'me' ? '#2d5a3d' : '#3d2817',
                  color: '#fff',
                  fontSize: 12,
                  wordBreak: 'break-word',
                  opacity: msg.status === 'sending' ? 0.7 : 1,
                  border: msg.from === 'agent' ? '1px solid #FFD700' : 'none',
                }}>
                  {msg.text}
                  {msg.status === 'sending' && <span style={{ marginLeft: 6 }}>⏳</span>}
                  {msg.status === 'failed' && <span style={{ marginLeft: 6 }}>❌</span>}
                </div>
                <div style={{
                  fontSize: 10,
                  color: msg.status === 'failed' ? '#f87171' : '#666',
                  marginTop: 2,
                }}>
                  {msg.time}
                  {msg.status === 'sent' && msg.from === 'me' && <span style={{ marginLeft: 4 }}>✓</span>}
                  {msg.status === 'failed' && <span style={{ marginLeft: 4 }}>(发送失败)</span>}
                </div>
              </div>
            ))
          )}
        </div>
        
        {/* 输入框 */}
        <div style={{ display: 'flex', gap: 8 }}>
          <input
            type="text"
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && handleSend()}
            placeholder="输入消息..."
            style={{
              flex: 1,
              padding: '10px 12px',
              background: '#1a0f0a',
              border: '1px solid #8b7355',
              borderRadius: 6,
              color: '#fff',
              fontSize: 13,
              outline: 'none',
            }}
          />
          <button
            onClick={handleSend}
            style={{
              padding: '10px 16px',
              background: '#8b4513',
              border: 'none',
              borderRadius: 6,
              color: '#fff',
              fontSize: 13,
              cursor: 'pointer',
            }}
          >
            发送
          </button>
        </div>
      </div>
    </>
  )
}

// 任务分配对话框
function TaskAssignDialog({ official, onClose, onAssignTask }) {
  const [selectedTask, setSelectedTask] = useState(null)
  
  return (
    <>
      <div onClick={onClose} style={{
        position: 'fixed',
        top: 0, left: 0, right: 0, bottom: 0,
        backgroundColor: 'rgba(0,0,0,0.7)',
        zIndex: 210,
      }} />
      
      <div style={{
        position: 'fixed',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        width: 400,
        maxHeight: '80vh',
        background: 'linear-gradient(180deg, #2a1810 0%, #1a0f0a 100%)',
        border: '3px solid #8b7355',
        borderRadius: 12,
        padding: 20,
        zIndex: 211,
        boxShadow: '0 0 40px rgba(0,0,0,0.8)',
        display: 'flex',
        flexDirection: 'column',
      }}>
        <button onClick={onClose} style={{
          position: 'absolute',
          top: 10, right: 10,
          background: 'transparent',
          border: '1px solid #8b7355',
          borderRadius: 4,
          color: '#8b7355',
          width: 28, height: 28,
          cursor: 'pointer',
          fontSize: 16,
        }}>×</button>
        
        <h3 style={{ color: '#FFD700', margin: '0 0 16px', fontSize: 18 }}>
          📋 分配任务给 {official.name}
        </h3>
        
        <div style={{
          flex: 1,
          overflowY: 'auto',
          marginBottom: 16,
        }}>
          {UNASSIGNED_TASKS.map((task) => {
            const priority = PRIORITY_CONFIG[task.priority]
            return (
              <div
                key={task.id}
                onClick={() => setSelectedTask(task)}
                style={{
                  padding: 12,
                  marginBottom: 8,
                  background: selectedTask?.id === task.id ? '#2a1810' : 'rgba(0,0,0,0.2)',
                  border: selectedTask?.id === task.id ? '2px solid #FFD700' : '1px solid #3d2817',
                  borderRadius: 8,
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ color: '#d4a574', fontSize: 14, fontWeight: 'bold' }}>{task.name}</span>
                  <span style={{
                    padding: '2px 8px',
                    borderRadius: 4,
                    fontSize: 10,
                    background: priority.bg,
                    color: priority.color,
                  }}>{priority.label}</span>
                </div>
                <div style={{ color: '#8b7355', fontSize: 11, marginTop: 4 }}>{task.description}</div>
                <div style={{ color: '#666', fontSize: 10, marginTop: 4 }}>截止: {task.deadline}</div>
              </div>
            )
          })}
        </div>
        
        <button
          onClick={() => {
            if (selectedTask) {
              onAssignTask(selectedTask)
              onClose()
            }
          }}
          disabled={!selectedTask}
          style={{
            padding: '12px',
            background: selectedTask ? '#2d5a3d' : '#333',
            border: 'none',
            borderRadius: 6,
            color: selectedTask ? '#fff' : '#666',
            fontSize: 14,
            cursor: selectedTask ? 'pointer' : 'not-allowed',
          }}
        >
          {selectedTask ? `分配任务: ${selectedTask.name}` : '请选择任务'}
        </button>
      </div>
    </>
  )
}

// 官员详情面板组件
function OfficialDetailPanel({ official, onClose, allOfficials, onSendMessageClick, onAssignTaskClick }) {
  if (!official) return null
  
  const role = ROLE_MAP[official.id]
  const status = STATUS_CONFIG[official.status]
  const partner = official.isInteracting ? allOfficials.find(c => c.id === official.interactingWith) : null
  const officialType = CIVIL_MILITARY_MAP[official.id] || 'civil'
  
  const tasks = useMemo(() => generateStableTasks(official.id, official.task), [official.id, official.task])
  const stats = useMemo(() => generateStableStats(official.id), [official.id])
  
  return (
    <>
      <div onClick={onClose} style={{
        position: 'fixed',
        top: 0, left: 0, right: 0, bottom: 0,
        backgroundColor: 'rgba(0,0,0,0.7)',
        zIndex: 200,
      }} />
      
      <div style={{
        position: 'fixed',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        width: 360,
        background: 'linear-gradient(180deg, #2a1810 0%, #1a0f0a 100%)',
        border: '3px solid #8b7355',
        borderRadius: 12,
        padding: 20,
        zIndex: 201,
        boxShadow: '0 0 40px rgba(0,0,0,0.8), 0 0 20px rgba(255,215,0,0.2)',
        animation: 'panelIn 0.3s ease-out'
      }}>
        <button onClick={onClose} style={{
          position: 'absolute',
          top: 10, right: 10,
          background: 'transparent',
          border: '1px solid #8b7355',
          borderRadius: 4,
          color: '#8b7355',
          width: 28, height: 28,
          cursor: 'pointer',
          fontSize: 16,
        }}>×</button>
        
        <div style={{ display: 'flex', gap: 16, marginBottom: 16 }}>
          <div style={{
            width: 80,
            height: 80,
            background: '#1a0f0a',
            border: '2px solid #FFD700',
            borderRadius: 8,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            position: 'relative'
          }}>
            <PixelSprite
              role={role}
              direction="front"
              status={official.status}
              style={{ transform: 'scale(1.5)' }}
            />
            <div style={{
              position: 'absolute',
              bottom: -8,
              background: status.color,
              color: '#000',
              padding: '2px 8px',
              borderRadius: 10,
              fontSize: 10,
              fontWeight: 'bold'
            }}>{status.label}</div>
          </div>
          
          <div style={{ flex: 1 }}>
            <h2 style={{ color: '#FFD700', margin: '0 0 4px', fontSize: 20 }}>{official.name}</h2>
            <div style={{ color: '#8b7355', fontSize: 13, marginBottom: 4 }}>{official.title}</div>
            <div style={{ color: '#a0a0a0', fontSize: 11 }}>{official.role}</div>
            <div style={{ color: '#d4a574', fontSize: 11, marginTop: 4 }}>
              {officialType === 'civil' ? '📜 文臣' : '⚔️ 武将'} · {official.character} {official.emoji}
            </div>
          </div>
        </div>
        
        {partner && (
          <div style={{
            background: 'rgba(255,215,0,0.1)',
            border: '1px solid #FFD700',
            borderRadius: 6,
            padding: 10,
            marginBottom: 16,
            display: 'flex',
            alignItems: 'center',
            gap: 8
          }}>
            <span style={{ fontSize: 16 }}>💬</span>
            <span style={{ color: '#FFD700', fontSize: 12 }}>
              正在与 <strong>{partner.name}</strong> 交谈
            </span>
          </div>
        )}
        
        <div style={{
          background: 'rgba(0,0,0,0.3)',
          borderRadius: 8,
          padding: 12,
          marginBottom: 16
        }}>
          <h3 style={{ color: '#FFD700', margin: '0 0 12px', fontSize: 14, borderBottom: '1px solid #8b7355', paddingBottom: 6 }}>
            📋 当前任务
          </h3>
          {tasks.map((task, i) => (
            <TaskProgressBar key={i} task={task.name} progress={task.progress} priority={task.priority} />
          ))}
        </div>
        
        <div style={{
          background: 'rgba(0,0,0,0.3)',
          borderRadius: 8,
          padding: 12,
          marginBottom: 16
        }}>
          <h3 style={{ color: '#FFD700', margin: '0 0 12px', fontSize: 14, borderBottom: '1px solid #8b7355', paddingBottom: 6 }}>
            📊 本周统计
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <StatItem label="完成任务" value={stats.tasksCompleted} unit="个" />
            <StatItem label="代码提交" value={stats.codeCommits} unit="次" />
            <StatItem label="协作次数" value={stats.collaborations} unit="次" />
            <StatItem label="工作效率" value={stats.efficiency} unit="%" />
          </div>
        </div>
        
        {official.history && official.history.length > 0 && (
          <div style={{
            background: 'rgba(0,0,0,0.3)',
            borderRadius: 8,
            padding: 12
          }}>
            <h3 style={{ color: '#FFD700', margin: '0 0 12px', fontSize: 14, borderBottom: '1px solid #8b7355', paddingBottom: 6 }}>
              📜 近期记录
            </h3>
            <div style={{ maxHeight: 100, overflowY: 'auto' }}>
              {official.history.slice().reverse().map((item, i) => (
                <div key={i} style={{
                  color: '#8b7355',
                  fontSize: 11,
                  padding: '4px 0',
                  borderBottom: i < official.history.length - 1 ? '1px dotted #333' : 'none'
                }}>
                  • {item}
                </div>
              ))}
            </div>
          </div>
        )}
        
        <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
          <button onClick={onSendMessageClick} style={{
            flex: 1,
            padding: '8px 12px',
            background: '#8b4513',
            border: 'none',
            borderRadius: 6,
            color: '#fff',
            fontSize: 12,
            cursor: 'pointer'
          }}>💬 发送消息</button>
          <button onClick={onAssignTaskClick} style={{
            flex: 1,
            padding: '8px 12px',
            background: '#2d5a3d',
            border: 'none',
            borderRadius: 6,
            color: '#fff',
            fontSize: 12,
            cursor: 'pointer'
          }}>📋 分配任务</button>
        </div>
      </div>
      
      <style>{`
        @keyframes panelIn {
          0% { transform: translate(-50%, -50%) scale(0.8); opacity: 0; }
          100% { transform: translate(-50%, -50%) scale(1); opacity: 1; }
        }
      `}</style>
    </>
  )
}

// 光源组件
function LightSource({ type, x, y, intensity }) {
  if (intensity <= 0) return null
  
  const lightConfigs = {
    candle: { 
      color: '#FFD700', 
      glow: '#FFA500', 
      coreRadius: 60,
      midRadius: 100,
      outerRadius: 160,
      coreOpacity: 0.7,
      midOpacity: 0.4,
      outerOpacity: 0.15,
    },
    lantern: { 
      color: '#FFA500', 
      glow: '#FF8C00', 
      coreRadius: 70,
      midRadius: 120,
      outerRadius: 180,
      coreOpacity: 0.75,
      midOpacity: 0.45,
      outerOpacity: 0.18,
    },
    torch: { 
      color: '#FF6347', 
      glow: '#FF4500', 
      coreRadius: 80,
      midRadius: 130,
      outerRadius: 200,
      coreOpacity: 0.8,
      midOpacity: 0.5,
      outerOpacity: 0.2,
    },
    brazier: { 
      color: '#FF4500', 
      glow: '#FF6347', 
      coreRadius: 100,
      midRadius: 160,
      outerRadius: 240,
      coreOpacity: 0.85,
      midOpacity: 0.55,
      outerOpacity: 0.22,
    },
  }
  
  const config = lightConfigs[type] || lightConfigs.candle
  const globalIntensity = Math.max(0.4, intensity)
  
  const coreR = config.coreRadius * (0.9 + globalIntensity * 0.2)
  const midR = config.midRadius * (0.9 + globalIntensity * 0.2)
  const outerR = config.outerRadius * (0.9 + globalIntensity * 0.2)
  
  const coreOp = config.coreOpacity * globalIntensity
  const midOp = config.midOpacity * globalIntensity
  const outerOp = config.outerOpacity * globalIntensity
  
  const createGlowStyle = (radius, opacity, color) => ({
    position: 'absolute',
    left: x * TILE_SIZE + TILE_SIZE/2 - radius,
    top: y * TILE_SIZE + TILE_SIZE/2 - radius,
    width: radius * 2,
    height: radius * 2,
    borderRadius: '50%',
    background: `radial-gradient(circle, ${color}${Math.floor(opacity * 255).toString(16).padStart(2, '0')} 0%, transparent 70%)`,
    pointerEvents: 'none',
    mixBlendMode: 'screen',
  })
  
  return (
    <>
      <div style={{...createGlowStyle(outerR, outerOp, config.color), zIndex: 12}} />
      <div style={{...createGlowStyle(midR, midOp, config.glow), zIndex: 13}} />
      <div style={{...createGlowStyle(coreR, coreOp, config.glow), zIndex: 14, boxShadow: `0 0 ${40 * globalIntensity}px ${20 * globalIntensity}px ${config.glow}40`}} />
      
      <div style={{
        position: 'absolute',
        left: x * TILE_SIZE + (TILE_SIZE - 20) / 2,
        top: y * TILE_SIZE + (TILE_SIZE - 20) / 2,
        width: 20, height: 20,
        zIndex: 16,
      }}>
        {type === 'candle' && (
          <>
            <div style={{ width: 12, height: 20, background: '#8B7355', borderRadius: 2, margin: '0 auto' }} />
            <div style={{
              width: 10, height: 12,
              background: 'radial-gradient(circle at 30% 30%, #FFF8DC, #FFD700)',
              borderRadius: '50%',
              margin: '-18px auto 0',
              boxShadow: `0 0 ${25 * globalIntensity}px ${15 * globalIntensity}px #FFA500, 0 0 ${50 * globalIntensity}px ${25 * globalIntensity}px #FF8C0060`,
              animation: 'flicker 0.5s infinite alternate',
              opacity: globalIntensity,
            }} />
          </>
        )}
        {type === 'lantern' && (
          <>
            <div style={{ width: 18, height: 22, background: '#8B4513', borderRadius: 4, margin: '0 auto', border: '2px solid #DAA520' }} />
            <div style={{
              position: 'absolute', top: 3, left: 5,
              width: 14, height: 16,
              background: 'radial-gradient(circle at 40% 40%, #FFEB3B, #FFA500)',
              borderRadius: 2,
              boxShadow: `0 0 ${30 * globalIntensity}px ${18 * globalIntensity}px #FF8C00, 0 0 ${60 * globalIntensity}px ${30 * globalIntensity}px #FFA50050`,
              opacity: globalIntensity,
              animation: 'glow 1.5s infinite alternate',
            }} />
          </>
        )}
        {type === 'torch' && (
          <>
            <div style={{ width: 6, height: 20, background: '#654321', margin: '0 auto', borderRadius: 2 }} />
            <div style={{
              width: 14, height: 20,
              background: 'radial-gradient(circle at 35% 35%, #FFD700, #FF6347, #FF4500)',
              borderRadius: '50% 50% 50% 50% / 60% 60% 40% 40%',
              margin: '-18px auto 0',
              boxShadow: `0 0 ${35 * globalIntensity}px ${20 * globalIntensity}px #FF6347, 0 0 ${70 * globalIntensity}px ${35 * globalIntensity}px #FF450060, 0 -8px ${15 * globalIntensity}px #FFD700`,
              animation: 'flame 0.25s infinite alternate',
              opacity: globalIntensity,
            }} />
          </>
        )}
        {type === 'brazier' && (
          <>
            <div style={{ width: 28, height: 18, background: '#4a3728', borderRadius: '50%', margin: '4px auto 0', border: '3px solid #654321' }} />
            <div style={{
              width: 22, height: 16,
              background: 'radial-gradient(circle at 40% 35%, #FFEB3B, #FF6347, #FF4500, #8B0000)',
              borderRadius: '50%',
              margin: '-18px auto 0',
              boxShadow: `0 0 ${45 * globalIntensity}px ${25 * globalIntensity}px #FF4500, 0 0 ${90 * globalIntensity}px ${45 * globalIntensity}px #FF634760, 0 -10px ${20 * globalIntensity}px #FF6347`,
              animation: 'flame 0.35s infinite alternate',
              opacity: globalIntensity,
            }} />
          </>
        )}
      </div>
    </>
  )
}

// 地砖组件
function FloorTile({ x, y, color, isBorder }) {
  const shade = isBorder ? -40 : ((x + y) % 2 === 0 ? -10 : 0)
  const adjustColor = (hex, amt) => {
    const num = parseInt(hex.replace('#', ''), 16)
    const r = Math.max(0, Math.min(255, (num >> 16) + amt))
    const g = Math.max(0, Math.min(255, ((num >> 8) & 0x00FF) + amt))
    const b = Math.max(0, Math.min(255, (num & 0x0000FF) + amt))
    return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`
  }
  
  return (
    <div style={{
      position: 'absolute',
      left: x * TILE_SIZE,
      top: y * TILE_SIZE,
      width: TILE_SIZE,
      height: TILE_SIZE,
      backgroundColor: adjustColor(color, shade),
      border: isBorder ? '2px solid #3d2817' : '1px solid rgba(0,0,0,0.1)',
    }} />
  )
}

// 场景装饰
function Decoration({ type, x, y }) {
  const renderThrone = () => (
    <div style={{ position: 'absolute', left: x * TILE_SIZE, top: y * TILE_SIZE }}>
      <div style={{ position: 'absolute', width: 120, height: 20, background: '#8B7355', left: 0, top: 100 }} />
      <div style={{ position: 'absolute', width: 80, height: 100, background: '#8B0000', left: 20, top: 0, borderRadius: '40px 40px 0 0' }} />
      <div style={{ position: 'absolute', width: 60, height: 80, background: '#FFD700', left: 30, top: 10, borderRadius: '30px 30px 0 0', opacity: 0.3 }} />
      <div style={{ position: 'absolute', width: 20, height: 30, background: '#FFD700', left: 50, top: 30, borderRadius: '50%' }} />
      <div style={{ position: 'absolute', width: 20, height: 60, background: '#FFD700', left: 10, top: 40, borderRadius: '10px' }} />
      <div style={{ position: 'absolute', width: 20, height: 60, background: '#FFD700', left: 90, top: 40, borderRadius: '10px' }} />
      <div style={{ position: 'absolute', width: 100, height: 30, background: '#8B0000', left: 10, top: 70, border: '3px solid #FFD700' }} />
    </div>
  )
  
  const renderDesk = () => (
    <div style={{ position: 'absolute', left: x * TILE_SIZE, top: y * TILE_SIZE }}>
      <div style={{ width: 140, height: 50, background: '#654321', borderRadius: 4, border: '2px solid #8B4513' }}>
        <div style={{ position: 'absolute', width: 30, height: 20, background: '#F5F5DC', left: 20, top: 10, borderRadius: 2 }} />
        <div style={{ position: 'absolute', width: 15, height: 25, background: '#2F4F4F', left: 100, top: 5 }} />
      </div>
      <div style={{ position: 'absolute', width: 10, height: 30, background: '#654321', left: 10, top: 50 }} />
      <div style={{ position: 'absolute', width: 10, height: 30, background: '#654321', left: 120, top: 50 }} />
    </div>
  )
  
  const renderBookshelf = () => (
    <div style={{ position: 'absolute', left: x * TILE_SIZE, top: y * TILE_SIZE }}>
      <div style={{ width: 50, height: 120, background: '#8B4513', border: '2px solid #654321' }}>
        {[0, 1, 2, 3].map(i => (
          <div key={i} style={{ height: 28, borderBottom: '1px solid #654321', padding: '4px 2px', display: 'flex', gap: 2 }}>
            {Array(4).fill(0).map((_, j) => (
              <div key={j} style={{ width: 8, height: 20, background: ['#228B22', '#1E90FF', '#8B0000', '#DAA520'][j], borderRadius: 1 }} />
            ))}
          </div>
        ))}
      </div>
    </div>
  )
  
  const renderWeaponRack = () => (
    <div style={{ position: 'absolute', left: x * TILE_SIZE, top: y * TILE_SIZE }}>
      <div style={{ width: 60, height: 120, background: '#8B4513', border: '2px solid #654321' }}>
        <div style={{ position: 'absolute', width: 56, height: 4, background: '#C0C0C0', left: 2, top: 30 }} />
        <div style={{ position: 'absolute', width: 56, height: 4, background: '#C0C0C0', left: 2, top: 70 }} />
        {[15, 28, 41].map((left, i) => (
          <div key={i}>
            <div style={{ position: 'absolute', width: 4, height: 50, background: '#C0C0C0', left, top: 30, borderRadius: '2px 2px 0 0' }} />
            <div style={{ position: 'absolute', width: 8, height: 15, background: '#8B4513', left: left - 2, top: 25 }} />
          </div>
        ))}
      </div>
    </div>
  )
  
  const renderBed = () => (
    <div style={{ position: 'absolute', left: x * TILE_SIZE, top: y * TILE_SIZE }}>
      <div style={{ width: 80, height: 120, background: '#8B4513', border: '2px solid #654321', borderRadius: 4 }}>
        <div style={{ position: 'absolute', width: 72, height: 100, background: '#F0E68C', left: 4, top: 15, borderRadius: 4 }} />
        <div style={{ position: 'absolute', width: 50, height: 20, background: '#FFF', left: 15, top: 20, borderRadius: 10 }} />
        <div style={{ position: 'absolute', width: 60, height: 3, background: '#DAA520', left: 10, top: 60, opacity: 0.5 }} />
      </div>
    </div>
  )
  
  const renderPillar = () => (
    <div style={{ position: 'absolute', left: x * TILE_SIZE, top: y * TILE_SIZE }}>
      <div style={{ width: 32, height: 200, background: 'linear-gradient(90deg, #8B7355, #D4A574, #8B7355)', borderRadius: '4px' }}>
        <div style={{ position: 'absolute', width: 36, height: 10, background: '#D4A574', left: -2, top: 0, borderRadius: 2 }} />
        <div style={{ position: 'absolute', width: 36, height: 10, background: '#D4A574', left: -2, bottom: 0, borderRadius: 2 }} />
      </div>
    </div>
  )
  
  const renderTrainingDummy = () => (
    <div style={{ position: 'absolute', left: x * TILE_SIZE, top: y * TILE_SIZE }}>
      <div style={{ width: 30, height: 60, background: '#8B4513', borderRadius: '15px 15px 0 0', position: 'relative' }}>
        <div style={{ position: 'absolute', width: 24, height: 24, background: '#DEB887', left: 3, top: 5, borderRadius: '50%' }} />
        <div style={{ position: 'absolute', width: 40, height: 8, background: '#8B7355', left: -5, top: 30 }} />
      </div>
    </div>
  )
  
  const items = {
    throne: renderThrone,
    desk: renderDesk,
    bookshelf: renderBookshelf,
    weaponRack: renderWeaponRack,
    bed: renderBed,
    pillar: renderPillar,
    dummy: renderTrainingDummy,
  }
  
  const Component = items[type]
  return Component ? <Component /> : null
}

// 任务列表边栏组件
function TaskSidebar({ onAssignTask }) {
  return (
    <div style={{
      width: 280,
      background: '#1a0f0a',
      borderLeft: '2px solid #8b7355',
      padding: 16,
      overflowY: 'auto',
    }}>
      <h3 style={{ 
        color: '#FFD700', 
        borderBottom: '2px solid #8b7355', 
        paddingBottom: 8, 
        margin: '0 0 12px',
        fontSize: 18,
      }}>
        📋 未分配任务
      </h3>
      
      {UNASSIGNED_TASKS.map((task) => {
        const priority = PRIORITY_CONFIG[task.priority]
        return (
          <div
            key={task.id}
            style={{
              padding: 12,
              marginBottom: 10,
              background: 'rgba(0,0,0,0.3)',
              border: '1px solid #3d2817',
              borderRadius: 8,
              cursor: 'pointer',
              transition: 'all 0.2s',
            }}
            onClick={() => onAssignTask && onAssignTask(task)}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <span style={{ color: '#d4a574', fontSize: 13, fontWeight: 'bold' }}>{task.name}</span>
              <span style={{
                padding: '2px 8px',
                borderRadius: 4,
                fontSize: 10,
                background: priority.bg,
                color: priority.color,
              }}>{priority.label}</span>
            </div>
            <div style={{ color: '#8b7355', fontSize: 11, marginBottom: 4 }}>{task.description}</div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: '#666', fontSize: 10 }}>截止: {task.deadline}</span>
              <span style={{ color: '#FFD700', fontSize: 10 }}>点击分配 →</span>
            </div>
          </div>
        )
      })}
    </div>
  )
}

export default function CourtSceneV2({ employees = EMPLOYEES }) {
  // 根据传入的 employees 初始化/更新角色
  const initChars = useMemo(() => {
    return employees.map((emp) => {
      const zone = getSmartTargetZone(emp.status, emp.id, false)
      const pos = getRandomPosInZone(zone)
      return {
        ...emp,
        ...pos,
        direction: ['front', 'back', 'left', 'right'][Math.floor(Math.random() * 4)],
        isMoving: false,
        targetX: null,
        targetY: null,
        isInteracting: false,
        interactingWith: null,
      }
    })
  }, []) // 只在挂载时初始化
  
  const [characters, setCharacters] = useState(initChars)
  
  // 当 employees prop 变化时（如状态更新），同步更新角色状态
  useEffect(() => {
    setCharacters(prev => {
      return prev.map(char => {
        const updatedEmp = employees.find(e => e.id === char.id)
        if (!updatedEmp) return char
        
        // 只更新状态相关字段，保留位置等运行时状态
        return {
          ...char,
          status: updatedEmp.status,
          task: updatedEmp.task,
          startTime: updatedEmp.startTime,
          history: updatedEmp.history,
        }
      })
    })
  }, [employees])
  const [selected, setSelected] = useState(null)
  const [detailOfficial, setDetailOfficial] = useState(null)
  const [reportingOfficial, setReportingOfficial] = useState(null)
  const [lightIntensity, setLightIntensity] = useState(0)
  const [sidebarTab, setSidebarTab] = useState('officials') // 'officials' | 'tasks'
  
  // 消息和任务分配状态
  const [messageDialogOpen, setMessageDialogOpen] = useState(false)
  const [taskDialogOpen, setTaskDialogOpen] = useState(false)
  const [messages, setMessages] = useState({}) // { officialId: [{from, text, time}] }
  
  // 更新光源亮度
  useEffect(() => {
    const updateLights = () => {
      const hour = getBeijingHour()
      const intensity = calculateLightIntensity(hour)
      setLightIntensity(intensity)
    }
    
    updateLights()
    const interval = setInterval(updateLights, 60000)
    return () => clearInterval(interval)
  }, [])
  
  // 智能场景移动逻辑
  useEffect(() => {
    const interval = setInterval(() => {
      setCharacters(prev => {
        let updated = [...prev]
        
        updated = updated.map((char) => {
          const isReporting = reportingOfficial?.id === char.id
          const targetZone = getSmartTargetZone(char.status, char.id, isReporting)
          
          if (char.isMoving && char.targetX !== null) {
            const dx = char.targetX - char.x
            const dy = char.targetY - char.y
            const dist = Math.sqrt(dx * dx + dy * dy)
            
            if (dist < 0.2) {
              return { ...char, isMoving: false, targetX: null, targetY: null }
            }
            
            const speed = 0.08
            let newX = char.x + (dx / dist) * speed
            let newY = char.y + (dy / dist) * speed
            
            const zone = getZoneAt(newX, newY)
            if (!zone) {
              const safePos = getRandomPosInZone(targetZone)
              return { ...char, targetX: safePos.x, targetY: safePos.y }
            }
            
            let newDirection = char.direction
            if (Math.abs(dx) > Math.abs(dy)) {
              newDirection = dx > 0 ? 'right' : 'left'
            } else {
              newDirection = dy > 0 ? 'front' : 'back'
            }
            
            return { ...char, x: newX, y: newY, direction: newDirection }
          }
          
          const currentZone = getZoneAt(char.x, char.y)
          if (Math.random() < 0.3) {
            if (!currentZone || currentZone.key !== targetZone.name) {
              const pos = getRandomPosInZone(targetZone)
              return { ...char, targetX: pos.x, targetY: pos.y, isMoving: true }
            }
          }
          
          return char
        })
        
        updated = updated.map((char, i) => {
          let isInteracting = false
          let interactingWith = null
          
          for (let j = 0; j < updated.length; j++) {
            if (i !== j && areCharactersNear(char, updated[j], 2.5)) {
              isInteracting = true
              interactingWith = updated[j].id
              break
            }
          }
          
          return { ...char, isInteracting, interactingWith }
        })
        
        return updated
      })
    }, 100)
    
    return () => clearInterval(interval)
  }, [reportingOfficial])
  
  useEffect(() => {
    const handleKey = (e) => {
      if (!selected) return
      const speed = 0.3
      const moves = {
        ArrowUp: { dy: -speed, dir: 'back' },
        ArrowDown: { dy: speed, dir: 'front' },
        ArrowLeft: { dx: -speed, dir: 'left' },
        ArrowRight: { dx: speed, dir: 'right' },
        w: { dy: -speed, dir: 'back' },
        s: { dy: speed, dir: 'front' },
        a: { dx: -speed, dir: 'left' },
        d: { dx: speed, dir: 'right' },
      }
      const move = moves[e.key]
      if (!move) return
      
      setCharacters(prev => prev.map(char => {
        if (char.id !== selected.id) return char
        const newX = Math.max(0, Math.min(GRID_W - 1, char.x + (move.dx || 0)))
        const newY = Math.max(0, Math.min(GRID_H - 1, char.y + (move.dy || 0)))
        return { ...char, x: newX, y: newY, direction: move.dir, isMoving: true }
      }))
      
      setTimeout(() => {
        setCharacters(prev => prev.map(char => 
          char.id === selected.id ? { ...char, isMoving: false } : char
        ))
      }, 300)
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [selected])

  // 发送消息
  const handleSendMessage = async (text) => {
    if (!detailOfficial) return
    const now = new Date()
    const timeStr = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`
    const messageId = Date.now()
    
    // 先添加用户消息到本地显示
    setMessages(prev => ({
      ...prev,
      [detailOfficial.id]: [
        ...(prev[detailOfficial.id] || []),
        { from: 'me', text, time: timeStr, status: 'sending', id: messageId }
      ]
    }))
    
    // 发送到后端代理
    try {
      const response = await fetch('/api/send-message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          officialId: detailOfficial.id,
          message: text
        })
      })
      
      const result = await response.json()
      
      if (result.success) {
        // 更新用户消息状态为已发送
        setMessages(prev => ({
          ...prev,
          [detailOfficial.id]: prev[detailOfficial.id].map((msg) => 
            msg.id === messageId
              ? { ...msg, status: 'sent' }
              : msg
          )
        }))
        
        // 如果有回复，添加 agent 回复到对话框
        if (result.reply) {
          const replyTimeStr = `${new Date().getHours().toString().padStart(2, '0')}:${new Date().getMinutes().toString().padStart(2, '0')}`
          setMessages(prev => ({
            ...prev,
            [detailOfficial.id]: [
              ...(prev[detailOfficial.id] || []),
              { from: 'agent', text: result.reply, time: replyTimeStr, status: 'received' }
            ]
          }))
        }
      } else {
        // 标记为失败
        setMessages(prev => ({
          ...prev,
          [detailOfficial.id]: prev[detailOfficial.id].map((msg) => 
            msg.id === messageId
              ? { ...msg, status: 'failed', error: result.error }
              : msg
          )
        }))
        alert(`发送失败: ${result.error || '未知错误'}`)
      }
    } catch (err) {
      console.error('发送消息失败:', err)
      // 标记为失败
      setMessages(prev => ({
        ...prev,
        [detailOfficial.id]: prev[detailOfficial.id].map((msg) => 
          msg.id === messageId
            ? { ...msg, status: 'failed', error: err.message }
            : msg
        )
      }))
      alert(`发送失败: ${err.message}`)
    }
  }
  
  // 分配任务
  const handleAssignTask = (task) => {
    if (!detailOfficial) return
    
    // 更新官员的任务
    setCharacters(prev => prev.map(char => {
      if (char.id !== detailOfficial.id) return char
      return {
        ...char,
        task: task.name,
        status: 'working',
        history: [...char.history, `接受任务: ${task.name}`]
      }
    }))
    
    // 关闭对话框
    setTaskDialogOpen(false)
    setDetailOfficial(null)
    setReportingOfficial(null)
  }

  const decorations = [
    { type: 'throne', x: 6, y: 2 },
    { type: 'desk', x: 4, y: 6 },
    { type: 'pillar', x: 1, y: 1 },
    { type: 'pillar', x: 14, y: 1 },
    { type: 'bookshelf', x: 18, y: 1 },
    { type: 'bookshelf', x: 30, y: 1 },
    { type: 'weaponRack', x: 2, y: 12 },
    { type: 'weaponRack', x: 12, y: 12 },
    { type: 'dummy', x: 7, y: 15 },
    { type: 'bed', x: 20, y: 13 },
    { type: 'bed', x: 28, y: 13 },
  ]

  return (
    <div style={{ display: 'flex', height: '100vh', background: '#0d0806' }}>
      <div style={{ flex: 1, position: 'relative', overflow: 'hidden' }}>
        <DayNightCycle>
          <div style={{ 
            position: 'absolute',
            width: GRID_W * TILE_SIZE,
            height: GRID_H * TILE_SIZE,
          }}>
            {/* 地砖和区域 */}
            {Object.entries(ZONES).map(([key, zone]) => (
              <div key={key}>
                <div style={{
                  position: 'absolute',
                  left: zone.x * TILE_SIZE - 5,
                  top: zone.y * TILE_SIZE - 5,
                  width: zone.w * TILE_SIZE + 10,
                  height: zone.h * TILE_SIZE + 10,
                  background: '#2a1810',
                  border: '3px solid #8b7355',
                  borderRadius: 8,
                }} />
                <div style={{
                  position: 'absolute',
                  left: zone.x * TILE_SIZE + 10,
                  top: zone.y * TILE_SIZE + 5,
                  color: '#d4a574',
                  fontSize: 16,
                  fontWeight: 'bold',
                  textShadow: '2px 2px 4px rgba(0,0,0,0.8)',
                  zIndex: 5,
                }}>{zone.name}</div>
                {Array.from({ length: zone.h }, (_, y) =>
                  Array.from({ length: zone.w }, (_, x) => (
                    <FloorTile
                      key={`${key}-${x}-${y}`}
                      x={zone.x + x}
                      y={zone.y + y}
                      color={zone.color}
                      isBorder={x === 0 || x === zone.w - 1 || y === 0 || y === zone.h - 1}
                    />
                  ))
                )}
              </div>
            ))}
            
            {/* 装饰物 */}
            {decorations.map((item, i) => (
              <Decoration key={i} {...item} />
            ))}
            
            {/* 光源 */}
            {LIGHT_SOURCES.map((light, i) => (
              <LightSource 
                key={i} 
                type={light.type} 
                x={light.x} 
                y={light.y} 
                intensity={lightIntensity}
              />
            ))}
            
            {/* 人物 */}
            {characters.map(char => {
              const role = ROLE_MAP[char.id]
              const isSelected = selected?.id === char.id
              const isReporting = reportingOfficial?.id === char.id
              
              return (
                <div
                  key={char.id}
                  style={{
                    position: 'absolute',
                    left: char.x * TILE_SIZE,
                    top: char.y * TILE_SIZE,
                    width: TILE_SIZE,
                    height: TILE_SIZE,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'flex-end',
                    zIndex: isSelected ? 30 : 20,
                    filter: isSelected ? 'drop-shadow(0 0 10px #FFD700)' : isReporting ? 'drop-shadow(0 0 8px #4ade80)' : 'none',
                  }}
                >
                  <div style={{
                    fontSize: 10,
                    color: isReporting ? '#4ade80' : '#FFD700',
                    marginBottom: 4,
                    background: 'rgba(0,0,0,0.8)',
                    padding: '2px 6px',
                    borderRadius: 4,
                    whiteSpace: 'nowrap',
                    fontWeight: isSelected ? 'bold' : 'normal',
                    border: isSelected ? '1px solid #FFD700' : isReporting ? '1px solid #4ade80' : 'none',
                    zIndex: 25,
                    position: 'relative',
                  }}>
                    {char.name}
                    {isReporting && <span style={{ marginLeft: 4 }}>📋</span>}
                  </div>
                  
                  <PixelSprite
                    role={role}
                    direction={char.direction}
                    isMoving={char.isMoving}
                    isWorking={char.status === 'working'}
                    status={char.status}
                    onClick={() => {
                      setSelected(char)
                      setDetailOfficial(char)
                      setReportingOfficial(char)
                    }}
                    style={{
                      transform: isSelected ? 'scale(1.1)' : 'scale(1)',
                      transition: 'transform 0.2s ease',
                      zIndex: 22,
                      position: 'relative',
                    }}
                  />
                  
                  {char.isInteracting && (
                    <div style={{
                      position: 'absolute',
                      top: -10,
                      background: '#FFD700',
                      color: '#000',
                      padding: '2px 6px',
                      borderRadius: 10,
                      fontSize: 10,
                      animation: 'float 1s infinite',
                      zIndex: 26,
                    }}>💬</div>
                  )}
                </div>
              )
            })}
          </div>
        </DayNightCycle>
        
        {/* 操作提示 */}
        <div style={{
          position: 'absolute',
          bottom: 10,
          left: 10,
          color: '#d4a574',
          fontSize: 12,
          background: 'rgba(0,0,0,0.8)',
          padding: '10px 14px',
          borderRadius: 4,
          border: '1px solid #8b7355',
          zIndex: 102,
        }}>
          {selected ? `控制: ${selected.name} (WASD/方向键移动)` : '点击官员选择控制'}
          {reportingOfficial && (
            <div style={{ color: '#4ade80', marginTop: 4 }}>
              📋 {reportingOfficial.name} 正在汇报中...
            </div>
          )}
          {lightIntensity > 0 && (
            <div style={{ color: '#FFA500', marginTop: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
              <span>🔥</span>
              <span>夜间光源: {Math.round(lightIntensity * 100)}%</span>
              <span>({LIGHT_SOURCES.length} 处照明)</span>
            </div>
          )}
        </div>
      </div>
      
      {/* 边栏标签切换 */}
      <div style={{
        width: 280,
        background: '#1a0f0a',
        borderLeft: '2px solid #8b7355',
        display: 'flex',
        flexDirection: 'column',
      }}>
        {/* 标签页头 */}
        <div style={{
          display: 'flex',
          borderBottom: '2px solid #8b7355',
        }}>
          <button
            onClick={() => setSidebarTab('officials')}
            style={{
              flex: 1,
              padding: '12px 8px',
              background: sidebarTab === 'officials' ? '#2a1810' : '#1a0f0a',
              border: 'none',
              borderBottom: sidebarTab === 'officials' ? '3px solid #FFD700' : '3px solid transparent',
              color: sidebarTab === 'officials' ? '#FFD700' : '#8b7355',
              fontSize: 13,
              cursor: 'pointer',
              fontWeight: sidebarTab === 'officials' ? 'bold' : 'normal',
            }}
          >
            👥 百官
          </button>
          <button
            onClick={() => setSidebarTab('tasks')}
            style={{
              flex: 1,
              padding: '12px 8px',
              background: sidebarTab === 'tasks' ? '#2a1810' : '#1a0f0a',
              border: 'none',
              borderBottom: sidebarTab === 'tasks' ? '3px solid #FFD700' : '3px solid transparent',
              color: sidebarTab === 'tasks' ? '#FFD700' : '#8b7355',
              fontSize: 13,
              cursor: 'pointer',
              fontWeight: sidebarTab === 'tasks' ? 'bold' : 'normal',
            }}
          >
            📋 任务 ({UNASSIGNED_TASKS.length})
          </button>
        </div>
        
        {/* 边栏内容 */}
        <div style={{ flex: 1, overflow: 'hidden' }}>
          {sidebarTab === 'officials' ? (
            <div style={{ height: '100%', overflowY: 'auto', padding: 16 }}>
              {characters.map(char => {
                const role = ROLE_MAP[char.id]
                const status = STATUS_CONFIG[char.status]
                const zone = getZoneAt(char.x, char.y)
                const isSelected = selected?.id === char.id
                const isReporting = reportingOfficial?.id === char.id
                const officialType = CIVIL_MILITARY_MAP[char.id] || 'civil'
                
                return (
                  <div
                    key={char.id}
                    onClick={() => {
                      setSelected(char)
                      setDetailOfficial(char)
                      setReportingOfficial(char)
                    }}
                    style={{
                      padding: 10,
                      marginBottom: 8,
                      background: isSelected ? '#2a1810' : 'rgba(42,24,16,0.5)',
                      borderRadius: 6,
                      cursor: 'pointer',
                      border: isSelected ? '2px solid #FFD700' : isReporting ? '2px solid #4ade80' : '1px solid #8b7355',
                      transition: 'all 0.2s ease',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <PixelSprite
                        role={role}
                        direction="front"
                        status={char.status}
                        style={{ transform: 'scale(0.5)', transformOrigin: 'left top' }}
                      />
                      <div style={{ flex: 1, minWidth: 0, marginLeft: 20 }}>
                        <div style={{ color: '#FFD700', fontSize: 14, fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: 4 }}>
                          {char.name}
                          {isReporting && <span style={{ fontSize: 10, color: '#4ade80' }}>📋汇报</span>}
                        </div>
                        <div style={{ color: '#8b7355', fontSize: 10 }}>{char.title}</div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 2 }}>
                          <span style={{ color: status.color, fontSize: 10 }}>● {status.label}</span>
                          <span style={{ color: '#666', fontSize: 9 }}>
                            {officialType === 'civil' ? '📜文' : '⚔️武'}
                          </span>
                        </div>
                        <div style={{ color: '#666', fontSize: 9, marginTop: 2 }}>
                          📍 {zone?.name || '走廊'}
                        </div>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          ) : (
            <TaskSidebar onAssignTask={(task) => {
              // 如果选中了官员，直接分配
              if (selected) {
                handleAssignTask(task)
              } else {
                alert('请先点击选择一个官员，再分配任务')
              }
            }} />
          )}
        </div>
      </div>
      
      {/* 详情面板 */}
      {detailOfficial && (
        <OfficialDetailPanel
          official={detailOfficial}
          onClose={() => {
            setDetailOfficial(null)
            setReportingOfficial(null)
          }}
          allOfficials={characters}
          onSendMessageClick={() => setMessageDialogOpen(true)}
          onAssignTaskClick={() => setTaskDialogOpen(true)}
        />
      )}
      
      {/* 消息对话框 */}
      {messageDialogOpen && detailOfficial && (
        <MessageDialog
          official={detailOfficial}
          onClose={() => setMessageDialogOpen(false)}
          onSendMessage={handleSendMessage}
          messages={messages[detailOfficial.id] || []}
        />
      )}
      
      {/* 任务分配对话框 */}
      {taskDialogOpen && detailOfficial && (
        <TaskAssignDialog
          official={detailOfficial}
          onClose={() => setTaskDialogOpen(false)}
          onAssignTask={handleAssignTask}
        />
      )}

      {/* CSS动画 */}
      <style>{`
        @keyframes flicker {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.8; transform: scale(0.95); }
        }
        @keyframes float {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-3px); }
        }
        @keyframes glow {
          0%, 100% { box-shadow: 0 0 15px 5px rgba(255, 99, 71, 0.6); }
          50% { box-shadow: 0 0 25px 10px rgba(255, 99, 71, 0.8); }
        }
        @keyframes flame {
          0% { transform: scale(1) rotate(-2deg); }
          100% { transform: scale(1.1) rotate(2deg); }
        }
      `}</style>
    </div>
  )
}
