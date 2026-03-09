-- AI 员工可视化办公室 数据库初始化脚本

-- 用户账号表
CREATE TABLE IF NOT EXISTS users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username      VARCHAR(64) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role          VARCHAR(16) NOT NULL DEFAULT 'viewer', -- admin | viewer
  is_active     BOOLEAN NOT NULL DEFAULT true,
  last_login_at TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 区域配置表
CREATE TABLE IF NOT EXISTS office_zones (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name       VARCHAR(64) NOT NULL,
  type       VARCHAR(32) NOT NULL, -- desk_area | meeting_room | gym | other
  capacity   INT NOT NULL DEFAULT 10,
  position   JSONB NOT NULL DEFAULT '{}', -- { x, y, width, height }
  is_active  BOOLEAN NOT NULL DEFAULT true
);

-- AI 员工表
CREATE TABLE IF NOT EXISTS agents (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name            VARCHAR(64) NOT NULL,
  avatar_url      VARCHAR(255),
  role            VARCHAR(128),
  status          VARCHAR(32) NOT NULL DEFAULT 'offline', -- working | meeting | idle | offline | maintenance
  current_task    VARCHAR(255),
  task_detail     TEXT,
  task_started_at TIMESTAMPTZ,
  location        VARCHAR(32), -- desk | meeting_room | gym | other
  desk_position   JSONB,       -- { x, y }
  zone_id         UUID REFERENCES office_zones(id),
  is_active       BOOLEAN NOT NULL DEFAULT true,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 状态历史表
CREATE TABLE IF NOT EXISTS agent_status_logs (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id    UUID NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
  status      VARCHAR(32) NOT NULL,
  task        VARCHAR(255),
  location    VARCHAR(32),
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_status_logs_agent_id ON agent_status_logs(agent_id);
CREATE INDEX IF NOT EXISTS idx_status_logs_recorded_at ON agent_status_logs(recorded_at DESC);

-- 默认区域数据
INSERT INTO office_zones (name, type, capacity, position) VALUES
  ('工位区', 'desk_area', 20, '{"x": 50, "y": 50, "width": 400, "height": 300}'),
  ('会议室A', 'meeting_room', 8, '{"x": 500, "y": 50, "width": 200, "height": 150}'),
  ('健身房', 'gym', 5, '{"x": 500, "y": 250, "width": 200, "height": 150}')
ON CONFLICT DO NOTHING;

-- 默认管理员账号（密码: admin123，生产环境请修改）
-- password_hash 是 bcrypt hash，这里用占位符，实际由应用层写入
-- 运行后请通过 POST /api/auth/register 或直接 UPDATE 修改密码
INSERT INTO users (username, password_hash, role) VALUES
  ('admin', '$2b$10$placeholder_run_app_to_init', 'admin')
ON CONFLICT (username) DO NOTHING;
