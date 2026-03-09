// server/index.js
import Fastify from 'fastify'
import cors from '@fastify/cors'
import rateLimit from '@fastify/rate-limit'
import { PORT, CORS_ORIGIN, AUTH_ENABLED } from './config.js'
import authRoutes from './routes/auth.js'
import employeeRoutes from './routes/employees.js'
import { createBroadcaster, stopBroadcaster } from './ws/broadcaster.js'

const fastify = Fastify({ logger: { level: 'info' } })

// ── Plugins ───────────────────────────────────────────────────────────────────

await fastify.register(cors, {
  origin: CORS_ORIGIN,
  methods: ['GET', 'POST', 'OPTIONS'],
})

await fastify.register(rateLimit, {
  max: 60,
  timeWindow: '1 minute',
  // Stricter limit on login endpoint
  keyGenerator: (req) => req.ip,
})

// ── Security headers ──────────────────────────────────────────────────────────

fastify.addHook('onSend', async (_, reply) => {
  reply.header('X-Content-Type-Options', 'nosniff')
  reply.header('X-Frame-Options', 'DENY')
})

// ── Routes ────────────────────────────────────────────────────────────────────

await fastify.register(authRoutes)
await fastify.register(employeeRoutes)

fastify.get('/api/health', async () => ({
  status: 'ok',
  uptime: Math.floor(process.uptime()),
  authEnabled: AUTH_ENABLED,
}))

// ── Start ─────────────────────────────────────────────────────────────────────

await fastify.listen({ port: PORT, host: '0.0.0.0' })
console.log(`[server] listening on http://localhost:${PORT}`)
console.log(`[server] auth: ${AUTH_ENABLED ? 'ENABLED' : 'disabled (dev mode)'}`)

// Attach WebSocket broadcaster to the underlying HTTP server
createBroadcaster(fastify.server)
console.log(`[server] WebSocket ready at ws://localhost:${PORT}/ws`)

// ── Graceful shutdown ─────────────────────────────────────────────────────────

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, async () => {
    console.log(`[server] ${sig} received, shutting down...`)
    stopBroadcaster()
    await fastify.close()
    process.exit(0)
  })
}
