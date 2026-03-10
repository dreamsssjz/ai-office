# AI办公室状态自动同步

## 功能说明

AI办公室可视化界面现在支持自动同步各AI agent的实际在线状态：

- **实时检测**: 每30秒检查一次 OpenClaw 活跃 sessions
- **状态映射**: 自动将 data.js 中的角色状态与实际 agent 在线状态同步
- **视觉反馈**: 在线角色显示为"当值"，离线角色显示为"告假"

## 快速开始

### 1. 手动启动同步服务

```bash
cd /Users/box/.openclaw/workspace/ai-office

# 方式1: 直接运行
bash sync-status.sh

# 方式2: 使用 npm
npm run sync

# 单次同步（不进入轮询模式）
bash sync-status.sh --once
# 或
npm run sync:once
```

### 2. 后台运行

```bash
# 启动后台服务
nohup bash sync-status.sh > sync.log 2>&1 &
echo $! > sync.pid

# 查看日志
tail -f sync.log

# 停止服务
kill $(cat sync.pid)
```

### 3. 开机自启（macOS）

```bash
# 复制 plist 文件到 LaunchAgents
cp com.openclaw.ai-office-sync.plist ~/Library/LaunchAgents/

# 加载服务
launchctl load ~/Library/LaunchAgents/com.openclaw.ai-office-sync.plist

# 启动服务
launchctl start com.openclaw.ai-office-sync

# 查看状态
launchctl list | grep openclaw
```

## 配置选项

通过环境变量自定义同步行为：

| 变量 | 默认值 | 说明 |
|------|--------|------|
| `STATUS_SYNC_INTERVAL` | 30 | 同步间隔（秒） |
| `STATUS_OUTPUT_PATH` | ./dist/status.json | 状态文件输出路径 |

示例：
```bash
STATUS_SYNC_INTERVAL=60 STATUS_OUTPUT_PATH=/var/www/status.json bash sync-status.sh
```

## 状态文件格式

生成的 `status.json` 文件结构：

```json
{
  "updatedAt": 1773161079,
  "updatedAtISO": "2026-03-10T16:44:39Z",
  "activeAgents": ["main", "analyst"],
  "agentStatus": [
    {"agentId": "main", "online": true},
    {"agentId": "analyst", "online": true},
    {"agentId": "architect", "online": false},
    ...
  ]
}
```

## Agent 映射关系

| 可视化角色 | data.js ID | OpenClaw Agent ID |
|-----------|------------|-------------------|
| 小帅/丞相 | xiaoshuai | main |
| 翰林 | analyst | analyst |
| 工部 | architect | architect |
| 礼部 | designer | designer |
| 兵侍 | frontend | frontend |
| 兵尚 | backend | backend |
| 御史 | tester | tester |

## 前端同步逻辑

前端每30秒轮询 `status.json` 文件：

1. 读取当前活跃 agent 列表
2. 对比本地角色状态
3. 更新角色状态：
   - 上线：offline → working
   - 下线：working/meeting/idle → offline
4. 更新界面显示

## 故障排查

### 状态不更新

1. 检查同步服务是否运行：
   ```bash
   ps aux | grep sync-status
   ```

2. 检查 status.json 是否存在：
   ```bash
   cat /Users/box/.openclaw/workspace/ai-office/dist/status.json
   ```

3. 检查 OpenClaw 命令是否正常：
   ```bash
   openclaw sessions
   ```

### 修改同步间隔

```bash
# 停止当前服务
kill $(cat /Users/box/.openclaw/workspace/ai-office/sync.pid)

# 使用新的间隔启动
STATUS_SYNC_INTERVAL=10 bash /Users/box/.openclaw/workspace/ai-office/sync-status.sh
```
