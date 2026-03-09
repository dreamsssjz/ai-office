# 测试报告 · AI 员工可视化办公室

> 审查日期：2026-03-09 | 审查人：测试工程师（AI）| 版本：v0.1

---

## 一、潜在 Bug 与风险点

### 🔴 高危

#### H1 — 密码使用 SHA-256 明文哈希，无盐值保护
**位置**：`backend/src/auth.js` → `hashPassword()`

```js
function hashPassword(password) {
  return createHash('sha256').update(`office-viz:${password}`).digest('hex');
}
```

**问题**：固定前缀 `office-viz:` 相当于全局盐，所有用户共用同一盐值。SHA-256 速度极快，彩虹表攻击和暴力破解成本极低。PRD 中也明确建议使用 bcrypt，但代码注释写"生产环境建议换 bcrypt"却未实施。

**风险**：数据库泄露后，所有用户密码可被快速破解。

**建议**：替换为 `bcrypt`（cost factor ≥ 12）或 `argon2`。

---

#### H2 — CORS 配置为 `origin: '*'`，允许任意来源跨域
**位置**：`backend/src/index.js`

```js
await app.register(fastifyCors, { origin: '*' });
```

**问题**：任何域名都可以向后端发起跨域请求，结合 JWT 存储在 localStorage，存在 CSRF 风险（虽然 JWT 不像 Cookie 那样自动携带，但配合 XSS 可完整利用）。

**建议**：限制为前端实际部署域名，如 `origin: ['https://your-domain.com']`。

---

#### H3 — WebSocket 鉴权逻辑存在双重验证冗余且可能失效
**位置**：`backend/src/ws.js`

```js
try {
  req.jwtVerify({ onlyCookie: false }); // 这行验证的是 Authorization header，不是 query token
  app.jwt.verify(token);                // 这行才是真正验证 query token
} catch (err) {
  socket.close(1008, 'Invalid token');
  return;
}
```

**问题**：`req.jwtVerify()` 默认从 `Authorization` header 读取 token，而 WS 连接通过 query string 传 token，header 中不存在 JWT，`req.jwtVerify()` 会抛出异常，导致合法连接被拒绝。实际上只有 `app.jwt.verify(token)` 在起作用，但 `req.jwtVerify()` 的异常会被 catch 捕获，使得整个 try-catch 逻辑混乱。

**建议**：移除 `req.jwtVerify()` 调用，仅保留 `app.jwt.verify(token)` 并正确处理返回值。

---

#### H4 — 登录接口无频率限制，存在暴力破解风险
**位置**：`backend/src/auth.js` → `POST /api/auth/login`

**问题**：无任何 rate limiting 保护，攻击者可无限次尝试密码。PRD 风险点中已标注此问题，但代码未实现。

**建议**：使用 `@fastify/rate-limit` 插件，对登录接口限制为每 IP 每分钟最多 5 次。

---

### 🟡 中危

#### M1 — `/api/auth/init-admin` 接口无鉴权保护
**位置**：`backend/src/auth.js`

**问题**：该接口允许任何人（未登录）调用来初始化管理员密码，虽然有"占位符检查"保护，但逻辑依赖数据库中特定字符串，属于脆弱的安全假设。若数据库被重置或占位符被意外修改，攻击者可重置管理员密码。

**建议**：该接口应仅在首次部署时通过环境变量或 CLI 工具执行，或添加 IP 白名单限制。

---

#### M2 — 历史记录接口 `limit/offset` 参数未做类型校验和上限限制
**位置**：`backend/src/index.js`

```js
const { limit = 50, offset = 0 } = req.query;
// 直接传入 SQL，未校验类型
await query(`... LIMIT $2 OFFSET $3`, [req.params.id, limit, offset]);
```

**问题**：`req.query` 中的参数均为字符串类型，传入 `pg` 时虽然会做类型转换，但若传入 `limit=99999999` 可导致大量数据返回，造成 DoS。

**建议**：添加 schema 校验，限制 `limit` 最大值（如 200），并确保 `offset` 为非负整数。

---

#### M3 — 前端 `status_update` 消息处理与后端广播格式不一致
**位置**：`frontend/src/hooks/useWebSocket.ts` vs `backend/src/ws.js`

后端广播格式（`broadcastDeltas`）：
```json
{ "type": "status_update", "deltas": [{ "agentId": "...", "status": "...", ... }] }
```

