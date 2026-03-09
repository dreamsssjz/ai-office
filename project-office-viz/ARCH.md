# AI 员工可视化办公室 — 技术架构方案

> 版本：v0.1 | 日期：2026-03-09 | 作者：小帅（架构师）

---

## 1. 技术选型

### 前端

| 方案 | Pros | Cons |
|------|------|------|
| **React + Vite + TypeScript**（推荐） | 生态成熟、组件复用强、TS 类型安全、Vite 构建快 | 学习曲线略高于 Vue |
| Vue 3 + Vite | 上手快、模板语法直观 | 大型项目状态管理稍弱 |
| Next.js | SSR/SSG 支持好、SEO 友好 | 本项目无 SEO 需求，引入复杂度偏高 |

**选定：React 18 + Vite + TypeScript**

UI 库：**Tailwind CSS + shadcn/ui**（轻量、可定制）
状态管理：**Zustand**（轻量，适合实时状态频繁更新）
实时通信：**原生 WebSocket**（封装为 hook）

---

### 后端

| 方案 | Pros | Cons |
|------|------|------|
| **Node.js + Fastify**（推荐） | 与 OpenClaw（Node 生态）天然契合、异步性能好、WebSocket 支持成熟 | CPU 密集型任务弱 |
| Python + FastAPI | 异步性能好、类型提示完善 | 与 OpenClaw CLI 集成需跨语言调用 |
| Go + Gin | 高并发、内存占用低 | 开发速度慢，团队成本高 |

**选定：Node.js 22 + Fastify + TypeScript**

原因：OpenClaw 本身是 Node.js 生态，后端可直接 `child_process.exec('openclaw sessions_list')` 或调用其 SDK，无跨语言摩擦。

---

### 数据库

| 方案 | Pros | Cons |
|------|------|------|
| **PostgreSQL**（推荐） | 关系型、JSONB 支持、成熟稳定 | 需要运维 |
| SQLite | 零运维、适合小规模 | 并发写入弱，不适合多实例部署 |
| Redis（辅助） | 极速、适合缓存/会话/pub-sub | 不适合持久化主数据 |

**选定：PostgreSQL（主库）+ Redis（会话缓存 + WebSocket pub/sub）**

---

### 部署方案

| 方案 | Pros | Cons |
|------|------|------|
| **Docker Compose（推荐起步）** | 简单、本地与云一致、易迁移 | 单机，无自动扩容 |
| Kubernetes | 弹性扩容、高可用 | 运维复杂，早期过度设计 |
| Railway / Render | 托管简单、免运维 | 成本随规模上升，定制性弱 |

**选定：Docker Compose（初期）→ 可平滑迁移至 K8s**

反向代理：**Nginx**（SSL 终止 + 静态资源托管）
认证：**JWT + Refresh Token**（无状态，适合互联网部署）

---

## 2. 系统架构图

```
                        ┌─────────────────────────────────────┐
                        │           Internet / CDN             │
                        └──────────────┬──────────────────────┘
                                       │ HTTPS
                        ┌──────────────▼──────────────────────┐
                        │           Nginx (反向代理)            │
                        │   SSL 终止 / 静态资源 / 路由分发       │
                        └──────┬───────────────┬──────────────┘
                               │               │
               ┌───────────────▼───┐   ┌───────▼────────────────┐
               │   前端 (React SPA) │   │   后端 API (Fastify)    │
               │   /dist 静态文件   │   │   :3000                │
               └───────────────────┘   └──┬──────────┬──────────┘
                                          │          │
                              ┌───────────▼──┐  ┌────▼──────────────┐
                              │  PostgreSQL   │  │  Redis            │
                              │  (主数据库)   │  │  (会话/pub-sub)   │
                              └───────────────┘  └───────────────────┘
                                          │
                              ┌───────────▼──────────────────────────┐
                              │        OpenClaw 集成层                │
                              │  定时调用 openclaw sessions_list      │
                              │  解析 agent 状态 → 推送至 Redis       │
                              │  WebSocket Server 广播给前端          │
                              └──────────────────────────────────────┘
```

**数据流（实时状态）：**

```
OpenClaw CLI
    │  每 5s 轮询
    ▼
状态采集 Worker (Node.js)
    │  diff 检测变化
    ▼
Redis Pub/Sub (channel: agent-status)
    │
    ▼
WebSocket Server (Fastify ws plugin)
    │  推送 delta 事件
    ▼
前端 Zustand Store
    │
    ▼
办公室地图 UI 实时更新
```

---

## 3. 核心模块划分

### 后端模块

```
backend/
├── src/
│   ├── auth/           # 登录鉴权（JWT 签发/验证/刷新）
│   ├── agents/         # AI 员工 CRUD（注册、配置、元数据）
│   ├── status/         # 状态采集 Worker + 状态查询接口
│   │   ├── collector.ts    # 调用 openclaw sessions_list
│   │   ├── parser.ts       # 解析原始输出 → 标准化状态
│   │   └── broadcaster.ts  # Redis pub/sub 广播
│   ├── ws/             # WebSocket 服务（连接管理、鉴权、推送）
│   ├── rooms/          # 房间/区域配置（工位、会议室、健身房）
│   └── db/             # 数据库 schema + migrations (Drizzle ORM)
```

### 前端模块

