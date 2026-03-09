import 'dotenv/config';
import Fastify from 'fastify';
import fastifyJwt from '@fastify/jwt';
import fastifyCors from '@fastify/cors';
import fastifyWebSocket from '@fastify/websocket';

import { registerAuth, authenticate } from './auth.js';
import { getAgents, getAgentById, startCollector } from './agents.js';
import { registerWebSocket, broadcastDeltas } from './ws.js';
import { query } from './db.js';

const app = Fastify({ logger: { level: 'info' } });

// ── 插件注册 ──────────────────────────────────────────────
await app.register(fastifyCors, { origin: '*' });

await app.register(fastifyJwt, {
  secret: process.env.JWT_SECRET || 'dev-secret-change-me',
});

await app.register(fastifyWebSocket);

// ── 鉴权路由 ─────────────────────────────────────────────
await registerAuth(app);

// ── WebSocket ─────────────────────────────────────────────
registerWebSocket(app);

// ── REST API ──────────────────────────────────────────────

// GET /api/agents — 获取所有 agent 列表（含状态）
app.get('/api/agents', { preHandler: authenticate }, async (req, reply) => {
  const agents = await getAgents();
  return { agents };
});

// GET /api/agents/:id — 单个 agent 详情
app.get('/api/agents/:id', { preHandler: authenticate }, async (req, reply) => {
  const agent = await getAgentById(req.params.id);
  if (!agent) return reply.code(404).send({ error: 'Agent 不存在' });
  return { agent };
});

// GET /api/agents/:id/history — 状态历史（分页）
app.get('/api/agents/:id/history', { preHandler: authenticate }, async (req, reply) => {
  const { limit = 50, offset = 0 } = req.query;
  const { rows } = await query(
    `SELECT * FROM agent_status_logs WHERE agent_id = $1 ORDER BY recorded_at DESC LIMIT $2 OFFSET $3`,
    [req.params.id, limit, offset]
  );
  return { history: rows };
});

// GET /api/zones — 获取所有区域配置
app.get('/api/zones', { preHandler: authenticate }, async (req, reply) => {
  const { rows } = await query(
    'SELECT * FROM office_zones WHERE is_active = true ORDER BY name'
  );
  return { zones: rows };
});

// GET /api/zones/:id/agents — 某区域当前所有 agent
app.get('/api/zones/:id/agents', { preHandler: authenticate }, async (req, reply) => {
  const { rows } = await query(
    `SELECT * FROM agents WHERE zone_id = $1 AND is_active = true ORDER BY name`,
    [req.params.id]
  );
  return { agents: rows };
});

// ── 健康检查 ──────────────────────────────────────────────
app.get('/health', async () => ({ ok: true, ts: new Date().toISOString() }));

// ── 启动 ──────────────────────────────────────────────────
const PORT = parseInt(process.env.PORT || '3000', 10);

try {
  await app.listen({ port: PORT, host: '0.0.0.0' });
  console.log(`[server] 监听 http://0.0.0.0:${PORT}`);

  // 启动状态采集 Worker，有变化时广播给 WS 客户端
  startCollector(broadcastDeltas);
} catch (err) {
  app.log.error(err);
  process.exit(1);
}
