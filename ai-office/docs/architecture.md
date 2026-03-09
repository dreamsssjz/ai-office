# AI Office — 架构设计文档

> 版本：v0.2 | 日期：2026-03-09 | 作者：技术架构师
> 变更：补充公网部署方案、RBAC 权限设计、OpenClaw Sessions API 数据结构定义

---

## 1. 项目概述

像素风 AI 员工办公室可视化界面。核心目标：

- 实时展示所有 AI 员工的工位、状态、当前任务
- 支持多区域（工位区 / 会议室 / 健身房 / 离线区）
- 点击头像查看员工详情
- 公网可访问，支持管理员 / 只读访客两种角色

---

## 2. 现有技术栈评审

| 层级 | 当前选型 | 评价 |
|------|----------|------|
| 前端框架 | React 19 + Vite 7 | ✅ 合理，生态成熟，HMR 快 |
| 样式 | Tailwind CSS v4 | ✅ 合理，像素风 CSS 自定义扩展性好 |
| 数据层 | 静态 `data.js` mock | ⚠️ 仅适合原型阶段，需替换为实时数据源 |
| 状态管理 | `useState` 局部状态 | ⚠️ 当前够用，规模扩大后需升级 |
| 后端 | 无 | ❌ 缺失，需补充 |
| 实时通信 | 无 | ❌ 缺失，员工状态需实时推送 |
| 鉴权 | 无 | ❌ 缺失，上线前必须补充 |

---

## 3. 目标架构

### 3.1 整体分层

```
┌─────────────────────────────────────────────┐
│                  Browser                    │
│  ┌──────────────────────────────────────┐   │
│  │         React SPA (Vite)             │   │
│  │  OfficeMap → Room → EmployeeCard     │   │
│  │  DetailPanel  │  StatusBar           │   │
│  └──────┬─────────────────┬────────────┘   │
│         │ REST (初始加载)   │ WebSocket      │
└─────────┼─────────────────┼────────────────┘
          │                 │
          ▼ HTTPS / WSS (公网，Cloudflare Tunnel 或 VPS 反代)
┌─────────────────────────────────────────────┐
│              API Gateway / BFF              │
│         (Node.js / Hono)                    │
│  /api/employees   /api/rooms   /auth/*      │
│  WS: /ws/office-state                       │
└─────────┬───────────────────────────────────┘
          │ 本机 loopback（127.0.0.1）
┌─────────▼───────────────────────────────────┐
│         OpenClaw Gateway (本机)             │
│   ws://127.0.0.1:18789  ·  auth token       │
│   Sessions API / Agent 状态读取              │
└─────────────────────────────────────────────┘
```

### 3.2 前端模块划分

```
src/
├── components/
│   ├── OfficeMap.jsx        # 整体平面图容器
│   ├── Room.jsx             # 单个区域（工位/会议室等）
│   ├── EmployeeCard.jsx     # 员工工位卡片
│   ├── DetailPanel.jsx      # 员工详情弹窗（权限感知）
│   ├── StatusBar.jsx        # 顶部状态栏（在线数/时间）
│   └── LoginModal.jsx       # 登录弹窗
├── hooks/
│   ├── useOfficeState.js    # 封装 WebSocket + 状态同步
│   └── useAuth.js           # 登录态 + 角色管理
├── store/
│   └── officeStore.js       # Zustand 全局状态
├── api/
│   └── client.js            # REST + WS 请求封装
├── data.js                  # mock 数据（过渡期保留）
└── constants.js             # STATUS_CONFIG 等常量
```

---

## 4. 公网部署方案

> 背景：Mac mini 在家/办公室局域网（当前 IP 192.168.1.133），无固定公网 IP，Tailscale 未启用。

### 方案对比

| 方案 | 原理 | 优点 | 缺点 | 推荐度 |
|------|------|------|------|--------|
| **A. Cloudflare Tunnel** | cloudflared 在本机建立出站隧道，流量经 CF 边缘节点转发 | 零端口映射、免费、自带 HTTPS、抗 DDoS、隐藏真实 IP | 依赖 Cloudflare 服务可用性 | ⭐⭐⭐⭐⭐ **首选** |
| B. 路由器端口映射 + DDNS | 路由器 NAT 穿透，DDNS 跟踪动态 IP | 完全自控 | 暴露家庭 IP、需路由器权限、IP 变动有延迟 | ⭐⭐ |
| C. 轻量 VPS 反代 | VPS 做公网入口，SSH 隧道或 frp 转发到 Mac mini | 固定 IP、可控 | 多一跳延迟、需维护 VPS | ⭐⭐⭐ |
| D. Tailscale Funnel | Tailscale 提供公网入口 | 简单、安全 | 需开启 Tailscale，当前未启用 | ⭐⭐⭐⭐ |

### 推荐方案：Cloudflare Tunnel（方案 A）