前端处理逻辑：
```js
} else if (msg.type === 'status_update') {
  updateAgent(msg.agentId, {   // ❌ 直接读 msg.agentId，但后端发的是 msg.deltas 数组
    status: msg.status,
    location: msg.room,        // ❌ 后端字段是 location，前端读的是 room
    ...
  })
}
```

**问题**：前端期望 `msg.agentId` 和 `msg.status`，但后端发送的是 `msg.deltas` 数组。字段名 `room` vs `location` 也不匹配。这会导致实时状态更新完全失效，员工状态永远不会在前端更新。

**建议**：前端应遍历 `msg.deltas` 数组，逐个调用 `updateAgent`；或后端改为单条推送格式。

---

#### M4 — `agents.js` 中 `syncToDatabase` 引用了不存在的 `agent.location` 字段
**位置**：`backend/src/agents.js`

```js
await query(
  `INSERT INTO agent_status_logs (agent_id, status, location) VALUES ($1, $2, $3)`,
  [agent.id, info.status, agent.location || null]  // ❌ agent 来自 SELECT，未查询 location 字段
);
```

**问题**：SELECT 语句只查询了 `id, status, current_task`，`agent.location` 为 `undefined`，历史日志中 location 字段始终为 null。

**建议**：在 SELECT 中加入 `location` 字段。

---

#### M5 — 前端鉴权守卫仅检查 token 是否存在，不验证有效性
**位置**：`frontend/src/App.tsx` → `PrivateRoute`

```js
const token = localStorage.getItem('token')
return token ? <>{children}</> : <Navigate to="/login" replace />
```

**问题**：只要 localStorage 中有任意字符串，就视为已登录。过期 token、伪造 token 均可绕过前端路由守卫（虽然 API 请求会被后端拒绝，但页面会正常渲染，造成体验问题）。

**建议**：在 token 存在时，额外检查 JWT payload 的 `exp` 字段是否过期；或在 App 初始化时调用一次 `/api/agents` 验证 token 有效性。

---

#### M6 — `useWebSocket` 中 token 直接拼接到 URL，存在日志泄露风险
**位置**：`frontend/src/hooks/useWebSocket.ts`

```js
const url = `${WS_URL}?token=${token}`
```

**问题**：token 出现在 URL query string 中，会被浏览器历史记录、服务器访问日志、代理日志记录，存在 token 泄露风险。

**建议**：WebSocket 建立后通过首条消息发送 token 进行鉴权，而非放在 URL 中。

---

#### M7 — `AgentCard` 中"发送指令"和"查看详情"按钮无任何功能实现
**位置**：`frontend/src/components/AgentCard.tsx`

**问题**：两个按钮没有 `onClick` 处理器，点击无任何响应，属于未完成功能但已展示给用户，可能造成困惑。

**建议**：添加 `disabled` 状态或 TODO 提示，或实现基本功能。

---

### 🟢 低危

#### L1 — `previousSnapshot` 使用模块级变量，多进程/重启后状态丢失
**位置**：`backend/src/agents.js`

```js
let previousSnapshot = new Map(); // 进程重启后清空
```

**问题**：服务重启后，所有 agent 的 `previousStatus` 变为 `undefined`，首次采集时所有 agent 都会触发"状态变化"，产生大量无效的历史日志记录和 WS 广播。

**建议**：启动时从数据库读取当前状态初始化 `previousSnapshot`。

---

#### L2 — `parseAgentsList` 解析逻辑脆弱，依赖固定列数和空格分隔
**位置**：`backend/src/agents.js`

**问题**：若 `openclaw agents list` 输出格式变化（如列名变更、列数增减），解析会静默失败，不会报错，导致状态采集中断但无告警。

**建议**：增加解析结果的基本校验，若解析结果为空且原始输出非空，应记录警告日志。

---

#### L3 — 前端 `AgentAvatar` 中图片加载失败无 fallback 处理
**位置**：`frontend/src/components/AgentAvatar.tsx`

```js
{agent.avatar.startsWith('http') ? (
  <img src={agent.avatar} alt={agent.name} ... />
) : (
  agent.avatar
)}
```

**问题**：若图片 URL 404 或加载失败，会显示破损图片图标，无 fallback 到 emoji 或首字母头像。

**建议**：添加 `onError` 处理，降级显示 emoji 或名字首字母。

---

#### L4 — `AgentStatus` 类型定义中包含 `break` 状态，但后端枚举不包含此值
**位置**：`frontend/src/store/agentStore.ts` vs `backend/db/init.sql`

