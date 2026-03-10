#!/bin/bash
# AI办公室一键启动脚本

echo "🏛️ AI办公室启动中..."
cd /Users/box/.openclaw/workspace/ai-office

# 检查并停止旧服务
echo "检查旧服务..."
pkill -f "python3 -m http.server" 2>/dev/null
kill $(cat proxy.pid 2>/dev/null) 2>/dev/null
kill $(cat sync.pid 2>/dev/null) 2>/dev/null
sleep 1

# 构建前端
echo "📦 构建前端..."
npm run build

# 启动消息代理服务
echo "🚀 启动消息代理服务..."
nohup node message-proxy.js > proxy.log 2>&1 &
echo $! > proxy.pid
sleep 2

# 启动状态同步服务
echo "🔄 启动状态同步服务..."
nohup bash sync-status.sh > sync.log 2>&1 &
echo $! > sync.pid
sleep 1

# 检查服务状态
echo ""
echo "=== 服务状态 ==="
echo "消息代理: http://localhost:5173 (PID: $(cat proxy.pid))"
curl -s http://localhost:5173/health | grep -o '"status":"ok"' && echo " ✓" || echo " ✗"
echo "状态同步: PID $(cat sync.pid)"
tail -1 sync.log | grep -o '状态已更新.*' || echo "运行中"
echo ""
echo "🌐 外网访问: https://office.boxsblog.com"
echo ""
echo "查看日志:"
echo "  tail -f proxy.log"
echo "  tail -f sync.log"
