#!/bin/bash
# AI办公室状态同步脚本 (Shell版本)
# 定期查询 OpenClaw 活跃 sessions，更新 status.json

INTERVAL=${STATUS_SYNC_INTERVAL:-30}
OUTPUT_PATH=${STATUS_OUTPUT_PATH:-"./dist/status.json"}

# 确保输出目录存在
mkdir -p "$(dirname "$OUTPUT_PATH")"

sync_status() {
    local timestamp=$(date +%s)
    local timestamp_iso=$(date -u +"%Y-%m-%dT%H:%M:%SZ")
    
    # 获取活跃 sessions
    local sessions=$(cd /Users/box/.openclaw/workspace/ai-office && openclaw sessions 2>/dev/null | grep "agent:")
    
    # 解析活跃的 agent IDs
    local active_agents=""
    local agent_status=""
    
    # 检查每个 agent
    for agent in main analyst architect designer frontend backend tester; do
        # 检查 agent:$agent: 格式的 session 是否存在
        if echo "$sessions" | grep -q "agent:$agent:"; then
            active_agents="$active_agents\"$agent\","
            agent_status="$agent_status{\"agentId\":\"$agent\",\"online\":true},"
        else
            agent_status="$agent_status{\"agentId\":\"$agent\",\"online\":false},"
        fi
    done
    
    # 移除末尾的逗号
    active_agents="${active_agents%,}"
    agent_status="${agent_status%,}"
    
    # 生成 JSON
    cat > "$OUTPUT_PATH" << EOF
{
  "updatedAt": $timestamp,
  "updatedAtISO": "$timestamp_iso",
  "activeAgents": [$active_agents],
  "agentStatus": [$agent_status]
}
EOF

    echo "[$(date '+%H:%M:%S')] 状态已更新: [$active_agents]"
}

echo "AI办公室状态同步服务启动"
echo "配置: 间隔=${INTERVAL}s, 输出=$OUTPUT_PATH"

# 立即执行一次
sync_status

# 如果指定了 --once，执行一次就退出
if [ "$1" = "--once" ]; then
    echo "单次执行模式，退出"
    exit 0
fi

# 定时轮询
echo "进入轮询模式，每 ${INTERVAL} 秒同步一次"
while true; do
    sleep "$INTERVAL"
    sync_status
done