前端：`'working' | 'meeting' | 'break' | 'idle' | 'offline'`
后端 DB：`working | meeting | idle | offline | maintenance`

**问题**：前端有 `break`，后端有 `maintenance`，两端枚举不一致，可能导致未知状态无法正确渲染。

**建议**：统一前后端状态枚举定义，建议以后端数据库为准。

---

#### L5 — `ioredis` 在 `package.json` 中声明为依赖，但代码中未使用
**位置**：`backend/package.json`

**问题**：引入了未使用的依赖，增加了攻击面和包体积。

**建议**：移除 `ioredis` 依赖，待实际使用时再引入。

---

## 二、关键测试用例清单

### 2.1 功能测试

| ID | 模块 | 测试场景 | 预期结果 |
|----|------|----------|----------|
| FT-01 | 登录 | 正确用户名+密码登录 | 返回 JWT token，跳转 /office |
| FT-02 | 登录 | 错误密码登录 | 返回 401，显示错误提示 |
| FT-03 | 登录 | 禁用账号登录（is_active=false） | 返回 401，提示账号不可用 |
| FT-04 | 鉴权 | 携带有效 JWT 访问 /api/agents | 返回 200 和员工列表 |
| FT-05 | 鉴权 | 不携带 token 访问 /api/agents | 返回 401 |
| FT-06 | 鉴权 | 携带过期 JWT 访问 /api/agents | 返回 401 |
| FT-07 | 员工列表 | 数据库有 3 个 active agent | 返回 3 条记录，含 zone_name |
| FT-08 | 员工详情 | 查询存在的 agent id | 返回完整 agent 信息 |
| FT-09 | 员工详情 | 查询不存在的 agent id | 返回 404 |
| FT-10 | 历史记录 | 查询有历史的 agent | 返回按时间倒序的日志列表 |
| FT-11 | 区域列表 | 查询所有 active 区域 | 返回 3 个默认区域 |
| FT-12 | WebSocket | 携带有效 token 建立 WS 连接 | 连接成功，收到 snapshot 消息 |
| FT-13 | WebSocket | 不携带 token 建立 WS 连接 | 连接被关闭（code 1008） |
| FT-14 | WebSocket | 发送 ping 消息 | 收到 pong 响应 |
| FT-15 | 状态采集 | agent 状态从 idle 变为 working | WS 广播 status_update，数据库更新 |
| FT-16 | 前端路由 | 未登录访问 /office | 跳转到 /login |
| FT-17 | 前端路由 | 已登录访问 /login | 可正常访问（无自动跳转） |
| FT-18 | 前端 UI | 点击员工头像 | 弹出 AgentCard 详情卡片 |
| FT-19 | 前端 UI | 点击 AgentCard 外部区域 | 卡片关闭 |
| FT-20 | 前端 UI | 点击退出按钮 | 清除 token，跳转 /login |
| FT-21 | 健康检查 | GET /health | 返回 `{ ok: true, ts: "..." }` |

---

### 2.2 边界测试

| ID | 场景 | 输入 | 预期结果 |
|----|------|------|----------|
| BT-01 | 员工数量为 0 | 数据库无 active agent | 前端显示"暂无员工"，不崩溃 |
| BT-02 | 区域员工超过 12 人 | 13 个 agent 在同一区域 | 显示 12 个头像 + "+1" 折叠标签 |
| BT-03 | 历史记录分页 | limit=1, offset=0 | 返回最新 1 条记录 |
| BT-04 | 历史记录分页 | limit=0 | 返回空数组，不报错 |
| BT-05 | 超大 limit | limit=99999 | 应被限制或正常返回（当前无限制，属于 Bug） |
| BT-06 | 用户名最大长度 | 64 字符用户名 | 正常登录 |
| BT-07 | 密码最小长度 | init-admin 接口传 5 字符密码 | 返回 400（schema minLength=6） |
| BT-08 | agent.avatar 为 URL | 图片 URL 404 | 显示 fallback（当前无处理，属于 Bug） |
| BT-09 | WS 并发连接 | 100 个客户端同时连接 | 所有客户端均收到 snapshot |
| BT-10 | taskProgress 边界 | taskProgress=0 | 进度条宽度为 0%，不显示负值 |
| BT-11 | taskProgress 边界 | taskProgress=100 | 进度条满格 |
| BT-12 | recentActivity 为空 | agent.recentActivity=[] | 最近活动区域显示空，不崩溃 |
| BT-13 | 员工名称含特殊字符 | name="<script>alert(1)</script>" | 前端正确转义，不执行脚本 |

