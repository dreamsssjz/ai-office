import { exec } from 'child_process';
import { promisify } from 'util';
import { query } from './db.js';

const execAsync = promisify(exec);

// 上一次采集的状态快照，用于 diff 检测
let previousSnapshot = new Map(); // agentId → status string

/**
 * 调用 openclaw agents list，返回原始文本
 */
async function fetchAgentsList() {
  try {
    const { stdout } = await execAsync('openclaw agents list');
    return stdout.trim();
  } catch (err) {
    console.warn('[collector] openclaw agents list failed:', err.message);
    return null;
  }
}

/**
 * 调用 openclaw channels status，返回原始文本
 */
async function fetchChannelsStatus() {
  try {
    const { stdout } = await execAsync('openclaw channels status');
    return stdout.trim();
  } catch (err) {
    console.warn('[collector] openclaw channels status failed:', err.message);
    return null;
  }
}

/**
 * 解析 openclaw agents list 输出
 * 输出格式示例（纯文本表格）：
 *   NAME       STATUS    SESSION
 *   小帅       active    sess_abc123
 *   小美       idle      -
 *
 * 返回 Map<name, { name, status, sessionId }>
 */
function parseAgentsList(raw) {
  const result = new Map();
  if (!raw) return result;

  const lines = raw.split('\n').filter(Boolean);
  // 跳过表头行
  for (const line of lines.slice(1)) {
    const parts = line.trim().split(/\s{2,}/); // 按2+空格分割
    if (parts.length < 2) continue;
    const [name, status, sessionId] = parts;
    result.set(name, {
      name,
      status: normalizeStatus(status),
      sessionId: sessionId === '-' ? null : sessionId,
    });
  }
  return result;
}

/**
 * 将 openclaw 状态映射到系统状态枚举
 */
function normalizeStatus(raw) {
  const s = (raw || '').toLowerCase();
  if (s.includes('active') || s.includes('busy') || s.includes('working')) return 'working';
  if (s.includes('idle')) return 'idle';
  if (s.includes('offline') || s.includes('stopped')) return 'offline';
  if (s.includes('meeting')) return 'meeting';
  return 'idle';
}

/**
 * 将采集到的状态同步到数据库，返回发生变化的 agent 列表
 * @param {Map} current - 当前采集结果
 * @returns {Array} deltas - 状态变化列表
 */
async function syncToDatabase(current) {
  const deltas = [];

  for (const [name, info] of current) {
    // 查找数据库中对应的 agent（按名称匹配）
    const { rows } = await query(
      'SELECT id, status, current_task, location FROM agents WHERE name = $1 AND is_active = true',
      [name]
    );

    if (!rows.length) continue; // 数据库中不存在则跳过

    const agent = rows[0];
    const prevStatus = previousSnapshot.get(agent.id);

    // 状态有变化才更新
    if (prevStatus !== info.status) {
      await query(
        `UPDATE agents SET status = $1, updated_at = NOW() WHERE id = $2`,
        [info.status, agent.id]
      );

      // 写入历史日志
      await query(
        `INSERT INTO agent_status_logs (agent_id, status, location) VALUES ($1, $2, $3)`,
        [agent.id, info.status, agent.location || null]
      );

      deltas.push({
        agentId: agent.id,
        name,
        status: info.status,
        location: agent.location || null,
        currentTask: agent.current_task || null,
        previousStatus: prevStatus || 'unknown',
        updatedAt: new Date().toISOString(),
      });

      previousSnapshot.set(agent.id, info.status);
    }
  }

  return deltas;
}

/**
 * 启动状态采集 Worker
 * @param {Function} onDelta - 有状态变化时的回调，参数为 delta 数组
 */
export function startCollector(onDelta) {
  const interval = parseInt(process.env.COLLECTOR_INTERVAL || '5000', 10);

  console.log(`[collector] 启动，采集间隔 ${interval}ms`);

  // 立即执行一次，然后定时循环
  const collect = async () => {
    try {
      const [agentsRaw] = await Promise.all([
        fetchAgentsList(),
        fetchChannelsStatus(), // 目前仅采集，后续可扩展解析
      ]);

      const current = parseAgentsList(agentsRaw);
      const deltas = await syncToDatabase(current);

      if (deltas.length > 0) {
        console.log(`[collector] 检测到 ${deltas.length} 个状态变化`);
        onDelta(deltas);
      }
    } catch (err) {
      console.error('[collector] 采集异常:', err.message);
    }
  };

  collect();
  return setInterval(collect, interval);
}

/**
 * 获取所有 agent 列表（含当前状态）
 */
export async function getAgents() {
  const { rows } = await query(`
    SELECT a.*, z.name AS zone_name, z.type AS zone_type
    FROM agents a
    LEFT JOIN office_zones z ON z.id = a.zone_id
    WHERE a.is_active = true
    ORDER BY a.name
  `);
  return rows;
}

/**
 * 获取单个 agent 详情
 */
export async function getAgentById(id) {
  const { rows } = await query(`
    SELECT a.*, z.name AS zone_name, z.type AS zone_type
    FROM agents a
    LEFT JOIN office_zones z ON z.id = a.zone_id
    WHERE a.id = $1
  `, [id]);
  return rows[0] || null;
}
