// server/config.js
export const PORT = process.env.PORT || 3001
export const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-in-prod'
export const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '24h'
export const AUTH_ENABLED = process.env.AUTH_ENABLED === 'true'
export const POLL_INTERVAL_MS = parseInt(process.env.POLL_INTERVAL_MS || '5000')
export const WS_FULL_SYNC_INTERVAL_MS = 30000
export const WS_PING_INTERVAL_MS = 25000
export const CORS_ORIGIN = process.env.CORS_ORIGIN || 'http://localhost:5173'

// MVP: hardcoded users — replace with DB in production
// Passwords are bcrypt hashes. Default: boss/boss123
export const USERS = [
  {
    username: 'boss',
    // bcrypt hash of 'boss123', cost=12
    passwordHash: '$2b$12$F3GIxTpqVcRFYpF3eEo0O.d0Lrx5fzSOGojHO9K95CDAQDipIfu3.',
    role: 'boss',
  },
]
