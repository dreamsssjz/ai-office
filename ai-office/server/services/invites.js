// server/services/invites.js
// In-memory invite token store. Replace with Redis/DB for multi-process deployments.

import { randomBytes } from 'node:crypto'

const store = new Map() // token → { expiresAt: number }

/**
 * Create a new invite token.
 * @param {number} expiresIn - seconds until expiry (default 24h)
 * @returns {{ token: string, expiresAt: number }}
 */
export function createInvite(expiresIn = 86400) {
  const token = randomBytes(16).toString('hex')
  const expiresAt = Date.now() + expiresIn * 1000
  store.set(token, { expiresAt })
  return { token, expiresAt }
}

/**
 * Validate and consume an invite token.
 * Returns true if valid (and removes it), false otherwise.
 */
export function consumeInvite(token) {
  const entry = store.get(token)
  if (!entry) return false
  if (Date.now() > entry.expiresAt) {
    store.delete(token)
    return false
  }
  store.delete(token) // one-time use
  return true
}

export function revokeInvite(token) {
  return store.delete(token)
}

export function listInvites() {
  const now = Date.now()
  const result = []
  for (const [token, { expiresAt }] of store) {
    if (now > expiresAt) { store.delete(token); continue }
    result.push({ token, expiresAt })
  }
  return result
}
