#!/usr/bin/env node
/**
 * AI办公室状态同步脚本
 * 定期查询 OpenClaw 活跃 sessions，更新 status.json
 * 
 * 使用方法:
 *   node sync-status.js [--once]
 * 
 * 配置:
 *   设置 STATUS_SYNC_INTERVAL 环境变量控制轮询间隔（秒），默认 30
 */

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const CONFIG = {
  // 轮询间隔（秒）
  interval: parseInt(process.env.STATUS_SYNC_INTERVAL) || 30,
  // 状态文件输出路径
  outputPath: process.env.STATUS_OUTPUT_PATH || path.join(__dirname, 'dist', 'status.json'),
  // OpenClaw 命令路径
  openclawCmd: process.env.OPENCLAW_CMD || 'openclaw',
  // Agent ID 映射: data.js中的id -> OpenClaw agent ID
  agentMap: {
    xiaoshuai: 'main',
    analyst: 'analyst',
    architect: 'architect',
    designer: 'designer',
    frontend: 'frontend',
    backend: 'backend',
    tester: 'tester',
  }
};

// 获取活跃 sessions
function getActiveSessions() {
  try {
    // 使用 openclaw sessions 命令（无 list 子命令）
    const result = execSync(`cd /Users/box/.openclaw/workspace/ai-office && ${CONFIG.openclawCmd} sessions 2>/dev/null`, {
      encoding: 'utf-8',
      timeout: 10000
    });
    
    return result;
  } catch (err) {
    console.error('获取 sessions 失败:', err.message);
    return '';
  }
}

// 检查 agent 是否活跃
function getActiveAgents(sessionsOutput) {
  const activeAgents = new Set();
  
  // 解析文本输出，查找 agent:xxx: 格式
  const lines = sessionsOutput.split('\n');
  for (const line of lines) {
    const match = line.match(/agent:([^:]+):/);
    if (match) {
      activeAgents.add(match[1]);
    }
  }
  
  return Array.from(activeAgents);
}

// 生成状态文件
function generateStatus(activeAgents) {
  return {
    updatedAt: Date.now(),
    updatedAtISO: new Date().toISOString(),
    activeAgents,
    agentStatus: Object.entries(CONFIG.agentMap).map(([dataId, agentId]) => ({
      dataId,
      agentId,
      online: activeAgents.includes(agentId)
    }))
  };
}

// 写入状态文件
function writeStatus(status) {
  try {
    // 确保目录存在
    const dir = path.dirname(CONFIG.outputPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    
    // 写入文件
    fs.writeFileSync(CONFIG.outputPath, JSON.stringify(status, null, 2));
    console.log(`[${new Date().toLocaleTimeString('zh-CN')}] 状态已更新: ${status.activeAgents.length} 个 agent 在线`);
    return true;
  } catch (err) {
    console.error('写入状态文件失败:', err.message);
    return false;
  }
}

// 主同步函数
async function sync() {
  console.log('正在同步 agent 状态...');
  
  const sessions = getActiveSessions();
  const activeAgents = getActiveAgents(sessions);
  const status = generateStatus(activeAgents);
  
  writeStatus(status);
  
  return status;
}

// 主函数
async function main() {
  const runOnce = process.argv.includes('--once');
  
  console.log('AI办公室状态同步服务启动');
  console.log(`配置: 间隔=${CONFIG.interval}s, 输出=${CONFIG.outputPath}`);
  
  // 立即执行一次
  await sync();
  
  if (runOnce) {
    console.log('单次执行模式，退出');
    process.exit(0);
  }
  
  // 定时轮询
  console.log(`进入轮询模式，每 ${CONFIG.interval} 秒同步一次`);
  setInterval(sync, CONFIG.interval * 1000);
}

// 错误处理
process.on('uncaughtException', (err) => {
  console.error('未捕获的异常:', err);
});

process.on('unhandledRejection', (err) => {
  console.error('未处理的 Promise 拒绝:', err);
});

// 启动
main().catch(console.error);