**理由：** 无需改动路由器、不暴露家庭 IP、免费额度足够、HTTPS 自动签发、WebSocket 原生支持。

#### 部署拓扑

```
外网用户
    │ HTTPS/WSS
    ▼
Cloudflare 边缘节点（全球 CDN）
    │ 加密隧道（QUIC/HTTP2）
    ▼
cloudflared daemon（运行在 Mac mini）
    │ 本机转发
    ▼
Nginx（Mac mini :443/:80）
    ├── /          → 前端静态文件（:5173 build 产物）
    ├── /api/      → BFF（:3000）
    └── /ws/       → BFF WebSocket（:3000）
```

#### 关键配置步骤

```bash
# 1. 安装 cloudflared
brew install cloudflared

# 2. 登录并创建 Tunnel
cloudflared tunnel login
cloudflared tunnel create ai-office

# 3. 配置文件 ~/.cloudflared/config.yml
tunnel: <TUNNEL_ID>
credentials-file: ~/.cloudflared/<TUNNEL_ID>.json
ingress:
  - hostname: office.yourdomain.com
    service: http://localhost:80
  - service: http_status:404

# 4. 注册 DNS（自动在 CF 创建 CNAME）
cloudflared tunnel route dns ai-office office.yourdomain.com

# 5. 作为 LaunchAgent 常驻运行
cloudflared service install
```

#### Nginx 本机配置

```nginx
server {
  listen 80;
  server_name office.yourdomain.com;

  # 前端静态文件
  root /path/to/ai-office/dist;
  index index.html;
  try_files $uri $uri/ /index.html;

  # BFF API
  location /api/ {
    proxy_pass http://127.0.0.1:3000;
    proxy_set_header X-Real-IP $remote_addr;
  }

  # WebSocket
  location /ws/ {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_read_timeout 3600s;
  }
}
```

> **注意：** Cloudflare Tunnel 本身终结 TLS，Mac mini 本地 Nginx 只需监听 HTTP 80，无需自签证书。

#### 备选：VPS 反代（方案 C）

如果已有 VPS 或需要更强控制权，用 frp 做内网穿透：

```ini
# frps.ini（VPS 端）
[common]
bind_port = 7000
token = <strong-secret>

# frpc.ini（Mac mini 端）
[common]
server_addr = <VPS_IP>
server_port = 7000
token = <strong-secret>

[ai-office-http]
type = http
local_port = 80
custom_domains = office.yourdomain.com
```

---

## 5. 权限设计（RBAC）

### 5.1 角色定义

| 角色 | 标识 | 获取方式 | 说明 |
|------|------|----------|------|
| 管理员 | `admin` | 账号密码登录 | 老板及核心成员，账号预置在服务端配置 |
| 只读访客 | `guest` | 访客链接 / 密码登录 | 外部人员，只能看，不能操作 |
| 未登录 | `anonymous` | 无 | 直接拒绝访问，跳转登录页 |

> 当前规模无需数据库存用户，管理员账号写在服务端环境变量，访客用共享密码或 invite token。

### 5.2 权限矩阵

| 功能 | anonymous | guest | admin |
|------|-----------|-------|-------|
| 查看办公室平面图 | ❌ | ✅ | ✅ |
| 查看员工状态/区域 | ❌ | ✅ | ✅ |
| 点击查看员工详情（基础） | ❌ | ✅ | ✅ |
| 查看员工当前任务详情 | ❌ | ✅ | ✅ |
| 查看 session token / 内部 ID | ❌ | ❌ | ✅ |
| 查看系统日志 / 历史任务 | ❌ | ❌ | ✅ |
| 手动触发员工状态刷新 | ❌ | ❌ | ✅ |
| 管理访客 invite token | ❌ | ❌ | ✅ |

### 5.3 鉴权流程

```
用户访问 office.yourdomain.com
        │
        ▼
   BFF 中间件检查 JWT Cookie
        │
   ┌────┴────┐
   │ 无/过期  │ 有效
   ▼         ▼
 返回 401   解析 role
 前端跳      │
 转登录页  ┌─┴──────────┐
          │ guest      │ admin
          ▼            ▼
       只读视图    完整视图 + 管理操作
```

### 5.4 JWT Payload 结构

```typescript
interface JWTPayload {
  sub: string        // 用户标识（admin / guest-<token>）
  role: 'admin' | 'guest'
  iat: number        // 签发时间
  exp: number        // 过期时间（admin: 8h，guest: 24h）
}
```

### 5.5 访客 Invite Token 机制

- 管理员在后台生成一次性或限时 invite token（如 `?invite=abc123`）
- 访客访问带 token 的链接，BFF 验证后签发 guest JWT
- Token 存储在 BFF 内存或 Redis，支持撤销
- 无需访客注册账号，降低使用门槛

### 5.6 前端权限感知

