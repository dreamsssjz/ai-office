// server/services/sessions.js
// Fetches employee data from OpenClaw sessions CLI.
// Falls back to mock data if CLI is unavailable.

import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)

// ── Mock fallback (mirrors src/data.js) ──────────────────────────────────────
const MOCK_EMPLOYEES = [
  {
    id: 'xiaoshuai',
    name: '小帅',
    emoji: '🧠',
    role: '主控助手',
    status: 'working',
    task: '正在处理用户请求：AI办公室可视化界面开发',
    startTime: Date.now() - 1000 * 60 * 42,
    history: ['协调前端开发任务', '分配项目模块', '审查技术方案'],
  },
  {
    id: 'agent-frontend',
    name: '小前',
    emoji: '🎨',
    role: '前端助手',
    status: 'working',
    task: '重构 AI Office 像素风 UI 组件',
    startTime: Date.now() - 1000 * 60 * 18,
    history: ['搭建 React 基础框架', '配置 Tailwind CSS'],
  },
  {
    id: 'agent-backend',
    name: '小后',
    emoji: '⚙️',
    role: '后端助手',
    status: 'working',
    task: '实现后端 API 服务与 WebSocket 推送',
    startTime: Date.now() - 1000 * 60 * 10,
    history: ['设计数据库 schema', '完成 JWT 鉴权模块'],
  },
  {
    id: 'agent-02',
    name: '小码',
    emoji: '💻',
    role: '代码助手',
    status: 'idle',
    task: '等待任务分配',
    startTime: Date.now() - 1000 * 60 * 120,
    history: ['完成后端 API 接口文档'],
  },
  {
    id: 'agent-03',
    name: '小研',
    emoji: '🔍',
    role: '调研助手',
    status: 'meeting',
    task: '与小帅讨论技术方案',
    startTime: Date.now() - 1000 * 60 * 8,
    history: ['调研竞品像素风设计', '整理技术选型报告'],
  },
  {
    id: 'agent-04',
    name: '小写',
    emoji: '✍️',
    role: '文案助手',
    status: 'idle',
    task: '无任务',
    startTime: Date.now() - 1000 * 60 * 200,
    history: ['撰写产品介绍文案'],
  },
  {
    id: 'agent-05',
    name: '小安',
    emoji: '🔒',
    role: '安全助手',
    status: 'offline',
    task: '—',
    startTime: null,
    history: ['完成登录鉴权模块设计'],
  },
]

// ── OpenClaw session → employee status mapping ───────────────────────────────
const ACTIVITY_THRESHOLD_MS = 5 * 60 * 1000 // 5 min = "working"

function mapSessionToEmployee(session) {
  const lastActive = session.lastMessageAt ? new Date(session.lastMessageAt).getTime() : 0
  const isRecent = Date.now() - lastActive < ACTIVITY_THRESHOLD_MS

  let status = 'offline'
  if (session.active) {
    status = isRecent ? 'working' : 'idle'
  }

  // Derive a short display name from label or session key
  const name = session.label || session.key?.split(':').pop() || session.key

  return {
    id: session.key,
    name,
    emoji: session.emoji || '🤖',
    role: session.role || 'AI 助手',
    status,
    task: session.lastMessage || '—',
    startTime: session.startedAt ? new Date(session.startedAt).getTime() : null,
    history: session.recentMessages?.slice(0, 5).map(m => m.content?.slice(0, 80)) ?? [],
  }
}

// ── Main fetch function ───────────────────────────────────────────────────────
let _useMock = null // null = not yet determined

export async function fetchEmployees() {
  // If we already know CLI is unavailable, skip the attempt
  if (_useMock === true) return structuredClone(MOCK_EMPLOYEES)

  try {
    const { stdout } = await execFileAsync('openclaw', ['sessions', 'list', '--json'], {
      timeout: 4000,
    })
    const sessions = JSON.parse(stdout)
    if (!Array.isArray(sessions) || sessions.length === 0) {
      _useMock = true
      return structuredClone(MOCK_EMPLOYEES)
    }
    _useMock = false
    return sessions.map(mapSessionToEmployee)
  } catch {
    if (_useMock === null) {
      console.warn('[sessions] openclaw CLI unavailable — using mock data')
      _useMock = true
    }
    return structuredClone(MOCK_EMPLOYEES)
  }
}
