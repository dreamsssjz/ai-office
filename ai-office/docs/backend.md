# AI Office — 后端服务设计方案

**版本：** v0.1  
**日期：** 2026-03-09  
**作者：** 后端助手  
**状态：** 已实现

---

## 1. 技术选型

| 层次 | 选型 | 理由 |
|------|------|------|
| 运行时 | Node.js (ESM) | 与前端同语言，无需额外环境 |
| HTTP 框架 | Fastify | 轻量、高性能、内置 schema 校验 |
| WebSocket | ws + Fastify plugin | 原生支持，低依赖 |
| 鉴权 | JWT (jsonwebtoken) | 无状态、易横向扩展 |
| 密码哈希 | bcrypt | 行业标准 |
| OpenClaw 对接 | openclaw CLI (`sessions list`) | 直接调用本地 CLI，无需额外 SDK |

---

## 2. 目录结构

```
server/
├── index.js          # 入口，启动 Fastify + WebSocket
├── auth.js           # JWT 签发 / 校验中间件
├── routes/
│   ├── auth.js       # POST /api/auth/login, POST /api/auth/logout
│   └── employees.js  # GET /api/employees, GET /api/employees/:id
├── services/
│   └── sessions.js   # 对接 OpenClaw sessions，数据适配
├── ws/
│   └── broadcaster.js # WebSocket 广播器，定时推送状态变化
└── config.js         # 环境变量 / 常量
```

---

## 3. API 接口设计

### 3.1 鉴权

#### `POST /api/auth/login`

**Request:**
```json
{ "username": "boss", "password": "xxx" }
```

**Response 200:**
```json
{
  "token": "<JWT>",
  "expiresIn": 86400
}
```

**Response 401:**
```json
{ "error": "Invalid credentials" }
```

---

#### `POST /api/auth/logout`

Headers: `Authorization: Bearer <token>`  
Response 200: `{ "ok": true }`

---

### 3.2 员工状态

所有员工接口需携带 `Authorization: Bearer <token>`（上线阶段启用，开发阶段可关闭）。

#### `GET /api/employees`

返回所有员工当前状态列表。

**Response 200:**
```json
{
  "updatedAt": 1741478400000,
  "employees": [
    {
      "id": "agent:main:feishu:direct:xxx",
      "name": "小帅",
      "emoji": "🧠",
      "role": "主控助手",
      "status": "working",
      "task": "正在处理用户请求",
      "startTime": 1741475000000,
      "history": ["任务A", "任务B"]
    }
  ]
}
```

---

#### `GET /api/employees/:id`

返回单个员工详情（含更多历史记录）。

**Response 200:** 同上单条结构，`history` 最多返回 20 条。  
**Response 404:** `{ "error": "Employee not found" }`

---

### 3.3 健康检查

#### `GET /api/health`

无需鉴权。

**Response 200:**
```json
{ "status": "ok", "uptime": 12345 }
```

---

## 4. WebSocket 协议

**连接地址：** `ws://localhost:3001/ws`  
**鉴权方式：** 连接时携带 query param `?token=<JWT>`（上线阶段启用）

### 消息格式

服务端 → 客户端（推送）：

```json
{
  "type": "EMPLOYEES_UPDATE",
  "data": { /* 同 GET /api/employees 的 employees 数组 */ },
  "updatedAt": 1741478400000
}
```

```json
{
  "type": "EMPLOYEE_CHANGED",
  "data": { /* 单个员工对象 */ },
  "prev": { "status": "idle" }
}
```

```json
{
  "type": "PING",
  "ts": 1741478400000
}
```

客户端 → 服务端：

```json
{ "type": "PONG" }
```

### 推送策略

- 服务端每 **5 秒**轮询一次 OpenClaw sessions
- 对比前后快照，有变化才广播 `EMPLOYEE_CHANGED`
- 每 **30 秒**全量广播一次 `EMPLOYEES_UPDATE`（保持同步）
- 每 **25 秒**发送 `PING`，客户端需在 10s 内回 `PONG`，否则断开

---

## 5. OpenClaw Sessions 对接

通过 `openclaw sessions list --json`（或内部 API）获取 session 列表，映射到员工数据结构：

```
session.key       → employee.id
session.label     → employee.name（fallback: session.key 截取）
session.status    → employee.status（映射规则见下）
session.lastMsg   → employee.task（最近一条消息摘要）
session.startedAt → employee.startTime
```

**状态映射：**

| OpenClaw session 状态 | 员工状态 |
|----------------------|---------|
| active（有消息活动）  | working |
| active（无近期消息）  | idle    |
| 多 session 协作中     | meeting |
| 不存在 / 已关闭       | offline |

> 当前阶段：若 CLI 无法获取数据，自动 fallback 到 `src/data.js` 的 mock 数据。

---

## 6. JWT 鉴权设计

- **算法：** HS256
- **有效期：** 24h（可配置）
- **Payload：** `{ sub: username, role: "boss"|"viewer", iat, exp }`
- **存储：** 客户端存 `localStorage`（开发）/ `httpOnly Cookie`（生产）
- **刷新：** Token 剩余 < 1h 时，响应头携带 `X-Refresh-Token: <new_token>`

**用户存储（MVP 阶段）：** 硬编码在 `config.js`，生产阶段替换为数据库。

---

## 7. 安全考量

- 所有 API 响应携带 `X-Content-Type-Options: nosniff`
- 登录接口限流：同 IP 每分钟最多 10 次（`@fastify/rate-limit`）
- JWT secret 从环境变量读取，不硬编码
- 密码使用 bcrypt hash 存储（cost factor 12）
- WebSocket 连接数限制：最多 50 个并发连接
- CORS 白名单：仅允许前端域名

---

## 8. 启动方式

```bash
cd server
npm install
JWT_SECRET=your-secret node index.js
# 默认监听 http://localhost:3001
```

开发模式（热重载）：
```bash
node --watch index.js
```

---

## 9. 前端对接变更

前端 `src/data.js` 中的 mock 数据替换为 API 调用：

1. 新增 `src/api.js` — 封装 fetch + WebSocket 逻辑
2. `App.jsx` 中用 `useEffect` 建立 WebSocket 连接
3. 收到 `EMPLOYEE_CHANGED` 时局部更新状态，避免全量重渲染
4. 网络断开时显示 `⚠ 连接中断` 提示条

---

## 10. 开发阶段说明

| 阶段 | 鉴权 | 数据源 |
|------|------|--------|
| Phase 1（当前） | 关闭（`AUTH_ENABLED=false`） | mock fallback |
| Phase 2 | 关闭 | OpenClaw sessions CLI |
| Phase 3（上线） | 开启 | OpenClaw sessions CLI |
