# AI 朝廷 v1.0.0

> AI 团队可视化管理系统 - 像素风朝廷主题

![版本](https://img.shields.io/badge/version-1.0.0-blue)
![React](https://img.shields.io/badge/React-19.2-61DAFB)
![Vite](https://img.shields.io/badge/Vite-7.3-646CFF)

## 🎮 在线体验

- **主站**: https://www.boxsblog.com
- **备用**: https://office.boxsblog.com

## 📸 截图

![AI朝廷截图](./screenshot-final.png)

## ✨ 核心功能

### 1. 可视化团队管理
- 7个 AI 成员（丞相、翰林、尚书、侍郎等）
- 四区域场景：朝堂、御书房、演武场、厢房
- 像素风格人物，支持行走动画

### 2. 智能场景机制
| 状态 | 文臣位置 | 武将位置 |
|------|----------|----------|
| 汇报时 | 御书房 | 御书房 |
| 工作时 | 朝堂 | 演武场 |
| 休息时 | 厢房 | 厢房 |

### 3. 实时时间同步
- 与现实北京时间同步
- 12 时辰显示（子丑寅卯...）
- 昼夜自动切换 + 夜间光源效果

### 4. 交互功能
- 点击人物查看详情
- 发送消息
- 分配任务
- 实时状态气泡

## 🏗️ 技术架构

详见 [ARCHITECTURE.md](./ARCHITECTURE.md)

## 📋 需求说明

详见 [REQUIREMENTS.md](./REQUIREMENTS.md)

## 🚀 快速开始

```bash
# 安装依赖
npm install

# 开发模式
npm run dev

# 构建生产版本
npm run build

# 预览生产版本
npm run preview
```

## 📦 部署

### Cloudflare Tunnel（推荐）
```bash
cloudflared tunnel run ai-office
```

### 本地访问
http://localhost:5173

## 👥 团队成员

| 角色 | 职责 | 场景位置 |
|------|------|----------|
| 小帅 | 主控/丞相 | 朝堂 |
| 翰林 | 需求分析师 | 御书房 |
| 尚书 | 技术架构师 | 御书房 |
| 侍郎 | UI设计师 | 朝堂 |
| 侍卫 | 前端开发 | 演武场 |
| 将领 | 后端开发 | 演武场 |
| 御史 | 测试员 | 厢房 |

## 📝 版本历史

### v1.0.0 (2026-03-10)
- ✨ AI 朝廷复杂版完成
- 🌙 夜间光源效果
- ⏰ 现实时间同步
- 🏃 智能场景分配
- 💬 消息与任务系统

## 📄 许可证

MIT License

---
Made with ❤️ by AI 朝廷团队
