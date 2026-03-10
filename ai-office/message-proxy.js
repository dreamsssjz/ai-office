#!/usr/bin/env node
/**
 * AI办公室消息代理服务 + 静态文件服务器
 * 处理前端发送的消息，转发到对应的 OpenClaw agent
 * 同时提供静态文件服务
 * 
 * 使用方法:
 *   node message-proxy.js
 * 
 * 端口: 5173 (可配置)
 */

import http from 'http';
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = process.env.MESSAGE_PROXY_PORT || 5173;
const USER_ID = process.env.USER_ID || 'ou_b587e7d22599298b168f684082bc8023';
const DIST_DIR = path.join(__dirname, 'dist');

// Agent ID 映射: data.js中的id -> OpenClaw agent ID
const AGENT_MAP = {
  xiaoshuai: 'main',
  analyst: 'analyst',
  architect: 'architect',
  designer: 'designer',
  frontend: 'frontend',
  backend: 'backend',
  tester: 'tester',
};

// MIME 类型映射
const mimeTypes = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
};

// CORS 头
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS, GET',
  'Access-Control-Allow-Headers': 'Content-Type',
};

// 发送消息给 agent 并获取回复
function sendMessageToAgent(agentId, message) {
  try {
    // 使用 openclaw agent 命令直接向指定 agent 发送消息
    // 不使用 --deliver，这样回复会直接输出到 stdout
    const cmd = `openclaw agent --agent ${agentId} --message '${message.replace(/'/g, "'\\''")}' 2>&1`;
    
    console.log(`执行命令: openclaw agent --agent ${agentId} --message '...'`);
    
    const result = execSync(cmd, { encoding: 'utf-8', timeout: 60000 });
    
    // agent 的回复会直接输出到 stdout
    // 过滤掉可能的错误信息或日志
    const lines = result.trim().split('\n');
    // 找到第一个非空行且不是以 [ 或 { 开头的行（排除 JSON）
    let reply = null;
    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('{') && !trimmed.startsWith('[') && !trimmed.startsWith('error:')) {
        reply = trimmed;
        break;
      }
    }
    
    // 如果没找到，使用整个输出
    if (!reply) {
      reply = result.trim();
    }
    
    console.log(`[${new Date().toLocaleTimeString('zh-CN')}] 消息已发送给 ${agentId}`);
    console.log(`回复: ${reply.substring(0, 100)}...`);
    
    return { success: true, reply: reply };
  } catch (err) {
    console.error(`发送消息异常: ${err.message}`);
    return { success: false, error: err.message };
  }
}

// 提供静态文件
function serveStaticFile(req, res, pathname) {
  // 如果路径以 / 结尾或是目录，尝试 index.html
  let filePath = path.join(DIST_DIR, pathname);
  
  // 安全检查：确保在 DIST_DIR 内
  if (!filePath.startsWith(DIST_DIR)) {
    res.writeHead(403, { 'Content-Type': 'text/plain' });
    res.end('Forbidden');
    return;
  }
  
  // 检查文件是否存在
  if (!fs.existsSync(filePath)) {
    // 尝试 index.html (SPA 路由支持)
    filePath = path.join(DIST_DIR, 'index.html');
  } else if (fs.statSync(filePath).isDirectory()) {
    filePath = path.join(filePath, 'index.html');
  }
  
  if (!fs.existsSync(filePath)) {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not Found');
    return;
  }
  
  const ext = path.extname(filePath);
  const contentType = mimeTypes[ext] || 'application/octet-stream';
  
  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(500, { 'Content-Type': 'text/plain' });
      res.end('Server Error');
      return;
    }
    
    // 添加 CORS 头到静态文件
    const headers = {
      'Content-Type': contentType,
      'Access-Control-Allow-Origin': '*',
    };
    
    res.writeHead(200, headers);
    res.end(content);
  });
}

// 解析请求 body
function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk.toString();
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (e) {
        reject(e);
      }
    });
  });
}

// 处理请求
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const pathname = url.pathname;
  
  // 处理 OPTIONS 预检请求
  if (req.method === 'OPTIONS') {
    res.writeHead(204, corsHeaders);
    res.end();
    return;
  }
  
  // 健康检查
  if (pathname === '/health') {
    res.writeHead(200, { ...corsHeaders, 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok', time: new Date().toISOString() }));
    return;
  }
  
  // 发送消息 API
  if (pathname === '/api/send-message' && req.method === 'POST') {
    try {
      const data = await parseBody(req);
      const { officialId, message } = data;
      
      if (!officialId || !message) {
        res.writeHead(400, { ...corsHeaders, 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: '缺少 officialId 或 message' }));
        return;
      }
      
      const agentId = AGENT_MAP[officialId];
      if (!agentId) {
        res.writeHead(400, { ...corsHeaders, 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: '未知的 officialId' }));
        return;
      }
      
      // 发送消息
      const result = sendMessageToAgent(agentId, message);
      
      res.writeHead(result.success ? 200 : 500, { ...corsHeaders, 'Content-Type': 'application/json' });
      res.end(JSON.stringify(result));
    } catch (err) {
      res.writeHead(400, { ...corsHeaders, 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: '无效的 JSON 格式' }));
    }
    return;
  }
  
  // 静态文件服务 (所有非 API 请求)
  serveStaticFile(req, res, pathname);
});

// 启动服务
server.listen(PORT, () => {
  console.log(`AI办公室服务已启动`);
  console.log(`监听端口: ${PORT}`);
  console.log(`静态文件: http://localhost:${PORT}/`);
  console.log(`API 地址: http://localhost:${PORT}/api/send-message`);
});

// 错误处理
server.on('error', (err) => {
  console.error('服务器错误:', err);
});
