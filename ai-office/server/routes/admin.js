// server/routes/admin.js
import { requireAdmin } from '../auth.js'
import { createInvite, revokeInvite, listInvites } from '../services/invites.js'
import { invalidateCache } from '../services/sessions.js'

export default async function adminRoutes(fastify) {
  // POST /api/admin/invite — generate a guest invite token
  fastify.post('/api/admin/invite', {
    preHandler: requireAdmin,
    schema: {
      body: {
        type: 'object',
        properties: {
          expiresIn: { type: 'number', minimum: 60, maximum: 604800 }, // 1min – 7days
        },
      },
    },
  }, async (request) => {
    const expiresIn = request.body?.expiresIn ?? 86400
    return createInvite(expiresIn)
  })

  // GET /api/admin/invites — list active invite tokens
  fastify.get('/api/admin/invites', { preHandler: requireAdmin }, async () => {
    return listInvites()
  })

  // DELETE /api/admin/invite/:token — revoke an invite token
  fastify.delete('/api/admin/invite/:token', { preHandler: requireAdmin }, async (request, reply) => {
    const ok = revokeInvite(request.params.token)
    if (!ok) return reply.code(404).send({ error: 'Token not found' })
    return { ok: true }
  })

  // POST /api/admin/refresh — force re-fetch from OpenClaw Gateway
  fastify.post('/api/admin/refresh', { preHandler: requireAdmin }, async () => {
    invalidateCache()
    return { ok: true, message: 'Cache invalidated, next poll will re-fetch' }
  })
}