```
frontend/
├── src/
│   ├── pages/
│   │   ├── Login.tsx       # 登录页
│   │   └── Office.tsx      # 主办公室地图页
│   ├── components/
│   │   ├── OfficeMap/      # 办公室平面图（SVG/Canvas）
│   │   ├── AgentAvatar/    # 员工头像（状态指示灯）
│   │   ├── AgentDetail/    # 点击弹出的工作详情面板
│   │   └── RoomZone/       # 区域容器（工位区/会议室/健身房）
│   ├── hooks/
│   │   ├── useWebSocket.ts # WS 连接管理 + 重连
│   │   └── useAgentStatus.ts
│   └── store/
│       └── agentStore.ts   # Zustand 全局状态
```

### 基础设施

```
infra/
├── docker-compose.yml
├── nginx/nginx.conf
└── postgres/init.sql
```

---

## 4. API 接口设计草案

### 认证

| 方法 | 路径 | 描述 |
|------|------|------|
| POST | `/api/auth/login` | 用户名密码登录，返回 JWT |
| POST | `/api/auth/refresh` | 刷新 Access Token |
| POST | `/api/auth/logout` | 吊销 Refresh Token |

### AI 员工

| 方法 | 路径 | 描述 |
|------|------|------|
| GET | `/api/agents` | 获取所有员工列表（含当前状态） |
| GET | `/api/agents/:id` | 获取单个员工详情 |
| POST | `/api/agents` | 注册新 AI 员工 |
| PATCH | `/api/agents/:id` | 更新员工配置（头像、名称等） |
| DELETE | `/api/agents/:id` | 删除员工 |

### 状态

| 方法 | 路径 | 描述 |
|------|------|------|
| GET | `/api/agents/:id/status` | 获取员工当前状态快照 |
| GET | `/api/agents/:id/history` | 获取状态历史（分页） |

### 房间/区域

| 方法 | 路径 | 描述 |
|------|------|------|
| GET | `/api/rooms` | 获取所有区域配置 |
| GET | `/api/rooms/:id/agents` | 获取某区域当前所有员工 |

### WebSocket

```
WS /ws?token=<jwt>

客户端 → 服务端：
{ "type": "subscribe", "agentIds": ["all"] }
{ "type": "ping" }

服务端 → 客户端：
{ "type": "status_update", "agentId": "xxx", "status": "busy", "room": "meeting-room-1", "task": "正在分析数据..." }
{ "type": "snapshot", "agents": [...] }   // 首次连接全量推送
{ "type": "pong" }
```

### 数据结构示例

```typescript
// Agent 状态
interface AgentStatus {
  agentId: string;
  name: string;
  avatar: string;
  status: "idle" | "busy" | "offline" | "break";
  room: "desk" | "meeting-room" | "gym" | null;
  currentTask: string | null;
  sessionId: string | null;
  updatedAt: string; // ISO 8601
}
```

---

## 5. 实时状态同步方案

### 方案选型

**选定：WebSocket（服务端主动推送）+ 首次全量快照**

| 方案 | 延迟 | 服务端压力 | 实现复杂度 | 适合场景 |
|------|------|-----------|-----------|---------|
| 短轮询（setInterval） | 高（取决于间隔） | 高（无效请求多） | 低 | 不推荐 |
| 长轮询 | 中 | 中 | 中 | 降级备选 |
| **WebSocket**（推荐） | 低（<100ms） | 低（连接复用） | 中 | ✅ 本项目 |
| SSE | 低 | 低 | 低 | 单向推送可用，但不支持双向 |

### 同步流程

```
1. 前端建立 WS 连接（携带 JWT 鉴权）
2. 服务端验证 token → 发送全量 snapshot
3. 后端 Worker 每 5s 调用 openclaw sessions_list
4. 解析结果，与上次状态做 diff
5. 有变化 → 发布到 Redis pub/sub
6. WS Server 订阅 Redis → 广播 delta 给所有在线客户端
7. 前端 Zustand store 接收 delta → 局部更新 UI
```

### OpenClaw 集成细节

```typescript
// status/collector.ts
import { exec } from "child_process";

async function fetchOpenClawSessions(): Promise<AgentStatus[]> {
  return new Promise((resolve, reject) => {
    exec("openclaw sessions_list --format json", (err, stdout) => {
      if (err) return reject(err);
      const raw = JSON.parse(stdout);
      resolve(parseToAgentStatus(raw));
    });
  });
}

// 每 5 秒采集一次
setInterval(async () => {
  const current = await fetchOpenClawSessions();
  const deltas = diffStatus(previous, current);
  if (deltas.length > 0) {
    await redis.publish("agent-status", JSON.stringify(deltas));
    previous = current;
  }
}, 5000);
```

### 断线重连策略（前端）

```typescript
// hooks/useWebSocket.ts
// 指数退避重连：1s → 2s → 4s → 8s → max 30s
// 重连成功后服务端重新发送 snapshot，保证状态一致性
```

### 扩展性考虑

- 员工数量增加：WS 推送 delta（非全量），带宽压力不随员工数线性增长
- 多实例部署：Redis pub/sub 作为消息总线，多个 WS Server 实例共享状态
- 历史回放：状态变更写入 PostgreSQL，支持后续审计/分析功能

---

## 附：推荐目录结构

```
project-office-viz/
├── frontend/           # React + Vite
├── backend/            # Fastify + TypeScript
├── infra/              # Docker Compose + Nginx
├── ARCH.md             # 本文档
└── README.md
```

---

*架构随项目演进持续更新。初期优先快速交付，后期按需引入 K8s / 消息队列等重型组件。*
