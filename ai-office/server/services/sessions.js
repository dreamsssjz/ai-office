// server/services/sessions.js
// Fetches employee data from OpenClaw Gateway WebSocket.
// Falls back to mock data if gateway is unavailable.

import { WebSocket } from 'ws'
import {
  OC_GATEWAY_URL,
  OC_AUTH_TOKEN,
  AGENT_PROFILES,
  STATUS_THRESHOLDS,
  MEETING_KEYWORDS,
} from '../config.js'

// ── Mock fallback ─────────────────────────────────────────────────────────────

const MOCK_SESSIONS = [
  {
    key: 'agent:main:feishu:direct:ou_b587e7d22599298b168f684082bc8023',
    agentId: 'main',
    channel: 'feishu',
    model: 'claude-sonnet-4-6',
    tokenUsage: { used: 42000, limit: 200000, pct: 21 },
    lastActiveAt: Date.now() - 1000 * 60 * 2,
    status: 'active',
    currentTask: '正在处理用户请求：AI办公室可视化界面开发',
  },
  {
    key: 'agent:architect:feishu:direct:ou_b587e7d22599298b168f684082bc8023',
    agentId: 'architect',
    channel: 'feishu',
    model: 'claude-sonnet-4-6',
    tokenUsage: { used: 18000, limit: 200000, pct: 9 },
    lastActiveAt: Date.now() - 1000 * 60 * 1,
    status: 'active',
    currentTask: '输出架构设计文档 v0.2，补充 RBAC 权限设计',
  },
  {
    key: 'agent:backend:feishu:direct:ou_b587e7d22599298b168f684082bc8023',
    agentId: 'backend',
    channel: 'feishu',
    model: 'claude-sonnet-4-6',
    tokenUsage: { used: 9500, limit: 200000, pct: 5 },
    lastActiveAt: Date.now() - 1000 * 60 * 1,
    status: 'active',
    currentTask: '实现后端 RBAC 权限设计与 OpenClaw Sessions 数据对接',
  },
  {
    key: 'agent:frontend:feishu:direct:ou_b587e7d22599298b168f684082bc8023',
    agentId: 'frontend',
    channel: 'feishu',
    model: 'claude-sonnet-4-6',
    tokenUsage: { used: 7200, limit: 200000, pct: 4 },
    lastActiveAt: Date.now() - 1000 * 60 * 20,
    status: 'idle',
    currentTask: '等待后端接口文档，准备对接 API',
  },
  {
    key: 'agent:analyst:feishu:direct:ou_b587e7d22599298b168f684082bc8023',
    agentId: 'analyst',
    channel: 'feishu',
    model: 'claude-sonnet-4-6',
    tokenUsage: { used: 3100, limit: 200000, pct: 2 },
    lastActiveAt: Date.now() - 1000 * 60 * 3,
    status: 'active',
    currentTask: '与小帅讨论技术方案，整理调研报告',
  },
  {
    key: 'agent:tester:feishu:direct:ou_b587e7d22599298b168f684082bc8023',
    agentId: 'tester',
    channel: 'feishu',
    model: 'claude-sonnet-4-6',
    tokenUsage: { used: 0, limit: 200000, pct: 0 },
    lastActiveAt: Date.now() - 1000 * 60 * 180,
    status: 'offline',
    currentTask: null,
  },
]

// ── Status mapping ────────────────────────────────────────────────────────────

function mapStatus(session, activeSessions) {
  const minutesSince = (Date.now() - session.lastActiveAt) / 60000

  if (minutesSince > STATUS_THRESHOLDS.IDLE_WITHIN_MIN) return 'offline'

  if (session.status === 'active' && minutesSince <= STATUS_THRESHOLDS.WORKING_WITHIN_MIN) {
    // Check for meeting: multiple agents active + task contains meeting keywords
    const task = (session.currentTask || '').toLowerCase()
    const isMeetingTask = MEETING_KEYWORDS.some(kw => task.includes(kw))
    const multipleActive = activeSessions.filter(
      s => s.status === 'active' &&
        (Date.now() - s.lastActiveAt) / 60000 <= STATUS_THRESHOLDS.WORKING_WITHIN_MIN
    ).length >= 2

    if (isMeetingTask && multipleActive) return 'meeting'
    return 'working'
  }

  return 'idle'
}

