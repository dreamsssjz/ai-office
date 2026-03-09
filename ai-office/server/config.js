// server/config.js
export const PORT = process.env.PORT || 3001
export const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-in-prod'
export const AUTH_ENABLED = process.env.AUTH_ENABLED === 'true'
export const POLL_INTERVAL_MS = parseInt(process.env.POLL_INTERVAL_MS || '5000')
export const WS_FULL_SYNC_INTERVAL_MS = 30000
export const WS_PING_INTERVAL_MS = 25000
export const CORS_ORIGIN = process.env.CORS_ORIGIN || 'http://localhost:5173'

// OpenClaw Gateway WebSocket
export const OC_GATEWAY_URL = process.env.OC_GATEWAY_URL || 'ws://127.0.0.1:18789'
export const OC_AUTH_TOKEN = process.env.OC_AUTH_TOKEN || ''

// JWT expiry per role
export const JWT_EXPIRY = {
  admin: '8h',
  guest: '24h',
}

// MVP: hardcoded admin accounts — replace with DB in production
// Passwords are bcrypt hashes (cost=12). Default: boss/boss123
export const ADMIN_USERS = [
  {
    username: 'boss',
    passwordHash: '$2b$12$F3GIxTpqVcRFYpF3eEo0O.d0Lrx5fzSOGojHO9K95CDAQDipIfu3.',
    role: 'admin',
  },
]

// Agent display profiles — keyed by agentId
// These are maintained here, not fetched from OpenClaw
export const AGENT_PROFILES = {
  main: {
    name: '小帅',
    emoji: '🧠',
    role: '主控助手',
    color: '#4ade80',
  },
  architect: {
    name: '小构',
    emoji: '🏗️',
    role: '技术架构师',
    color: '#a78bfa',
  },
  backend: {
    name: '小后',
    emoji: '⚙️',
    role: '后端工程师',
    color: '#34d399',
  },
  frontend: {
    name: '小前',
    emoji: '🎨',
    role: '前端工程师',
    color: '#60a5fa',
  },
  designer: {
    name: '小设',
    emoji: '✏️',
    role: 'UI 设计师',
    color: '#f472b6',
  },
  analyst: {
    name: '小研',
    emoji: '🔍',
    role: '调研分析师',
    color: '#fbbf24',
  },
  tester: {
    name: '小测',
    emoji: '🧪',
    role: '测试工程师',
    color: '#fb923c',
  },
}

// Status mapping thresholds (minutes)
export const STATUS_THRESHOLDS = {
  WORKING_WITHIN_MIN: 5,   // active within 5 min → working
  IDLE_WITHIN_MIN: 60,     // active within 60 min → idle, else offline
}

// Keywords that trigger 'meeting' status when multiple agents are active
export const MEETING_KEYWORDS = ['讨论', '会议', '协作', 'meeting', 'discuss', 'review']
