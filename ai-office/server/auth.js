// server/auth.js
import jwt from 'jsonwebtoken'
import { JWT_SECRET, JWT_EXPIRY, AUTH_ENABLED } from './config.js'

export function signToken(payload) {
  const expiresIn = JWT_EXPIRY[payload.role] || '24h'
  return jwt.sign(payload, JWT_SECRET, { expiresIn })
}

export function verifyToken(token) {
  return jwt.verify(token, JWT_SECRET)
}

/**
 * Extract JWT from HttpOnly cookie (preferred) or Authorization header (fallback).
 */
function extractToken(request) {
  const cookie = request.cookies?.ai_office_token
  if (cookie) return cookie
  const header = request.headers.authorization
  if (header?.startsWith('Bearer ')) return header.slice(7)
  return null
}

/**
 * Fastify preHandler — validates token and attaches request.user.
 * Skipped entirely when AUTH_ENABLED=false (dev mode).
 */
export async function requireAuth(request, reply) {
  const token = extractToken(request)

  if (!AUTH_ENABLED) {
    // Dev mode: still decode token if present (so guest/admin roles work in testing),
    // otherwise default to admin for convenience.
    if (token) {
      try { request.user = verifyToken(token); return } catch { /* fall through */ }
    }
    request.user = { sub: 'dev', role: 'admin' }
    return
  }

  if (!token) return reply.code(401).send({ error: 'Authentication required' })
  try {
    request.user = verifyToken(token)
  } catch {
    return reply.code(401).send({ error: 'Invalid or expired token' })
  }
}

/**
 * Fastify preHandler — requires admin role.
 * Must be used after requireAuth.
 */
export async function requireAdmin(request, reply) {
  await requireAuth(request, reply)
  if (reply.sent) return
  if (request.user?.role !== 'admin') {
    return reply.code(403).send({ error: 'Admin access required' })
  }
}

/**
 * Extract and verify token for WebSocket connections (from query param).
 * Returns decoded payload or null.
 */
export function verifyWsToken(url) {
  if (!AUTH_ENABLED) return { sub: 'dev', role: 'admin' }
  try {
    const params = new URL(url, 'http://localhost').searchParams
    const token = params.get('token')
    if (!token) return null
    return verifyToken(token)
  } catch {
    return null
  }
}