```typescript
// useAuth hook 暴露 role，组件按需渲染
const { role } = useAuth()

// 示例：管理员专属字段
{role === 'admin' && <div>Session ID: {employee.sessionId}</div>}

// 示例：管理员操作按钮
{role === 'admin' && <button onClick={refreshStatus}>刷新状态</button>}
```

---

## 6. OpenClaw Sessions API 数据结构定义

> 本节由架构师主导定义，后端按此实现 BFF 的数据适配层。

### 6.1 OpenClaw 原始数据（BFF 读取层）

BFF 通过 OpenClaw Gateway WebSocket（`ws://127.0.0.1:18789`，需 auth token）读取 agent session 状态。

**原始 Session 对象（来自 OpenClaw）：**

```typescript
interface OCSession {
  key: string              // e.g. "agent:main:feishu:direct:ou_xxx"
  kind: 'direct' | 'group'
  agentId: string          // e.g. "main", "architect", "backend"
  channel: string          // e.g. "feishu"
  model: string            // e.g. "claude-sonnet-4-6"
  tokenUsage: {
    used: number
    limit: number
    pct: number            // 百分比 0-100
  }
  lastActiveAt: number     // Unix timestamp (ms)
  status: 'active' | 'idle' | 'offline'
  currentTask?: string     // 最近一条 user message 摘要（可选）
}
```

### 6.2 BFF 适配层：Agent 配置表

Agent 的展示信息（名字、emoji、颜色、角色）不来自 OpenClaw，由 BFF 维护一份静态配置，与 agentId 映射：

```typescript
// server/config/agents.ts
export const AGENT_PROFILES: Record<string, AgentProfile> = {
  main: {
    name: '小帅',
    emoji: '🧠',
    role: '主控助手',
    color: '#4ade80',
    roomMap: { active: 'working', idle: 'idle', offline: 'offline' },
  },
  architect: {
    name: '小构',
    emoji: '🏗️',
    role: '技术架构师',
    color: '#a78bfa',
    roomMap: { active: 'working', idle: 'idle', offline: 'offline' },
  },
  backend: {
    name: '小后',
    emoji: '⚙️',
    role: '后端工程师',
    color: '#34d399',
    roomMap: { active: 'working', idle: 'idle', offline: 'offline' },
  },
  frontend: {
    name: '小前',
    emoji: '🎨',
    role: '前端工程师',
    color: '#60a5fa',
    roomMap: { active: 'working', idle: 'idle', offline: 'offline' },
  },
  designer: {
    name: '小设',
    emoji: '✏️',
    role: 'UI 设计师',
    color: '#f472b6',
    roomMap: { active: 'working', idle: 'idle', offline: 'offline' },
  },
  analyst: {
    name: '小研',
    emoji: '🔍',
    role: '调研分析师',
    color: '#fbbf24',
    roomMap: { active: 'working', idle: 'meeting', offline: 'offline' },
  },
  tester: {
    name: '小测',
    emoji: '🧪',
    role: '测试工程师',
    color: '#fb923c',
    roomMap: { active: 'working', idle: 'idle', offline: 'offline' },
  },
}
```

### 6.3 BFF 输出：EmployeeDTO（前端消费）

BFF 将 OCSession + AgentProfile 合并，输出统一的 EmployeeDTO：

```typescript
interface EmployeeDTO {
  // 展示信息（来自 AgentProfile）
  id: string               // agentId，e.g. "main"
  name: string             // 显示名，e.g. "小帅"
  emoji: string            // 头像 emoji
  role: string             // 角色描述
  color: string            // 主题色（hex）

  // 状态信息（来自 OCSession 映射）
  status: 'working' | 'meeting' | 'idle' | 'offline'
  roomId: 'working' | 'meeting' | 'gym' | 'offline'
  task: string             // 当前任务描述（截断至 100 字）
  lastSeen: number         // Unix timestamp (ms)

  // 管理员专属字段（guest 角色时 BFF 不返回）
  _admin?: {
    sessionKey: string     // 完整 session key
    model: string          // 使用的模型
    tokenUsage: {
      used: number
      limit: number
      pct: number
    }
    channel: string
  }
}
```

### 6.4 状态映射规则

```typescript
// OCSession.status → EmployeeDTO.status 映射逻辑
function mapStatus(session: OCSession): EmployeeDTO['status'] {
  const minutesSinceActive = (Date.now() - session.lastActiveAt) / 60000

  if (minutesSinceActive > 60) return 'offline'
  if (minutesSinceActive > 15) return 'idle'
  if (session.status === 'active') return 'working'
  return 'idle'
}

// 特殊规则：多个 agent 同时 active 且 task 包含"讨论/会议"关键词 → meeting
// 由 BFF 在聚合层判断，不依赖 OpenClaw 原始字段
```

### 6.5 RoomDTO

