import { STATUS_CONFIG } from '../data'

// 格式化持续时间
function elapsed(startTime) {
  if (!startTime) return '—'
  const mins = Math.floor((Date.now() - startTime) / 60000)
  if (mins < 60) return `${mins} 分钟`
  return `${Math.floor(mins / 60)} 小时 ${mins % 60} 分钟`
}

export default function LeftPanel({ employees, selected, onSelect, currentTime }) {
  const online = employees.filter(e => e.status !== 'offline').length
  const working = employees.filter(e => e.status === 'working').length
  const meeting = employees.filter(e => e.status === 'meeting').length
  const idle = employees.filter(e => e.status === 'idle').length

  // 模拟动态数据
  const activities = [
    { time: '14:32', name: '小帅', action: '批阅奏折', status: 'working' },
    { time: '14:28', name: '翰林', action: '入御书房议事', status: 'meeting' },
    { time: '14:25', name: '工部', action: '呈递设计图纸', status: 'working' },
    { time: '14:20', name: '兵尚', action: '演武场操练', status: 'working' },
    { time: '14:15', name: '御史', action: '巡察完毕', status: 'idle' },
    { time: '14:10', name: '礼部', action: '礼仪演练', status: 'meeting' },
    { time: '14:05', name: '兵侍', action: '候命', status: 'working' },
  ]

  return (
    <div style={{
      width: 280,
      minWidth: 280,
      backgroundColor: '#0d1117',
      borderRight: '2px solid #1a1a1a',
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden',
    }}>
      {/* 面板标题 */}
      <div style={{
        padding: '16px',
        borderBottom: '1px solid #1a1a1a',
        backgroundColor: '#0a0a0a',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: '1.2rem' }}>📜</span>
          <span style={{
            color: '#ffd700',
            fontSize: '0.85rem',
            fontWeight: 'bold',
            letterSpacing: '0.15em',
          }}>圣谕面板</span>
        </div>
      </div>

      {/* 模块一：团队状态概览 */}
      <div style={{ padding: '16px', borderBottom: '1px solid #1a1a1a' }}>
        <div style={{
          fontSize: '0.7rem',
          color: '#666',
          marginBottom: 12,
          letterSpacing: '0.1em',
        }}>▸ 朝堂统计</div>
        
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <StatBox label="当值" value={working} color="#4ade80" />
          <StatBox label="议事" value={meeting} color="#facc15" />
          <StatBox label="待命" value={idle} color="#60a5fa" />
          <StatBox label="告假" value={employees.length - online} color="#6b7280" />
        </div>
      </div>

      {/* 模块二：臣僚详情（选中时） */}
      <div style={{ 
        flex: 1, 
        overflow: 'auto',
        borderBottom: '1px solid #1a1a1a',
      }}>
        {selected ? (
          <div style={{ padding: '16px' }}>
            <div style={{
              fontSize: '0.7rem',
              color: '#666',
              marginBottom: 12,
              letterSpacing: '0.1em',
            }}>▸ 臣僚详情</div>

            {/* 头像区 */}
            <div style={{
              textAlign: 'center',
              padding: '16px',
              backgroundColor: '#111',
              border: `2px solid ${selected.color}44`,
              marginBottom: 12,
            }}>
              <div style={{ fontSize: '3rem', marginBottom: 8 }}>{selected.emoji}</div>
              <div style={{
                color: selected.color,
                fontSize: '1rem',
                fontWeight: 'bold',
                letterSpacing: '0.1em',
              }}>{selected.name}</div>
              <div style={{
                color: '#666',
                fontSize: '0.7rem',
                marginTop: 4,
              }}>{selected.title}</div>
            </div>

            {/* 状态 */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '8px 12px',
              backgroundColor: STATUS_CONFIG[selected.status].bg,
              border: `1px solid ${selected.color}44`,
              marginBottom: 12,
            }}>
              <div style={{
                width: 8,
                height: 8,
                backgroundColor: selected.color,
              }} />
              <span style={{
                color: selected.color,
                fontSize: '0.75rem',
                letterSpacing: '0.08em',
              }}>{STATUS_CONFIG[selected.status].label}</span>
              <span style={{ marginLeft: 'auto', color: '#666', fontSize: '0.65rem' }}>
                {elapsed(selected.startTime)}
              </span>
            </div>

            {/* 当前政务 */}
            <div style={{ marginBottom: 16 }}>
              <div style={{
                fontSize: '0.65rem',
                color: '#555',
                marginBottom: 6,
                letterSpacing: '0.05em',
              }}>当前政务</div>
              <div style={{
                padding: '10px',
                backgroundColor: '#0f0f0f',
                border: '1px solid #1a1a1a',
                color: '#aaa',
                fontSize: '0.75rem',
                lineHeight: 1.5,
              }}>{selected.task}</div>
            </div>

            {/* 历史任务 */}
            {selected.history && selected.history.length > 0 && (
              <div>
                <div style={{
                  fontSize: '0.65rem',
                  color: '#555',
                  marginBottom: 6,
                  letterSpacing: '0.05em',
                }}>历史政绩</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {selected.history.map((item, idx) => (
                    <div key={idx} style={{
                      padding: '6px 10px',
                      backgroundColor: '#0f0f0f',
                      border: '1px solid #1a1a1a',
                      color: '#666',
                      fontSize: '0.7rem',
                    }}>
                      <span style={{ color: '#444', marginRight: 6 }}>{String(idx + 1).padStart(2, '0')}.</span>
                      {item}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div style={{
            padding: '32px 16px',
            textAlign: 'center',
            color: '#444',
          }}>
            <div style={{ fontSize: '2rem', marginBottom: 8 }}>👆</div>
            <div style={{ fontSize: '0.75rem' }}>点击臣僚查看详情</div>
          </div>
        )}
      </div>

      {/* 模块三：朝堂动态 */}
      <div style={{
        maxHeight: 200,
        overflow: 'auto',
        padding: '16px',
      }}>
        <div style={{
          fontSize: '0.7rem',
          color: '#666',
          marginBottom: 12,
          letterSpacing: '0.1em',
        }}>▸ 朝堂动态</div>
        
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {activities.map((act, idx) => (
            <div key={idx} style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              fontSize: '0.7rem',
              padding: '6px',
              backgroundColor: '#0f0f0f',
            }}>
              <span style={{ color: '#444', minWidth: 36 }}>{act.time}</span>
              <span style={{ color: '#888', minWidth: 40 }}>{act.name}</span>
              <span style={{ color: '#666' }}>{act.action}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// 统计小方块
function StatBox({ label, value, color }) {
  return (
    <div style={{
      padding: '10px',
      backgroundColor: color + '11',
      border: `1px solid ${color}33`,
      textAlign: 'center',
    }}>
      <div style={{
        color: color,
        fontSize: '1.2rem',
        fontWeight: 'bold',
        fontFamily: 'monospace',
      }}>{value}</div>
      <div style={{
        color: color + 'aa',
        fontSize: '0.6rem',
        letterSpacing: '0.1em',
        marginTop: 2,
      }}>{label}</div>
    </div>
  )
}
