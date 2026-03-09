# AI Office Frontend

> React 18 + Vite + TypeScript + Zustand 实现的 AI 员工可视化办公室界面

## 快速启动

```bash
cd frontend
npm install
npm run dev
```

访问 http://localhost:5173

## 目录结构

```
src/
├── pages/
│   ├── Login.tsx          # 登录页（Canvas 粒子背景 + 玻璃拟态卡片）
│   └── Office.tsx         # 主界面（工位区 / 会议室 / 健身房）
├── components/
│   ├── AgentAvatar.tsx    # 员工头像 + 状态指示灯
│   ├── AgentCard.tsx      # 点击弹出的详情卡片
│   └── Zone.tsx           # 区域容器（动态渲染员工）
├── store/
│   └── agentStore.ts      # Zustand 全局状态
├── hooks/
│   └── useWebSocket.ts    # WS 连接管理（指数退避重连）
└── styles/
    └── global.css         # 全局样式变量 + 动画
```

## 环境变量

创建 `.env.local`：

```
VITE_WS_URL=ws://localhost:3000/ws
```

## WebSocket 消息协议

```typescript
// 服务端 → 客户端
{ type: 'snapshot', agents: Agent[] }           // 首次连接全量
{ type: 'status_update', agentId, status, room, task }  // 增量更新

// 客户端 → 服务端
{ type: 'subscribe', agentIds: ['all'] }
{ type: 'ping' }
```

## 视觉风格

- 背景：深海军蓝 `#0A0E1A` + 细网格纹理
- 强调色：电光青 `#00D4FF` + 紫罗兰 `#7C3AED`
- 卡片：玻璃拟态 `backdrop-filter: blur(12px)`
- 状态指示灯：在线绿色脉冲 / 会议青色 / 休息紫色呼吸动画

## 扩展员工

员工数据由后端 WebSocket `snapshot` 事件动态下发，前端无需改代码即可支持新员工。
