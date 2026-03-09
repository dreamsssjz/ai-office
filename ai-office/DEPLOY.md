# AI Office 部署指南

## 本地启动

```bash
cd /Users/box/.openclaw/workspace/ai-office
bash start.sh
```

访问 http://localhost:5173

---

## 发布到公网（Cloudflare Tunnel）

### 第一步：安装 cloudflared

```bash
# 方式一：Homebrew（推荐）
brew install cloudflared

# 方式二：直接下载
curl -L https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-darwin-arm64 -o /usr/local/bin/cloudflared
chmod +x /usr/local/bin/cloudflared
```

### 第二步：登录 Cloudflare（需要浏览器）

```bash
cloudflared tunnel login
```

浏览器会打开 Cloudflare 授权页面，登录你的账号并授权。

### 第三步：创建隧道

```bash
cloudflared tunnel create ai-office
```

记下输出的 Tunnel ID（格式类似 `xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx`）

### 第四步：创建配置文件

将下面内容保存为 `~/.cloudflared/config.yml`，替换 `<TUNNEL_ID>` 和 `<YOUR_DOMAIN>`：

```yaml
tunnel: <TUNNEL_ID>
credentials-file: /Users/box/.cloudflared/<TUNNEL_ID>.json

ingress:
  - hostname: ai-office.<YOUR_DOMAIN>
    service: http://localhost:5173
  - hostname: api.ai-office.<YOUR_DOMAIN>
    service: http://localhost:3001
  - service: http_status:404
```

> 如果没有自己的域名，可以用 Cloudflare 免费子域名，第三步会自动分配一个 `*.trycloudflare.com` 地址。

### 第五步：DNS 配置

```bash
cloudflared tunnel route dns ai-office ai-office.<YOUR_DOMAIN>
cloudflared tunnel route dns ai-office api.ai-office.<YOUR_DOMAIN>
```

### 第六步：启动隧道

先启动应用：
```bash
bash /Users/box/.openclaw/workspace/ai-office/start.sh
```

再启动隧道（新开一个终端）：
```bash
cloudflared tunnel run ai-office
```

### 快速测试（无需账号，临时链接）

如果只是想快速看效果，可以用临时隧道（链接24小时有效）：

```bash
# 先启动应用
bash /Users/box/.openclaw/workspace/ai-office/start.sh

# 新开终端，启动临时隧道
cloudflared tunnel --url http://localhost:5173
```

终端会输出一个 `https://xxxx.trycloudflare.com` 地址，直接访问即可。

---

## 设为开机自启（可选）

```bash
# 后端服务
sudo cloudflared service install
```

前端建议用 `pm2` 管理：
```bash
npm install -g pm2
cd /Users/box/.openclaw/workspace/ai-office
pm2 start "npm run dev" --name ai-office-frontend
pm2 start "node server/index.js" --name ai-office-backend
pm2 save
pm2 startup
```
