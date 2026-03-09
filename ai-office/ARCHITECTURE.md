# AI 朝廷 v1.0.0 技术架构文档

## 1. 架构概览

```
┌─────────────────────────────────────────────────────────────┐
│                        用户层                                │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐  │
│  │   Web 浏览器 │  │  移动端浏览器 │  │  Cloudflare Tunnel  │  │
│  └──────┬──────┘  └──────┬──────┘  └──────────┬──────────┘  │
└─────────┼────────────────┼───────────────────┼──────────────┘
          │                │                   │
          └────────────────┴───────────────────┘
                              │
┌─────────────────────────────┼───────────────────────────────┐
│                        接入层                              │
│              Cloudflare Edge Network                        │
│                     (CDN + Tunnel)                          │
└─────────────────────────────┬───────────────────────────────┘
                              │
┌─────────────────────────────┼───────────────────────────────┐
│                      应用服务层                            │
│  ┌─────────────────────────────────────────────────────┐   │
│  │              Vite Dev Server (Port 5173)            │   │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  │   │
│  │  │   React 19  │  │  Tailwind 4 │  │  Pixel Art  │  │   │
│  │  └─────────────┘  └─────────────┘  └─────────────┘  │   │
│  └─────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

## 2. 前端架构

### 2.1 技术栈

| 技术 | 版本 | 用途 |
|------|------|------|
| React | 19.2.0 | UI 框架 |
| Vite | 7.3.1 | 构建工具 |
| Tailwind CSS | 4.2.1 | 样式框架 |
| CSS Animation | - | 动画效果 |

### 2.2 组件架构

```
src/
├── components/
│   ├── CourtSceneV2.jsx      # 主场景组件
│   ├── PixelSprite.jsx       # 像素精灵组件
│   ├── DayNightCycle.jsx     # 昼夜循环组件
│   ├── CourtScene.jsx        # 场景组件
│   ├── PixelCharacter.jsx    # 像素人物组件
│   ├── LeftPanel.jsx         # 左侧面板
│   ├── DetailPanel.jsx       # 详情面板
│   └── EmployeeCard.jsx      # 成员卡片
├── data.js                   # 数据定义
└── App.jsx                   # 应用入口
```

### 2.3 核心组件说明

#### CourtSceneV2.jsx
- **职责**: 主场景渲染、人物位置管理、交互处理
- **关键功能**:
  - 四区域地图渲染
  - 人物位置自动分配
  - 点击交互处理
  - 时间同步

#### PixelSprite.jsx
- **职责**: 像素风格人物渲染
- **关键功能**:
  - 32x48px 像素精灵
  - 32 色限制调色板
  - 四方向行走动画（4帧）
  - 状态气泡显示

#### DayNightCycle.jsx
- **职责**: 昼夜循环与光源效果
- **关键功能**:
  - 现实时间同步
  - 12 时辰计算
  - 夜间光源效果
  - 亮度调节（0.2 - 1.0）

## 3. 数据模型

### 3.1 成员数据结构

```javascript
{
  id: 'xiaoshuai',
  name: '小帅',
  role: '丞相',
  type: 'civil',  // civil:文臣, military:武将
  status: 'working', // working, meeting, idle, offline
  avatar: '👤',
  currentTask: '项目管理',
  weeklyStats: {
    completed: 12,
    inProgress: 3
  }
}
```

### 3.2 场景区域定义

```javascript
{
  court: { 
    x: 1, y: 1, w: 14, h: 8, 
    name: '朝堂', 
    color: '#722F37',
    walkable: { x: [2, 13], y: [6, 8] }
  },
  study: { 
    x: 17, y: 1, w: 14, h: 8, 
    name: '御书房', 
    color: '#2F4F4F'
  },
  training: { 
    x: 1, y: 11, w: 14, h: 8, 
    name: '演武场', 
    color: '#556B2F'
  },
  quarters: { 
    x: 17, y: 11, w: 14, h: 8, 
    name: '厢房', 
    color: '#8B4513'
  }
}
```

## 4. 部署架构

### 4.1 Cloudflare Tunnel 配置

```yaml
tunnel: ec0b5cf1-d671-43ca-934c-5ec6fb0a1b4f
credentials-file: ~/.cloudflared/ec0b5cf1-d671-43ca-934c-5ec6fb0a1b4f.json

ingress:
  - hostname: office.boxsblog.com
    service: http://localhost:5173
  - hostname: www.boxsblog.com
    service: http://localhost:5173
  - service: http_status:404
```

### 4.2 DNS 配置

| 域名 | 类型 | 目标 |
|------|------|------|
| office.boxsblog.com | CNAME | ec0b5cf1-d671-43ca-934c-5ec6fb0a1b4f.cfargotunnel.com |
| www.boxsblog.com | CNAME | ec0b5cf1-d671-43ca-934c-5ec6fb0a1b4f.cfargotunnel.com |

## 5. 性能优化

### 5.1 渲染优化
- 使用 CSS transform 代替 left/top 定位
- 动画使用 requestAnimationFrame
- 像素精灵使用静态生成，避免运行时计算

### 5.2 网络优化
- 静态资源通过 Cloudflare CDN 分发
- 使用 QUIC 协议降低延迟

## 6. 安全考虑

### 6.1 CORS 配置
```javascript
// vite.config.js
server: {
  allowedHosts: [
    'localhost',
    'office.boxsblog.com',
    'www.boxsblog.com',
    '.boxsblog.com',
    '.trycloudflare.com'
  ]
}
```

### 6.2 访问控制
- 生产环境使用 HTTPS
- Cloudflare 代理提供 DDoS 防护

## 7. 扩展性设计

### 7.1 未来功能预留
- WebSocket 实时通信接口
- 后端 API 集成点
- 多主题切换支持

### 7.2 模块化设计
- 组件高内聚低耦合
- 数据与视图分离
- 配置驱动开发

## 8. 监控与日志

### 8.1 日志位置
- Tunnel 日志: `/tmp/ai-office-tunnel.log`
- 应用日志: 浏览器控制台

### 8.2 关键指标
- 页面加载时间
- Tunnel 连接状态
- 用户交互统计
