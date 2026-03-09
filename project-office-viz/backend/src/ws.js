import { getAgents } from './agents.js';

// 所有活跃的 WebSocket 连接
const clients = new Set();

/**
 * 注册 WebSocket 路由
 * 连接地址：ws://host/ws?token=<jwt>
 * @param {import('fastify').FastifyInstance} app
 */
export function registerWebSocket(app) {
  app.get('/ws', { websocket: true }, async (socket, req) => {
    // 验证 JWT token（从 query string 取）
    const token = req.query.token;
    if (!token) {
      socket.close(1008, 'Missing token');
      return;
    }

    try {
      app.jwt.verify(token);
    } catch (err) {
      socket.close(1008, 'Invalid token');
      return;
    }

    clients.add(socket);
    console.log(`[ws] 客户端连接，当前在线: ${clients.size}`);

    // 首次连接：推送全量 snapshot
    try {
      const agents = await getAgents();
      send(socket, { type: 'snapshot', agents });
    } catch (err) {
      console.error('[ws] snapshot 推送失败:', err.message);
    }

    // 心跳 pong
    socket.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        if (msg.type === 'ping') {
          send(socket, { type: 'pong' });
        }
      } catch {
        // 忽略非 JSON 消息
      }
    });

    socket.on('close', () => {
      clients.delete(socket);
      console.log(`[ws] 客户端断开，当前在线: ${clients.size}`);
    });

    socket.on('error', (err) => {
      console.error('[ws] socket error:', err.message);
      clients.delete(socket);
    });
  });
}

/**
 * 向单个 socket 发送 JSON 消息
 */
function send(socket, data) {
  if (socket.readyState === 1) { // OPEN
    socket.send(JSON.stringify(data));
  }
}

/**
 * 广播 delta 状态变化给所有在线客户端
 * 由 collector 检测到变化时调用
 * @param {Array} deltas
 */
export function broadcastDeltas(deltas) {
  if (!clients.size) return;

  // 构建统一格式：{ type: "delta", agents: { [agentId]: { id, name, status, location, currentTask } } }
  const agentsMap = {};
  for (const d of deltas) {
    agentsMap[d.agentId] = {
      id: d.agentId,
      name: d.name,
      status: d.status,
      location: d.location ?? null,
      currentTask: d.currentTask ?? null,
    };
  }

  const message = JSON.stringify({ type: 'delta', agents: agentsMap });
  const dead = [];

  for (const socket of clients) {
    if (socket.readyState === 1) {
      socket.send(message);
    } else {
      dead.push(socket);
    }
  }

  dead.forEach((s) => clients.delete(s));
}
