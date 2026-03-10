# AI办公室服务文档

## 功能说明

AI办公室可视化界面包含以下功能：

- **实时状态同步**: 每30秒检查 OpenClaw 活跃 sessions，同步角色在线状态
- **消息对话**: 网页上可直接与AI伙计发送消息，消息会转发到对应 agent
- **静态文件服务**: 提供前端页面访问

## 架构

```
┌─────────────────┐     ┌──────────────────┐     ┌─────────────────┐
│   Cloudflare    │────▶│  message-proxy   │────▶│   OpenClaw      │
│     Tunnel      │     │   (Node.js)      │     │   Agents        │
└─────────────────┘     │   Port: 5173     │     └─────────────────┘
                        ├──────────────────┤
                        │  /               │────▶ 静态文件 (dist/)
                        │  /api/send-message│───▶ 消息转发
                        │  /health         │────▶ 健康检查
                        └──────────────────┘
                                   │
                        ┌──────────┴──────────┐
                        │   sync-status.sh    │
                        │   (每30秒轮询)       │
                        └─────────────────────┘
```

## 快速开始

### 一键启动

```bash
cd /Users/box/.openclaw/workspace/ai-office
./start.sh
```

### 一键停止

```bash
./stop.sh
```

### 手动启动

```bash
# 1. 构建前端
npm run build

# 2. 启动消息代理（包含静态文件服务）
npm run proxy
# 或后台运行
nohup node message-proxy.js > proxy.log 2>&1 &
echo $! > proxy.pid

# 3. 启动状态同步
npm run sync
# 或后台运行
nohup bash sync-status.sh > sync.log 2>&1 &
echo $! > sync.pid
```

## 服务端口

| 服务 | 端口 | 说明 |
|------|------|------|
| message-proxy | 5173 | 主服务，提供静态文件和API |
| sync-status | - | 后台脚本，更新 status.json |
| cloudflared | - | 外网隧道，指向 localhost:5173 |

## API 接口

### 发送消息

```bash
POST /api/send-message
Content-Type: application/json

{
  "officialId": "analyst",
  "message": "你好，翰林"
}
```

响应：
```json
{"success": true}
```

### 健康检查

```bash
GET /health
```

响应：
```json
{"status": "ok", "time": "2026-03-10T16:54:53.792Z"}
```

## Agent 映射

| 可视化角色 | data.js ID | OpenClaw Agent ID |
|-----------|------------|-------------------|
| 小帅/丞相 | xiaoshuai | main |
| 翰林 | analyst | analyst |
| 工部 | architect | architect |
| 礼部 | designer | designer |
| 兵侍 | frontend | frontend |
| 兵尚 | backend | backend |
| 御史 | tester | tester |

## 配置选项

### 状态同步

| 环境变量 | 默认值 | 说明 |
|----------|--------|------|
| `STATUS_SYNC_INTERVAL` | 30 | 同步间隔（秒） |
| `STATUS_OUTPUT_PATH` | ./dist/status.json | 状态文件路径 |

### 消息代理

| 环境变量 | 默认值 | 说明 |
|----------|--------|------|
| `MESSAGE_PROXY_PORT` | 5173 | 服务端口 |
| `USER_ID` | ou_b587e7d22599298b168f684082bc8023 | 飞书用户ID |

## 日志查看

```bash
# 消息代理日志
tail -f proxy.log

# 状态同步日志
tail -f sync.log
```

## 故障排查

### 502 Bad Gateway

```bash
# 检查服务是否运行
curl http://localhost:5173/health

# 重启服务
./stop.sh && ./start.sh
```

### 消息发送失败

1. 检查 agent 是否在线：
   ```bash
   openclaw sessions
   ```

2. 测试消息发送：
   ```bash
   curl -X POST http://localhost:5173/api/send-message \
     -H "Content-Type: application/json" \
     -d '{"officialId":"analyst","message":"test"}'
   ```

### 状态不更新

```bash
# 检查 status.json
cat dist/status.json

# 手动触发同步
npm run sync:once
```

## 开机自启（macOS）

```bash
# 复制 plist 文件
cp com.openclaw.ai-office-sync.plist ~/Library/LaunchAgents/

# 加载并启动
launchctl load ~/Library/LaunchAgents/com.openclaw.ai-office-sync.plist
launchctl start com.openclaw.ai-office-sync
```

plist 需要修改 `ProgramArguments` 指向 `start.sh` 脚本。
