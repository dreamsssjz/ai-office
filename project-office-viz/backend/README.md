# office-viz backend

AI 员工可视化办公室 — 后端服务

## 技术栈

- Node.js 22 + Fastify 4
- PostgreSQL（主数据库）
- Redis（预留，pub/sub 扩展用）
- WebSocket（`@fastify/websocket`）
- JWT 鉴权（`@fastify/jwt`）

## 快速启动

```bash
# 1. 安装依赖
npm install

# 2. 配置环境变量
cp .env.example .env
# 编辑 .env，填写 DATABASE_URL、JWT_SECRET 等

# 3. 初始化数据库
psql $DATABASE_URL -f db/init.sql

# 4. 初始化管理员密码（首次运行后执行）
curl -X POST http://localhost:3000/api/auth/init-admin \
  -H 'Content-Type: application/json' \
  -d '{"password":"your_password"}'

# 5. 启动服务
npm start
# 或开发模式（文件变更自动重启）
npm run dev
```

## API 一览

| 方法 | 路径 | 说明 | 鉴权 |
|------|------|------|------|
| POST | `/api/auth/login` | 登录，返回 JWT | 否 |
| POST | `/api/auth/init-admin` | 初始化管理员密码 | 否 |
| GET | `/api/agents` | 所有 agent 列表+状态 | JWT |
| GET | `/api/agents/:id` | 单个 agent 详情 | JWT |
| GET | `/api/agents/:id/history` | 状态历史 | JWT |
| GET | `/api/zones` | 区域配置列表 | JWT |
| GET | `/api/zones/:id/agents` | 区域内的 agent | JWT |
| GET | `/health` | 健康检查 | 否 |
| WS | `/ws?token=<jwt>` | WebSocket 实时推送 | JWT |

## WebSocket 消息格式

**服务端 → 客户端：**

```json
// 首次连接全量快照
{ "type": "snapshot", "agents": [...] }

// 状态变化增量推送
{ "type": "status_update", "deltas": [
  { "agentId": "uuid", "name": "小帅", "status": "working", "previousStatus": "idle", "updatedAt": "..." }
]}

// 心跳响应
{ "type": "pong" }
```

**客户端 → 服务端：**

```json
{ "type": "ping" }
```

## 状态采集

服务启动后每 5 秒（可通过 `COLLECTOR_INTERVAL` 调整）执行：

1. `openclaw agents list` — 获取 agent 列表和状态
2. `openclaw channels status` — 获取 channel 状态
3. diff 与上次快照，有变化则更新数据库并通过 WebSocket 广播

## 目录结构

```
backend/
├── src/
│   ├── index.js    # 入口，Fastify 初始化 + 路由注册
│   ├── auth.js     # JWT 鉴权 + 登录路由
│   ├── agents.js   # agent 状态采集 + 数据库操作
│   ├── ws.js       # WebSocket 连接管理 + 广播
│   └── db.js       # PostgreSQL 连接池
├── db/
│   └── init.sql    # 建表脚本
├── .env.example
└── package.json
```
