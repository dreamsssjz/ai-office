// server/ws/broadcaster.js
// Polls OpenClaw sessions and broadcasts diffs to all WebSocket clients.

import { WebSocketServer } from 'ws'
import { verifyToken } from '../auth.js'
import { fetchEmployees } from '../services/sessions.js'
import {
  AUTH_ENABLED,
  POLL_INTERVAL_MS,
  WS_FULL_SYNC_INTERVAL_MS,
  WS_PING_INTERVAL_MS,
} from '../config.js'

const MAX_CONNECTIONS = 50

let wss = null
let snapshot = [] // last known employee list
let pollTimer = null
let fullSyncTimer = null
let pingTimer = null

// ── Helpers ──────────────────────────────────────────────────────────────────

function send(ws, obj) {
  if (ws.readyState === ws.OPEN) {
    ws.send(JSON.stringify(obj))
  }
}

function broadcast(obj) {
  if (!wss) return
  const msg = JSON.stringify(obj)
  for (const client of wss.clients) {
    if (client.readyState === client.OPEN) client.send(msg)
  }
}

function diffEmployees(prev, next) {
  const prevMap = Object.fromEntries(prev.map(e => [e.id, e]))
  const changed = []
  for (const emp of next) {
    const old = prevMap[emp.id]
    if (!old || old.status !== emp.status || old.task !== emp.task) {
      changed.push({ employee: emp, prev: old ? { status: old.status } : null })
    }
  }
  return changed
}

// ── Poll loop ─────────────────────────────────────────────────────────────────

async function poll() {
  try {
    const employees = await fetchEmployees()
    const changes = diffEmployees(snapshot, employees)

    for (const { employee, prev } of changes) {
      broadcast({
        type: 'EMPLOYEE_CHANGED',
        data: employee,
        prev,
        updatedAt: Date.now(),
      })
    }

    snapshot = employees
  } catch (err) {
    console.error('[broadcaster] poll error:', err.message)
  }
}

// ── WebSocket server ──────────────────────────────────────────────────────────

export function createBroadcaster(fastifyServer) {
  wss = new WebSocketServer({ server: fastifyServer, path: '/ws' })

  wss.on('connection', async (ws, req) => {
    // Connection limit
    if (wss.clients.size > MAX_CONNECTIONS) {
      ws.close(1013, 'Too many connections')
      return
    }

    // Auth check
    if (AUTH_ENABLED) {
      const url = new URL(req.url, 'http://localhost')
      const token = url.searchParams.get('token')
      try {
        ws.user = verifyToken(token)
      } catch {
        ws.close(4001, 'Unauthorized')
        return
      }
    }

    ws.isAlive = true

    // Send current snapshot immediately on connect
    send(ws, {
      type: 'EMPLOYEES_UPDATE',
      data: snapshot,
      updatedAt: Date.now(),
    })

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw)
        if (msg.type === 'PONG') ws.isAlive = true
      } catch { /* ignore malformed */ }
    })

    ws.on('error', (err) => console.error('[ws] client error:', err.message))
  })

  // Poll for diffs
  pollTimer = setInterval(poll, POLL_INTERVAL_MS)

  // Full sync broadcast
  fullSyncTimer = setInterval(async () => {
    const employees = await fetchEmployees()
    snapshot = employees
    broadcast({ type: 'EMPLOYEES_UPDATE', data: employees, updatedAt: Date.now() })
  }, WS_FULL_SYNC_INTERVAL_MS)

  // Ping / liveness check
  pingTimer = setInterval(() => {
    const ts = Date.now()
    for (const ws of wss.clients) {
      if (!ws.isAlive) { ws.terminate(); continue }
      ws.isAlive = false
      send(ws, { type: 'PING', ts })
    }
  }, WS_PING_INTERVAL_MS)

  // Initial snapshot
  fetchEmployees().then(e => { snapshot = e })

  return wss
}

export function stopBroadcaster() {
  clearInterval(pollTimer)
  clearInterval(fullSyncTimer)
  clearInterval(pingTimer)
  wss?.close()
}
