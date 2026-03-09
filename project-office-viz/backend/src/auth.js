import bcrypt from 'bcrypt';
import { query } from './db.js';

const BCRYPT_ROUNDS = 12;

/**
 * 使用 bcrypt 哈希密码
 */
async function hashPassword(password) {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

/**
 * 验证密码是否匹配哈希
 */
async function verifyPassword(password, hash) {
  return bcrypt.compare(password, hash);
}

/**
 * 注册 JWT 插件并挂载鉴权路由
 * @param {import('fastify').FastifyInstance} app
 */
export async function registerAuth(app) {
  // POST /api/auth/login
  app.post('/api/auth/login', {
    schema: {
      body: {
        type: 'object',
        required: ['username', 'password'],
        properties: {
          username: { type: 'string' },
          password: { type: 'string' },
        },
      },
    },
  }, async (req, reply) => {
    const { username, password } = req.body;

    const { rows } = await query(
      'SELECT id, username, role, is_active, password_hash FROM users WHERE username = $1',
      [username]
    );

    if (!rows.length || !rows[0].is_active) {
      return reply.code(401).send({ error: '用户名或密码错误' });
    }

    const user = rows[0];
    const valid = await verifyPassword(password, user.password_hash);
    if (!valid) {
      return reply.code(401).send({ error: '用户名或密码错误' });
    }

    // 更新最后登录时间
    await query('UPDATE users SET last_login_at = NOW() WHERE id = $1', [user.id]);

    // 签发 JWT，payload 包含用户基本信息
    const token = app.jwt.sign(
      { sub: user.id, username: user.username, role: user.role },
      { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
    );

    return { token, user: { id: user.id, username: user.username, role: user.role } };
  });

  // POST /api/auth/init-admin — 首次初始化管理员密码（仅当 hash 为占位符时有效）
  app.post('/api/auth/init-admin', {
    schema: {
      body: {
        type: 'object',
        required: ['password'],
        properties: { password: { type: 'string', minLength: 6 } },
      },
    },
  }, async (req, reply) => {
    const { rows } = await query(
      "SELECT id FROM users WHERE username = 'admin' AND password_hash = '$2b$10$placeholder_run_app_to_init'"
    );
    if (!rows.length) {
      return reply.code(400).send({ error: '管理员已初始化或不存在' });
    }
    const hash = await hashPassword(req.body.password);
    await query('UPDATE users SET password_hash = $1 WHERE id = $2', [hash, rows[0].id]);
    return { ok: true, message: '管理员密码已设置' };
  });
}

/**
 * Fastify preHandler：验证 JWT，将 user 挂到 req.user
 */
export async function authenticate(req, reply) {
  try {
    await req.jwtVerify();
  } catch (err) {
    reply.code(401).send({ error: '未授权，请先登录' });
  }
}

/**
 * 仅管理员可访问
 */
export async function requireAdmin(req, reply) {
  await authenticate(req, reply);
  if (req.user?.role !== 'admin') {
    reply.code(403).send({ error: '需要管理员权限' });
  }
}
