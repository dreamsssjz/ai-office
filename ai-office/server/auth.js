// server/auth.js
import jwt from 'jsonwebtoken'
import { JWT_SECRET, JWT_EXPIRES_IN, AUTH_ENABLED } from './config.js'

export function signToken(payload) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN })
}

export function verifyToken(token) {
  return jwt.verify(token, JWT_SECRET)
}

/**
 * Fastify preHandler — validates Bearer token.
 * Skipped entirely when AUTH_ENABLED=false.
 */
export async function requireAuth(request, reply) {
  if (!AUTH_ENABLED) return

  const header = request.headers.authorization
  if (!header?.startsWith('Bearer ')) {
    return reply.code(401).send({ error: 'Missing token' })
  }

  try {
    const payload = verifyToken(header.slice(7))
    request.user = payload

    // Proactive refresh: if token expires in < 1h, issue a new one
    const remaining = payload.exp * 1000 - Date.now()
    if (remaining < 3600_000) {
      const { sub, role } = payload
      reply.header('X-Refresh-Token', signToken({ sub, role }))
    }
  } catch {
    return reply.code(401).send({ error: 'Invalid or expired token' })
  }
}
