// server/ws/broadcaster.js
import { WebSocketServer } from 'ws'
import { verifyWsToken } from '../auth.js'
import { fetchEmployees, invalidateCache } from '../services/sessions.js'
import {
  AUTH_ENABLED,
  POLL_INTERVAL_MS,
  WS_FULL_SYNC_INTERVAL_MS,
  WS_PING_INTERVAL_MS,
} from '../config.js'

const MAX_CONNECTIONS = 50

let wss = null
let snapshot = [] // last known employee list (admin view, for diff)
let pollTimer = null
let fullSyncTimer = null
let pingTimer = null

// ── Helpers ───────────────────────────────────────────────────────────────────

function send(ws, obj) {
  if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(obj))
}

function diffEmployees(prev, next) {
  const prevMap = Object.fromEntries(prev.map(e => [e.id, e]))
  return next.filter(emp => {
    const old = prevMap[emp.id]
    return !old || old.status !== emp.status || old.task !== emp.task
  }).map(emp => ({ employee: emp, prev: prevMap[emp.id] ? { status: prevMap[emp.id].status } : null }))
}

/** Strip _admin fields for guest clients */
function forRole(employee, role) {
  if (role === 'admin') return employee
  const { _admin, ...safe } = employee
  return safe
}

function broadcastToAll(type, data, extra = {}) {
  if (!wss) return
  for (const client of wss.clients) {
    if (client.readyState !== client.OPEN) continue
    const role = client.user?.role ?? 'guest'
    send(client, { type, data: forRole(data, role), ...extra })
  }
}

// ── Poll loop ─────────────────────────────────────────────────────────────────

async function poll() {
  try {
    // Fetch admin view for diffing (contains all fields)
    const employees = await fetchEmployees('admin')
    const changes = diffEmployees(snapshot, employees)

    for (const { employee, prev } of changes) {
      broadcastToAll('employee:patch', employee, { prev, updatedAt: Date.now() })
    }

    snapshot = employees
  } catch (err) {
    console.error('[broadcaster] poll error:', err.message)
  }
}

// ── WebSocket server ──────────────────────────────────────────────────────────

export function createBroadcaster(fastifyServer) {
  wss = new WebSocketServer({ server: fastifyServer, path: '/ws/office-state' })

  wss.on('connection', async (ws, req) => {
    if (wss.clients.size > MAX_CONNECTIONS) {
      ws.close(1013, 'Too many connections')
      return
    }

    // Auth
    const user = verifyWsToken(req.url)
    if (AUTH_ENABLED && !user) {
      ws.close(4001, 'Unauthorized')
      return
    }
    ws.user = user || { sub: 'dev', role: 'admin' }
    ws.isAlive = true

    // Send current snapshot immediately, filtered by role
    const role = ws.user.role
    const employees = await fetchEmployees(role)
    send(ws, {
      type: 'snapshot',
      data: { employees },
      updatedAt: Date.now(),
    })

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw)
        if (msg.type === 'pong') ws.isAlive = true
      } catch { /* ignore */ }
    })

    ws.on('error', (err) => console.error('[ws] client error:', err.message))
  })

  // Diff poll
  pollTimer = setInterval(poll, POLL_INTERVAL_MS)

  // Full sync broadcast
  fullSyncTimer = setInterval(async () => {
    if (!wss?.clients.size) return
    const adminEmployees = await fetchEmployees('admin')
    snapshot = adminEmployees
    for (const client of wss.clients) {
      if (client.readyState !== client.OPEN) continue
      const role = client.user?.role ?? 'guest'
      const employees = role === 'admin' ? adminEmployees : adminEmployees.map(e => {
        const { _admin, ...safe } = e; return safe
      })
      send(client, { type: 'snapshot', data: { employees }, updatedAt: Date.now() })
    }
  }, WS_FULL_SYNC_INTERVAL_MS)

  // Ping / liveness
  pingTimer = setInterval(() => {
    const ts = Date.now()
    for (const ws of wss.clients) {
      if (!ws.isAlive) { ws.terminate(); continue }
      ws.isAlive = false
      send(ws, { type: 'ping', ts })
    }
  }, WS_PING_INTERVAL_MS)

  // Initial snapshot
  fetchEmployees('admin').then(e => { snapshot = e })

  return wss
}

export function stopBroadcaster() {
  clearInterval(pollTimer)
  clearInterval(fullSyncTimer)
  clearInterval(pingTimer)
  wss?.close()
}