---

### 2.3 异常测试

| ID | 场景 | 操作 | 预期结果 |
|----|------|------|----------|
| ET-01 | 数据库连接断开 | 停止 PostgreSQL | API 返回 500，不崩溃；日志记录错误 |
| ET-02 | 数据库慢查询 | 模拟 >500ms 查询 | 后端打印 slow query 警告日志 |
| ET-03 | openclaw 命令不存在 | 删除 openclaw 可执行文件 | 采集器打印 warn，不影响服务运行 |
| ET-04 | WS 消息格式错误 | 发送非 JSON 字符串 | 服务端忽略，不崩溃 |
| ET-05 | WS 连接异常断开 | 强制关闭客户端网络 | 服务端清理 clients Set，不内存泄漏 |
| ET-06 | 前端 WS 断开 | 停止后端服务 | 前端显示"重连中..."，指数退避重连 |
| ET-07 | JWT secret 为默认值 | 使用 `dev-secret-change-me` 启动 | 服务正常运行（但应在启动时打印安全警告） |
| ET-08 | 登录请求体缺少字段 | POST /api/auth/login 不传 password | 返回 400（schema 校验） |
| ET-09 | 并发写入历史日志 | 多个 agent 同时状态变化 | 所有日志正确写入，无数据丢失 |
| ET-10 | 前端 snapshot 数据格式异常 | WS 推送 agents 字段为 null | 前端不崩溃，显示空状态 |

---

## 三、安全性检查

### 3.1 鉴权

| 检查项 | 状态 | 说明 |
|--------|------|------|
| 登录接口有 JWT 签发 | ✅ | 使用 `@fastify/jwt` |
| API 接口有 JWT 验证 | ✅ | `preHandler: authenticate` |
| WebSocket 有 token 验证 | ⚠️ | 逻辑存在 Bug（见 H3），需修复 |
| 前端路由守卫 | ⚠️ | 仅检查 token 存在，不验证有效性（见 M5） |
| Token 过期处理 | ⚠️ | 后端会拒绝，但前端无自动跳转逻辑 |
| 管理员初始化接口保护 | ❌ | 无鉴权（见 M1） |
| 登录频率限制 | ❌ | 未实现（见 H4） |

### 3.2 密码安全

| 检查项 | 状态 | 说明 |
|--------|------|------|
| 密码哈希算法 | ❌ | SHA-256 + 固定盐，应使用 bcrypt（见 H1） |
| 密码最小长度校验 | ✅ | init-admin 接口有 minLength=6 |
| 登录接口密码校验 | ⚠️ | 无最小长度限制 |
| 密码明文传输 | ✅ | 通过 HTTPS（部署时需确保） |

### 3.3 输入校验

| 检查项 | 状态 | 说明 |
|--------|------|------|
| 登录接口 schema 校验 | ✅ | Fastify schema 验证 username/password |
| API 路径参数校验 | ⚠️ | `:id` 未校验是否为合法 UUID 格式 |
| 历史记录 limit/offset 校验 | ❌ | 无类型校验和上限限制（见 M2） |
| SQL 注入防护 | ✅ | 使用参数化查询 `$1, $2...` |
| 前端输入无 XSS 过滤 | ✅ | React 默认转义 JSX 中的字符串 |

### 3.4 XSS / 注入

| 检查项 | 状态 | 说明 |
|--------|------|------|
| React JSX 自动转义 | ✅ | 所有 `{variable}` 渲染均自动转义 |
| `dangerouslySetInnerHTML` 使用 | ✅ | 代码中未使用 |
| `agent.avatar` URL 注入 | ⚠️ | `<img src={agent.avatar}>` 若 avatar 为 `javascript:` 协议，存在 XSS 风险 |
| WebSocket 消息内容渲染 | ✅ | 通过 Zustand store 中转，React 渲染时自动转义 |

### 3.5 其他安全项

