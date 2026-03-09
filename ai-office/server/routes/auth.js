// server/routes/auth.js
import bcrypt from 'bcrypt'
import { signToken } from '../auth.js'
import { ADMIN_USERS } from '../config.js'
import { consumeInvite } from '../services/invites.js'

export default async function authRoutes(fastify) {
  // POST /api/auth/login — admin username/password
  fastify.post('/api/auth/login', {
    config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
    schema: {
      body: {
        type: 'object',
        required: ['username', 'password'],
        properties: {
          username: { type: 'string', minLength: 1, maxLength: 64 },
          password: { type: 'string', minLength: 1, maxLength: 128 },
        },
      },
    },
  }, async (request, reply) => {
    const { username, password } = request.body
    const user = ADMIN_USERS.find(u => u.username === username)

    // Constant-time comparison to prevent timing attacks
    const hash = user?.passwordHash ?? '$2b$12$invalidhashpadding000000000000000000000000000000000000'
    const valid = await bcrypt.compare(password, hash)

    if (!user || !valid) {
      return reply.code(401).send({ error: 'Invalid credentials' })
    }

    const token = signToken({ sub: user.username, role: 'admin' })
    const expiresAt = Date.now() + 8 * 3600 * 1000

    reply
      .setCookie('ai_office_token', token, {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        maxAge: 8 * 3600,
        secure: process.env.NODE_ENV === 'production',
      })
      .send({ role: 'admin', expiresAt })
  })

  // POST /api/auth/guest — invite token exchange
  fastify.post('/api/auth/guest', {
    config: { rateLimit: { max: 20, timeWindow: '1 minute' } },
    schema: {
      body: {
        type: 'object',
        required: ['inviteToken'],
        properties: { inviteToken: { type: 'string', minLength: 1, maxLength: 64 } },
      },
    },
  }, async (request, reply) => {
    const { inviteToken } = request.body
    if (!consumeInvite(inviteToken)) {
      return reply.code(401).send({ error: 'Invalid or expired invite token' })
    }

    const token = signToken({ sub: `guest-${Date.now()}`, role: 'guest' })
    const expiresAt = Date.now() + 24 * 3600 * 1000

    reply
      .setCookie('ai_office_token', token, {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        maxAge: 24 * 3600,
        secure: process.env.NODE_ENV === 'production',
      })
      .send({ role: 'guest', expiresAt })
  })

  // POST /api/auth/logout
  fastify.post('/api/auth/logout', async (_, reply) => {
    reply.clearCookie('ai_office_token', { path: '/' }).send({ ok: true })
  })

  // GET /api/auth/me
  fastify.get('/api/auth/me', async (request, reply) => {
    const cookie = request.cookies?.ai_office_token
    const header = request.headers.authorization?.startsWith('Bearer ')
      ? request.headers.authorization.slice(7)
      : null
    const token = cookie || header
    if (!token) return reply.code(401).send({ error: 'Not authenticated' })

    try {
      const { sub, role } = (await import('../auth.js')).verifyToken(token)
      return { sub, role }
    } catch {
      return reply.code(401).send({ error: 'Invalid or expired token' })
    }
  })
}