```typescript
interface RoomDTO {
  id: 'working' | 'meeting' | 'gym' | 'offline'
  title: string            // e.g. "工位区"
  icon: string             // e.g. "🖥️"
  color: string            // 主题色
  bg: string               // 背景色
  employeeIds: string[]    // 当前在此区域的 employee id 列表
}
```

### 6.6 完整 REST 接口定义

```
# 认证
POST /api/auth/login
     body: { username: string, password: string }
     → 200: { role: 'admin' | 'guest', expiresAt: number }
       (JWT 写入 HttpOnly Cookie: ai_office_token)

POST /api/auth/guest
     body: { inviteToken: string }
     → 200: { role: 'guest', expiresAt: number }

POST /api/auth/logout
     → 200: {}  (清除 Cookie)

GET  /api/auth/me
     → 200: { role: 'admin' | 'guest', sub: string }

# 数据（需登录）
GET  /api/employees
     → 200: EmployeeDTO[]
     (admin 返回含 _admin 字段，guest 不含)

GET  /api/employees/:id
     → 200: EmployeeDTO

GET  /api/rooms
     → 200: RoomDTO[]

# 管理员专属
POST /api/admin/invite
     body: { expiresIn?: number }   // 秒，默认 86400
     → 200: { token: string, expiresAt: number }

DELETE /api/admin/invite/:token
     → 200: {}

POST /api/admin/refresh
     → 200: {}  // 强制 BFF 重新拉取 OpenClaw 状态
```

### 6.7 WebSocket 协议

```
连接：wss://office.yourdomain.com/ws/office-state
      Cookie 自动携带 JWT（HttpOnly）

Server → Client：
  { type: 'snapshot', data: { employees: EmployeeDTO[], rooms: RoomDTO[] } }
  { type: 'employee:patch', data: Partial<EmployeeDTO> & { id: string } }
  { type: 'ping', ts: number }

Client → Server：
  { type: 'pong', ts: number }

断线重连策略：指数退避，初始 1s，最大 30s，最多重试 10 次
```

---

## 7. 数据流设计

### 7.1 当前（v0.1 Mock 阶段）

```
data.js (静态) → App.jsx useState → Room → EmployeeCard
```

### 7.2 目标（v0.2 实时阶段）

```
OpenClaw Gateway (ws://127.0.0.1:18789)
        │ 本机 loopback，auth token
        ▼
   BFF Server（轮询 5s + 事件驱动）
        │ 合并 AgentProfile 配置
        ▼ WebSocket push (wss)
   useOfficeState hook
        │
        ▼
   Zustand store (employees, rooms)
        │
        ▼
   OfficeMap → Room → EmployeeCard（响应式渲染，权限感知）
```

---

## 8. 非功能性指标

| 指标 | 目标 | 实现手段 |
|------|------|----------|
| 首屏加载 | < 1.5s | Vite 代码分割，Cloudflare CDN 缓存静态资源 |
| 状态延迟 | < 5s | WebSocket 事件驱动 + 5s 轮询兜底 |
| 可用性 | 99%+ | cloudflared LaunchAgent 自动重启，BFF PM2 守护 |
| 安全 | OWASP Top 10 基础防护 | JWT HttpOnly、CORS 白名单、Rate Limit、CF WAF |
| 公网暴露面 | 最小化 | 仅 cloudflared 出站隧道，Mac mini 不开放入站端口 |

---

## 9. 开发路线图

```
v0.1（当前）  静态 mock 数据，像素风 UI 原型
     │
v0.2          BFF + WebSocket 实时接入 OpenClaw Sessions API
              AgentProfile 配置表，状态映射逻辑
     │
v0.3          JWT 鉴权（admin / guest），Invite Token 机制
              前端权限感知渲染
     │
v0.4          Cloudflare Tunnel 公网部署
              PM2 守护 BFF，cloudflared LaunchAgent
     │
v0.5          管理员后台：invite 管理、手动刷新、日志查看
```

---

## 10. 主要风险与缓解

| 风险 | 影响 | 缓解措施 |
|------|------|----------|
| OpenClaw Sessions API 变更 | 数据层断裂 | BFF 做适配层，前端不直连；AgentProfile 独立配置 |
| Cloudflare 服务中断 | 公网不可访问 | 可临时切换 VPS 反代方案（frp），本地访问不受影响 |
| WebSocket 连接不稳定 | 状态显示滞后 | 5s 轮询兜底 + 指数退避重连 |
| JWT 泄露 | 未授权访问 | HttpOnly Cookie 防 XSS；短有效期；CF WAF 限速 |
| Mac mini 宕机 | 服务中断 | macOS 自动登录 + LaunchAgent 开机自启 |
| 访客权限过宽 | 内部信息泄露 | admin 专属字段在 BFF 层过滤，不依赖前端隐藏 |