| 检查项 | 状态 | 说明 |
|--------|------|------|
| CORS 配置 | ❌ | `origin: '*'`，过于宽松（见 H2） |
| JWT Secret 默认值 | ⚠️ | 有 fallback `dev-secret-change-me`，生产环境若未设置环境变量则极不安全 |
| Token 存储位置 | ⚠️ | localStorage 存在 XSS 窃取风险，HttpOnly Cookie 更安全 |
| Token 在 URL 中传输 | ⚠️ | WS 连接 token 在 query string 中（见 M6） |
| 敏感信息日志 | ✅ | 未发现密码/token 被打印到日志 |
| 依赖安全 | ⚠️ | 建议定期运行 `npm audit` 检查依赖漏洞 |

---

## 四、启动验证步骤

### 4.1 环境准备

```bash
# 确认 Node.js 版本（需 ≥ 18，支持 ES Module）
node -v

# 确认 PostgreSQL 已启动
psql --version

# 确认 openclaw 命令可用（状态采集依赖）
openclaw --version
```

### 4.2 后端启动

```bash
cd /Users/box/.openclaw/workspace/project-office-viz/backend

# 1. 复制环境变量配置
cp .env.example .env
# 编辑 .env，填写实际的 DATABASE_URL 和 JWT_SECRET

# 2. 安装依赖
npm install

# 3. 初始化数据库
npm run db:init
# 等价于：psql $DATABASE_URL -f db/init.sql

# 4. 初始化管理员密码（首次运行）
curl -X POST http://localhost:3000/api/auth/init-admin \
  -H "Content-Type: application/json" \
  -d '{"password": "your_admin_password"}'

# 5. 启动服务
npm start
# 预期输出：[server] 监听 http://0.0.0.0:3000
#           [collector] 启动，采集间隔 5000ms
```

### 4.3 前端启动

```bash
cd /Users/box/.openclaw/workspace/project-office-viz/frontend

# 1. 安装依赖
npm install

# 2. 配置 WS 地址（可选，默认 ws://localhost:3000/ws）
# 在 .env.local 中设置：VITE_WS_URL=ws://localhost:3000/ws

# 3. 启动开发服务器
npm run dev
# 预期输出：Local: http://localhost:5173/
```

### 4.4 基本功能验证清单

```bash
# ✅ 健康检查
curl http://localhost:3000/health
# 预期：{"ok":true,"ts":"2026-..."}

# ✅ 登录
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"your_admin_password"}'
# 预期：{"token":"eyJ...","user":{...}}

# ✅ 获取员工列表（替换 <TOKEN>）
curl http://localhost:3000/api/agents \
  -H "Authorization: Bearer <TOKEN>"
# 预期：{"agents":[...]}

# ✅ 获取区域列表
curl http://localhost:3000/api/zones \
  -H "Authorization: Bearer <TOKEN>"
# 预期：{"zones":[{"name":"工位区",...},{"name":"会议室A",...},{"name":"健身房",...}]}

# ✅ 未授权访问
curl http://localhost:3000/api/agents
# 预期：{"error":"未授权，请先登录"} (401)

# ✅ 前端页面
# 浏览器访问 http://localhost:5173/
# 预期：跳转到 /login，显示登录页
# 输入正确账号密码后跳转到 /office，显示办公室界面
# 顶部 WS 状态指示灯变绿（"实时连接"）
```

### 4.5 向数据库插入测试数据（验证 UI 展示）

```sql
-- 连接数据库后执行
INSERT INTO agents (name, avatar_url, role, status, location, current_task, zone_id)
SELECT '小帅', '🧠', '主控助手', 'working', 'desk', '代码审查任务', id
FROM office_zones WHERE name = '工位区' LIMIT 1;

INSERT INTO agents (name, avatar_url, role, status, location, current_task, zone_id)
SELECT '小美', '🎨', 'UI 设计师', 'meeting', 'meeting_room', '产品评审会议', id
FROM office_zones WHERE name = '会议室A' LIMIT 1;

INSERT INTO agents (name, avatar_url, role, status, location, zone_id)
SELECT '小强', '💪', '运维工程师', 'idle', 'gym', id
FROM office_zones WHERE name = '健身房' LIMIT 1;
```

插入后刷新前端页面，应看到三个区域各有一名员工头像。

---

## 五、总结

| 类别 | 数量 |
|------|------|
| 高危 Bug | 4 |
| 中危 Bug | 7 |
| 低危 Bug | 5 |
| 测试用例总数 | 44 |

**最优先修复项**：H1（密码哈希）、H3（WS 鉴权 Bug）、M3（WS 消息格式不一致导致实时更新失效）。其中 M3 是影响核心功能的直接 Bug，会导致员工状态实时更新完全不工作。
