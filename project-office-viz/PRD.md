# PRD：AI 员工可视化办公室界面

> 版本：v0.1 | 日期：2026-03-09 | 状态：草稿

---

## 一、核心功能清单

### Must Have（必须有）

| # | 功能 | 说明 |
|---|------|------|
| M1 | 办公室平面图渲染 | 展示工位区、会议室、健身房等区域 |
| M2 | AI 员工状态展示 | 每个员工头像显示当前所在区域及状态标签（工作中 / 开会 / 空闲） |
| M3 | 员工详情弹窗 | 点击头像后展示该员工当前任务、进度、最近动态 |
| M4 | 实时/准实时状态更新 | 员工状态变化后界面自动刷新（轮询或 WebSocket） |
| M5 | 登录鉴权 | 用户名+密码登录，JWT/Session 管理，未登录跳转登录页 |
| M6 | 可扩展员工架构 | 支持动态增减员工，不需要改代码，配置即可上线新员工 |

### Nice to Have（锦上添花）

| # | 功能 | 说明 |
|---|------|------|
| N1 | 员工历史任务记录 | 查看某员工过去 N 天的工作日志 |
| N2 | 全局活动 Feed | 右侧栏滚动展示所有员工的最新动态 |
| N3 | 区域人数统计 | 会议室/工位区当前有几人的角标 |
| N4 | 员工头像自定义 | 支持上传或选择 AI 员工的头像/形象 |
| N5 | 管理后台 | 管理员可手动修改员工状态、添加/停用员工 |
| N6 | 移动端适配 | 响应式布局，手机可查看 |
| N7 | 操作审计日志 | 记录谁在什么时间查看了哪个员工 |

---

## 二、用户故事（User Stories）

### 访客/普通用户

- **US-01**：作为访客，我想通过登录页输入账号密码进入系统，以确保只有授权人员能查看 AI 员工状态。
- **US-02**：作为用户，我想在一张办公室平面图上看到所有 AI 员工的位置，以便快速了解整体工作状态。
- **US-03**：作为用户，我想通过员工头像上的状态标签（颜色/图标）区分"工作中"、"开会"、"空闲"，不需要点进去就能判断忙闲。
- **US-04**：作为用户，我想点击某个员工头像，弹出详情卡片，看到他当前在做什么任务、任务描述和预计完成时间。
- **US-05**：作为用户，我想界面能自动刷新，不需要手动 F5 就能看到最新状态。

### 管理员

- **US-06**：作为管理员，我想在后台添加新 AI 员工（名称、头像、角色描述），新员工自动出现在办公室界面。
- **US-07**：作为管理员，我想手动调整某员工的状态（例如临时标记为"维护中"），并附上备注。
- **US-08**：作为管理员，我想管理登录账号，包括创建、禁用账号。

---

## 三、边界条件和风险点

### 边界条件

| 场景 | 处理方式 |
|------|----------|
| 员工数量为 0 | 显示空状态提示，引导管理员添加员工 |
| 员工状态数据缺失/超时 | 显示"状态未知"，不崩溃 |
| 多个员工同时在同一区域 | 头像堆叠展示，支持展开查看 |
| 未登录直接访问页面 | 302 跳转登录页，登录后回到原 URL |
| Token 过期 | 自动跳转登录页，不静默失败 |
| 员工数量大幅增长（50+） | 平面图需支持滚动/缩放，避免拥挤 |

### 风险点

| 风险 | 等级 | 应对建议 |
|------|------|----------|
| 状态数据来源不稳定（AI 系统未提供标准 API） | 高 | 早期定义状态数据接口规范，设计适配层 |
| 实时性要求 vs 服务器压力 | 中 | 先用轮询（30s），后期按需升级 WebSocket |
| 平面图布局硬编码，扩展性差 | 中 | 工位坐标配置化，存入数据库而非写死在前端 |
| 登录安全（暴力破解） | 中 | 加登录频率限制（rate limiting）、可选 2FA |
| 多人同时查看时的并发压力 | 低（初期） | 初期用户少，后期加缓存层 |
| 员工隐私/数据合规 | 低（AI 员工） | 若未来混入真人员工数据，需重新评估 |

---

## 四、数据模型初步建议

### 4.1 员工表 `agents`

```
id            UUID, PK
name          string        // 显示名称，如"小帅"
avatar_url    string        // 头像图片地址
role          string        // 角色描述，如"代码助手"
status        enum          // working | meeting | idle | offline | maintenance
current_task  string        // 当前任务简述
task_detail   text          // 任务详细描述
task_started_at  timestamp  // 当前任务开始时间
location      enum          // desk | meeting_room | gym | other
desk_position json          // { x: number, y: number } 工位坐标（用于平面图定位）
is_active     boolean       // 是否启用
created_at    timestamp
updated_at    timestamp
```

### 4.2 状态历史表 `agent_status_logs`

```
id            UUID, PK
agent_id      UUID, FK → agents.id
status        enum
task          string
location      enum
recorded_at   timestamp
```

> 用于历史记录查询（Nice to have N1）

### 4.3 用户账号表 `users`

```
id            UUID, PK
username      string, unique
password_hash string
role          enum          // admin | viewer
is_active     boolean
last_login_at timestamp
created_at    timestamp
```

### 4.4 区域配置表 `office_zones`（可选，支持扩展）

```
id            UUID, PK
name          string        // 如"会议室A"、"工位区"、"健身房"
type          enum          // desk_area | meeting_room | gym | other
capacity      int           // 最大容纳人数
position      json          // { x, y, width, height } 在平面图上的位置
is_active     boolean
```

### 关系说明

```
users         → 登录鉴权，与 agents 无直接关联
agents        → 核心实体，状态由 AI 系统写入
agent_status_logs → agents 的历史快照
office_zones  → 平面图区域配置，agents.location 对应 zone
```

---

## 五、技术方向建议（供参考）

- **前端**：React / Vue + SVG 或 Canvas 渲染平面图，状态轮询或 SSE
- **后端**：Node.js / Python，REST API，JWT 鉴权
- **数据库**：PostgreSQL（结构化数据）+ Redis（状态缓存/实时推送）
- **部署**：Docker 容器化，支持 HTTPS，可部署至 VPS / 云服务

---

*文档由需求分析师生成，待产品确认后进入设计阶段。*
