// server/index.js
import Fastify from 'fastify'
import cors from '@fastify/cors'
import rateLimit from '@fastify/rate-limit'
import cookie from '@fastify/cookie'
import { PORT, CORS_ORIGIN, AUTH_ENABLED } from './config.js'
import authRoutes from './routes/auth.js'
import employeeRoutes from './routes/employees.js'
import adminRoutes from './routes/admin.js'
import { createBroadcaster, stopBroadcaster } from './ws/broadcaster.js'

const fastify = Fastify({ logger: { level: 'info' } })

// ── Plugins ───────────────────────────────────────────────────────────────────

await fastify.register(cors, {
  origin: CORS_ORIGIN,
  methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
  credentials: true, // required for HttpOnly cookie
})

await fastify.register(rateLimit, {
  max: 60,
  timeWindow: '1 minute',
  keyGenerator: (req) => req.ip,
})

await fastify.register(cookie)

// ── Security headers ──────────────────────────────────────────────────────────

fastify.addHook('onSend', async (_, reply) => {
  reply.header('X-Content-Type-Options', 'nosniff')
  reply.header('X-Frame-Options', 'DENY')
  reply.header('Referrer-Policy', 'strict-origin-when-cross-origin')
})

// ── Routes ────────────────────────────────────────────────────────────────────

await fastify.register(authRoutes)
await fastify.register(employeeRoutes)
await fastify.register(adminRoutes)

fastify.get('/api/health', async () => ({
  status: 'ok',
  uptime: Math.floor(process.uptime()),
  authEnabled: AUTH_ENABLED,
}))

// ── Start ─────────────────────────────────────────────────────────────────────

await fastify.listen({ port: PORT, host: '0.0.0.0' })
console.log(`[server] listening on http://localhost:${PORT}`)
console.log(`[server] auth: ${AUTH_ENABLED ? 'ENABLED' : 'disabled (dev mode)'}`)

createBroadcaster(fastify.server)
console.log(`[server] WebSocket ready at ws://localhost:${PORT}/ws/office-state`)

// ── Graceful shutdown ─────────────────────────────────────────────────────────

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, async () => {
    console.log(`[server] ${sig} — shutting down`)
    stopBroadcaster()
    await fastify.close()
    process.exit(0)
  })
}
