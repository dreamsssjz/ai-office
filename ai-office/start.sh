#!/bin/bash
# AI Office 一键启动脚本

set -e

PROJECT_DIR="$(cd "$(dirname "$0")" && pwd)"
FRONTEND_PORT=5173
BACKEND_PORT=3001

echo "🏢 AI Office 启动中..."

# 检查 Node.js
if ! command -v node &> /dev/null; then
  echo "❌ 未找到 Node.js，请先安装"
  exit 1
fi

# 安装前端依赖
echo "📦 检查前端依赖..."
cd "$PROJECT_DIR"
[ ! -d node_modules ] && npm install

# 安装后端依赖
echo "📦 检查后端依赖..."
cd "$PROJECT_DIR/server"
[ ! -d node_modules ] && npm install

# 启动后端
echo "🚀 启动后端 (port $BACKEND_PORT)..."
cd "$PROJECT_DIR/server"
node index.js &
BACKEND_PID=$!
echo "   后端 PID: $BACKEND_PID"

# 等待后端就绪
sleep 2

# 启动前端
echo "🚀 启动前端 (port $FRONTEND_PORT)..."
cd "$PROJECT_DIR"
npm run dev &
FRONTEND_PID=$!
echo "   前端 PID: $FRONTEND_PID"

echo ""
echo "✅ 启动完成！"
echo "   本地访问: http://localhost:$FRONTEND_PORT"
echo ""
echo "按 Ctrl+C 停止所有服务"

# 捕获退出信号
trap "echo '停止服务...'; kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; exit 0" SIGINT SIGTERM

wait
