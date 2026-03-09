// Zustand 全局状态管理
// 管理所有 AI 员工状态、选中员工、WebSocket 连接状态

import { create } from 'zustand'

// 员工状态枚举（与后端 DB 枚举保持一致）
export type AgentStatus = 'working' | 'meeting' | 'maintenance' | 'idle' | 'offline'

// 员工所在区域
export type AgentLocation = 'desk' | 'meeting_room' | 'gym' | null

// 员工数据结构（对应后端 AgentStatus 接口）
export interface Agent {
  id: string
  name: string
  avatar: string        // 头像 URL 或 emoji
  role: string          // 角色描述
  status: AgentStatus
  location: AgentLocation
  currentTask: string | null
  taskProgress: number  // 0-100
  taskEta: string | null
  sessionId: string | null
  updatedAt: string
  // 今日统计
  stats: {
    tasksCompleted: number
    responseTime: string
    codeLines: number
    accuracy: string
  }
  // 最近活动
  recentActivity: Array<{
    time: string
    desc: string
  }>
}

interface AgentStore {
  agents: Record<string, Agent>   // agentId → Agent，方便 O(1) 更新
  selectedAgentId: string | null  // 当前弹出详情卡片的员工
  wsConnected: boolean

  // Actions
  setAgents: (agents: Agent[]) => void
  updateAgent: (agentId: string, patch: Partial<Agent>) => void
  selectAgent: (agentId: string | null) => void
  setWsConnected: (connected: boolean) => void
}

export const useAgentStore = create<AgentStore>((set) => ({
  agents: {},
  selectedAgentId: null,
  wsConnected: false,

  // 全量初始化（WS snapshot 事件）
  setAgents: (agents) =>
    set({
      agents: Object.fromEntries(agents.map((a) => [a.id, a])),
    }),

  // 局部更新单个员工（WS status_update 事件）
  updateAgent: (agentId, patch) =>
    set((state) => ({
      agents: {
        ...state.agents,
        [agentId]: { ...state.agents[agentId], ...patch },
      },
    })),

  selectAgent: (agentId) => set({ selectedAgentId: agentId }),
  setWsConnected: (connected) => set({ wsConnected: connected }),
}))

// 按区域筛选员工的 selector（避免组件内重复逻辑）
export const selectAgentsByLocation = (
  agents: Record<string, Agent>,
  location: AgentLocation
): Agent[] =>
  Object.values(agents).filter((a) => a.location === location)