function mapRoomId(status) {
  const map = { working: 'working', meeting: 'meeting', idle: 'gym', offline: 'offline' }
  return map[status] || 'offline'
}

// ── DTO builder ───────────────────────────────────────────────────────────────

/**
 * Build EmployeeDTO from OCSession + AgentProfile.
 * @param {object} session - raw OCSession
 * @param {string} status  - mapped status
 * @param {'admin'|'guest'} role - viewer role (controls _admin field)
 */
function buildEmployee(session, status, role) {
  const profile = AGENT_PROFILES[session.agentId] || {
    name: session.agentId,
    emoji: '🤖',
    role: 'AI 助手',
    color: '#6b7280',
  }

  const dto = {
    id: session.agentId,
    name: profile.name,
    emoji: profile.emoji,
    role: profile.role,
    color: profile.color,
    status,
    roomId: mapRoomId(status),
    task: (session.currentTask || '—').slice(0, 100),
    lastSeen: session.lastActiveAt,
  }

  // Admin-only fields — stripped at BFF layer, not frontend
  if (role === 'admin') {
    dto._admin = {
      sessionKey: session.key,
      model: session.model,
      tokenUsage: session.tokenUsage,
      channel: session.channel,
    }
  }

  return dto
}

// ── OpenClaw Gateway client ───────────────────────────────────────────────────

let _cachedSessions = null
let _lastFetch = 0
const CACHE_TTL_MS = 4000 // slightly under poll interval

async function fetchFromGateway() {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(OC_GATEWAY_URL, {
      headers: OC_AUTH_TOKEN ? { Authorization: `Bearer ${OC_AUTH_TOKEN}` } : {},
    })
    const timer = setTimeout(() => { ws.terminate(); reject(new Error('timeout')) }, 3500)

    ws.once('message', (data) => {
      clearTimeout(timer)
      ws.close()
      try {
        const parsed = JSON.parse(data.toString())
        // Gateway may send { sessions: [...] } or directly [...]
        resolve(Array.isArray(parsed) ? parsed : parsed.sessions ?? [])
      } catch (e) {
        reject(e)
      }
    })

    ws.once('error', (err) => { clearTimeout(timer); reject(err) })
  })
}

let _useMock = null

async function getRawSessions() {
  if (_useMock === true) return MOCK_SESSIONS

  // Use cache if fresh
  if (_cachedSessions && Date.now() - _lastFetch < CACHE_TTL_MS) {
    return _cachedSessions
  }

  try {
    const sessions = await fetchFromGateway()
    if (!Array.isArray(sessions) || sessions.length === 0) throw new Error('empty')
    _cachedSessions = sessions
    _lastFetch = Date.now()
    _useMock = false
    return sessions
  } catch {
    if (_useMock === null) {
      console.warn('[sessions] OpenClaw Gateway unavailable — using mock data')
      _useMock = true
    }
    return MOCK_SESSIONS
  }
}

// ── Public API ────────────────────────────────────────────────────────────────

/**
 * Fetch all employees as EmployeeDTO[].
 * @param {'admin'|'guest'} role - controls presence of _admin fields
 */
export async function fetchEmployees(role = 'guest') {
  const sessions = await getRawSessions()
  return sessions.map(s => buildEmployee(s, mapStatus(s, sessions), role))
}

/**
 * Fetch a single employee by agentId.
 * Returns null if not found.
 */
export async function fetchEmployee(agentId, role = 'guest') {
  const sessions = await getRawSessions()
  const session = sessions.find(s => s.agentId === agentId)
  if (!session) return null
  return buildEmployee(session, mapStatus(session, sessions), role)
}

/**
 * Force-invalidate the session cache (admin refresh action).
 */
export function invalidateCache() {
  _cachedSessions = null
  _lastFetch = 0
}
