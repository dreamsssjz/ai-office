// WebSocket hook：管理连接、重连、消息分发
// 指数退避重连：1s → 2s → 4s → 8s → max 30s

import { useEffect, useRef, useCallback } from 'react'
import { useAgentStore, Agent } from '../store/agentStore'

const WS_URL = import.meta.env.VITE_WS_URL || 'ws://localhost:3000/ws'
const MAX_RETRY_DELAY = 30000

export function useWebSocket() {
  const wsRef = useRef<WebSocket | null>(null)
  const retryDelayRef = useRef(1000)
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const mountedRef = useRef(true)

  const { setAgents, updateAgent, setWsConnected } = useAgentStore()

  const connect = useCallback(() => {
    const token = localStorage.getItem('token')
    if (!token) return

    const url = `${WS_URL}?token=${token}`
    const ws = new WebSocket(url)
    wsRef.current = ws

    ws.onopen = () => {
      if (!mountedRef.current) return
      console.log('[WS] 已连接')
      setWsConnected(true)
      retryDelayRef.current = 1000 // 重置退避时间

      // 订阅所有员工状态
      ws.send(JSON.stringify({ type: 'subscribe', agentIds: ['all'] }))
    }

    ws.onmessage = (event) => {
      if (!mountedRef.current) return
      try {
        const msg = JSON.parse(event.data)

        if (msg.type === 'snapshot') {
          // 首次连接全量推送：后端格式 { type: "snapshot", agents: { [id]: Agent, ... } }
          const agentsMap = msg.agents as Record<string, Agent>
          if (agentsMap && typeof agentsMap === 'object') {
            setAgents(Object.values(agentsMap))
          }
        } else if (msg.type === 'delta') {
          // 增量更新：后端格式 { type: "delta", agents: { [id]: Partial<Agent>, ... } }
          const deltas = msg.agents as Record<string, Partial<Agent>>
          if (deltas && typeof deltas === 'object') {
            Object.entries(deltas).forEach(([agentId, patch]) => {
              updateAgent(agentId, {
                ...patch,
                updatedAt: new Date().toISOString(),
              })
            })
          }
        } else if (msg.type === 'status_update') {
          // 兼容旧格式：{ type: "status_update", deltas: [{ agentId, status, location, currentTask }] }
          const deltas = msg.deltas as Array<{ agentId: string; status?: string; location?: string; currentTask?: string }>
          if (Array.isArray(deltas)) {
            deltas.forEach((delta) => {
              updateAgent(delta.agentId, {
                ...(delta.status !== undefined && { status: delta.status as Agent['status'] }),
                ...(delta.location !== undefined && { location: delta.location as Agent['location'] }),
                ...(delta.currentTask !== undefined && { currentTask: delta.currentTask }),
                updatedAt: new Date().toISOString(),
              })
            })
          }
        } else if (msg.type === 'pong') {
          // 心跳响应，忽略
        }
      } catch (e) {
        console.warn('[WS] 消息解析失败', e)
      }
    }

    ws.onclose = () => {
      if (!mountedRef.current) return
      setWsConnected(false)
      console.log(`[WS] 断开，${retryDelayRef.current / 1000}s 后重连`)

      // 指数退避重连
      retryTimerRef.current = setTimeout(() => {
        if (mountedRef.current) {
          retryDelayRef.current = Math.min(retryDelayRef.current * 2, MAX_RETRY_DELAY)
          connect()
        }
      }, retryDelayRef.current)
    }

    ws.onerror = (err) => {
      console.warn('[WS] 连接错误', err)
      ws.close()
    }
  }, [setAgents, updateAgent, setWsConnected])

  useEffect(() => {
    mountedRef.current = true
    connect()

    // 心跳保活，每 25s 发一次 ping
    const pingInterval = setInterval(() => {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'ping' }))
      }
    }, 25000)

    return () => {
      mountedRef.current = false
      clearInterval(pingInterval)
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current)
      wsRef.current?.close()
    }
  }, [connect])

  return { wsConnected: useAgentStore((s) => s.wsConnected) }
}
