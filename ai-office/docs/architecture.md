# AI Office — 架构设计文档

> 版本：v0.1 | 日期：2026-03-09 | 作者：技术架构师

---

## 1. 项目概述

像素风 AI 员工办公室可视化界面。核心目标：

- 实时展示所有 AI 员工的工位、状态、当前任务
- 支持多区域（工位区 / 会议室 / 健身房 / 离线区）
- 点击头像查看员工详情
- 后续支持登录鉴权、多人在线访问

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

**结论：** 前端基础框架选型合理，但数据层、后端、实时通信是三个核心缺口，需在 v0.2 阶段补齐。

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
┌─────────▼─────────────────▼────────────────┐
│              API Gateway / BFF              │
│         (Node.js / Hono 或 Express)         │
│  /api/employees   /api/rooms   /auth/*      │
│  WS: /ws/office-state                       │
└─────────┬───────────────────────────────────┘
          │
┌─────────▼───────────────────────────────────┐
│            OpenClaw Sessions API            │
│   (读取各 agent session 的实时状态)           │
└─────────────────────────────────────────────┘
```

### 3.2 前端模块划分

```
src/
├── components/
│   ├── OfficeMap.jsx        # 整体平面图容器
│   ├── Room.jsx             # 单个区域（工位/会议室等）
│   ├── EmployeeCard.jsx     # 员工工位卡片
│   ├── DetailPanel.jsx      # 员工详情弹窗
│   ├── StatusBar.jsx        # 顶部状态栏（在线数/时间）
│   └── LoginModal.jsx       # 登录弹窗（v0.2）
├── hooks/
│   ├── useOfficeState.js    # 封装 WebSocket + 状态同步
│   └── useAuth.js           # 登录态管理（v0.2）
├── store/
│   └── officeStore.js       # Zustand 全局状态（v0.2 引入）
├── api/
│   └── client.js            # REST + WS 请求封装
├── data.js                  # mock 数据（过渡期保留）
└── constants.js             # STATUS_CONFIG 等常量
```

---

## 4. 数据流设计

### 4.1 当前（v0.1 Mock 阶段）

```
data.js (静态) → App.jsx useState → Room → EmployeeCard
```

### 4.2 目标（v0.2 实时阶段）

```
OpenClaw Sessions API
        │
        ▼
   BFF Server (轮询 or 事件订阅)
        │
        ▼ WebSocket push
   useOfficeState hook
        │
        ▼
   Zustand store (employees, rooms)
        │
        ▼
   OfficeMap → Room → EmployeeCard (响应式渲染)
```

**状态更新频率建议：** 5s 轮询兜底 + 事件驱动推送（agent 状态变更时立即推）。

---

## 5. API 设计

### 5.1 REST 接口

```
GET  /api/employees
     → EmployeeDTO[]

GET  /api/employees/:id
     → EmployeeDTO

GET  /api/rooms
     → RoomDTO[]

POST /api/auth/login        (v0.2)
     body: { username, password }
     → { token, expiresAt }

POST /api/auth/logout       (v0.2)
```

### 5.2 EmployeeDTO 数据结构

```typescript
interface EmployeeDTO {
  id: string           // agent session id
  name: string         // 显示名
  emoji: string        // 头像 emoji
  role: string         // 角色描述
  status: 'working' | 'meeting' | 'idle' | 'offline'
  task: string         // 当前任务描述
  color: string        // 主题色（hex）
  roomId: string       // 所在区域
  lastSeen: number     // Unix timestamp
}
```

### 5.3 WebSocket 协议

```
连接：ws://host/ws/office-state?token=<jwt>

Server → Client 消息类型：
  { type: 'snapshot', data: EmployeeDTO[] }   // 初始全量
  { type: 'patch', data: Partial<EmployeeDTO> & { id } }  // 增量更新
  { type: 'ping' }                             // 心跳

Client → Server：
  { type: 'pong' }
```

---

## 6. 鉴权方案（v0.2）

**选型：JWT + HttpOnly Cookie**

- 登录后服务端签发 JWT，写入 HttpOnly Cookie（防 XSS）
- 前端无需手动携带 token，浏览器自动附带
- WebSocket 握手时通过 Cookie 验证（或 query param 传 token）
- Token 有效期：8h，支持 refresh token 静默续期

**Trade-off：**
- ✅ 实现简单，无需额外 session 存储
- ✅ HttpOnly 防止 JS 读取，安全性高
- ⚠️ 多设备登出需维护 token 黑名单（可用 Redis TTL 实现）

---

## 7. 部署方案

### 7.1 本地开发

```bash
# 前端
cd ai-office && npm run dev        # :5173

# BFF（v0.2 后）
cd ai-office-server && npm run dev # :3000
```

### 7.2 生产部署（推荐：单机 Docker Compose）

```yaml
services:
  frontend:
    build: ./ai-office
    # Nginx 静态托管，反代 /api 和 /ws 到 bff
  bff:
    build: ./ai-office-server
    environment:
      - OPENCLAW_API_URL=...
      - JWT_SECRET=...
  redis:
    image: redis:alpine   # token 黑名单 + 状态缓存
```

**Nginx 关键配置：**
```nginx
location /api/ { proxy_pass http://bff:3000; }
location /ws/  {
  proxy_pass http://bff:3000;
  proxy_http_version 1.1;
  proxy_set_header Upgrade $http_upgrade;
  proxy_set_header Connection "upgrade";
}
```

### 7.3 扩展路径

| 阶段 | 方案 |
|------|------|
| 单机（当前） | Docker Compose，一台 VPS 足够 |
| 小团队（<50人） | 同上 + Nginx SSL + Cloudflare CDN |
| 规模化 | 前端 CDN 静态托管，BFF 容器化上 K8s，Redis Cluster |

---

## 8. 非功能性指标

| 指标 | 目标 | 实现手段 |
|------|------|----------|
| 首屏加载 | < 1.5s | Vite 代码分割，静态资源 CDN |
| 状态延迟 | < 3s | WebSocket 事件驱动推送 |
| 可用性 | 99.5% | Docker 健康检查 + 自动重启 |
| 安全 | OWASP Top 10 基础防护 | JWT HttpOnly、CORS 白名单、Rate Limit |

---

## 9. 开发路线图

```
v0.1（当前）  静态 mock 数据，像素风 UI 原型
     │
v0.2          BFF + WebSocket 实时数据接入 OpenClaw Sessions API
     │
v0.3          登录鉴权（JWT + HttpOnly Cookie）
     │
v0.4          Docker 部署，Nginx SSL，生产就绪
```

---

## 10. 主要风险与缓解

| 风险 | 影响 | 缓解措施 |
|------|------|----------|
| OpenClaw Sessions API 变更 | 数据层断裂 | BFF 做适配层，前端不直连 |
| WebSocket 连接不稳定 | 状态显示滞后 | 5s 轮询兜底 + 断线自动重连 |
| 单点故障（单机部署） | 服务中断 | Docker 自动重启，定期备份 |
| 鉴权缺失期间暴露 | 数据泄露 | v0.3 前仅内网访问，不对外暴露 |
