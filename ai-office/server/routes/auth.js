// server/routes/auth.js
import bcrypt from 'bcrypt'
import { signToken } from '../auth.js'
import { USERS } from '../config.js'

export default async function authRoutes(fastify) {
  // POST /api/auth/login
  fastify.post('/api/auth/login', {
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
    const user = USERS.find(u => u.username === username)

    // Constant-time comparison to prevent timing attacks
    const hash = user?.passwordHash ?? '$2b$12$invalidhashpadding000000000000000000000000000000000000'
    const valid = await bcrypt.compare(password, hash)

    if (!user || !valid) {
      return reply.code(401).send({ error: 'Invalid credentials' })
    }

    const token = signToken({ sub: user.username, role: user.role })
    return { token, expiresIn: 86400 }
  })

  // POST /api/auth/logout  (client just discards token; this is a no-op for JWT)
  fastify.post('/api/auth/logout', async () => ({ ok: true }))
}
