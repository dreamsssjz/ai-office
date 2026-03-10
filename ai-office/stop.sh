#!/bin/bash
# AI办公室停止脚本

echo "🛑 停止AI办公室服务..."
cd /Users/box/.openclaw/workspace/ai-office

# 停止消息代理
if [ -f proxy.pid ]; then
    kill $(cat proxy.pid) 2>/dev/null && echo "✓ 消息代理已停止"
    rm -f proxy.pid
fi

# 停止状态同步
if [ -f sync.pid ]; then
    kill $(cat sync.pid) 2>/dev/null && echo "✓ 状态同步已停止"
    rm -f sync.pid
fi

# 停止其他可能的服务
pkill -f "python3 -m http.server" 2>/dev/null
pkill -f "node message-proxy.js" 2>/dev/null

echo "✓ 所有服务已停止"
