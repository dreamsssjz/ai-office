// Mock data — replace with real OpenClaw sessions API later
export const EMPLOYEES = [
  {
    id: 'xiaoshuai',
    name: '小帅',
    emoji: '🧠',
    role: '主控助手',
    status: 'working',
    task: '正在处理用户请求：AI办公室可视化界面开发',
    color: '#4ade80',
    startTime: Date.now() - 1000 * 60 * 42, // 42 min ago
    history: ['协调前端开发任务', '分配项目模块', '审查技术方案'],
  },
  {
    id: 'agent-frontend',
    name: '小前',
    emoji: '🎨',
    role: '前端助手',
    status: 'working',
    task: '重构 AI Office 像素风 UI 组件',
    color: '#4ade80',
    startTime: Date.now() - 1000 * 60 * 18,
    history: ['搭建 React 基础框架', '配置 Tailwind CSS'],
  },
  {
    id: 'agent-02',
    name: '小码',
    emoji: '💻',
    role: '代码助手',
    status: 'idle',
    task: '等待任务分配',
    color: '#60a5fa',
    startTime: Date.now() - 1000 * 60 * 120,
    history: ['完成后端 API 接口文档'],
  },
  {
    id: 'agent-03',
    name: '小研',
    emoji: '🔍',
    role: '调研助手',
    status: 'meeting',
    task: '与小帅讨论技术方案',
    color: '#facc15',
    startTime: Date.now() - 1000 * 60 * 8,
    history: ['调研竞品像素风设计', '整理技术选型报告'],
  },
  {
    id: 'agent-04',
    name: '小写',
    emoji: '✍️',
    role: '文案助手',
    status: 'idle',
    task: '无任务',
    color: '#60a5fa',
    startTime: Date.now() - 1000 * 60 * 200,
    history: ['撰写产品介绍文案'],
  },
  {
    id: 'agent-05',
    name: '小安',
    emoji: '🔒',
    role: '安全助手',
    status: 'offline',
    task: '—',
    color: '#6b7280',
    startTime: null,
    history: ['完成登录鉴权模块设计'],
  },
]

export const STATUS_CONFIG = {
  working: { label: '工作中', color: '#4ade80', bg: '#0a1a0a' },
  meeting: { label: '开会中', color: '#facc15', bg: '#1a1400' },
  idle:    { label: '空闲',   color: '#60a5fa', bg: '#0a0f1a' },
  offline: { label: '离线',   color: '#4b5563', bg: '#111827' },
}

export const ROOMS = [
  { key: 'working', title: '工位区',  icon: '🖥️',  statusFilter: ['working'] },
  { key: 'meeting', title: '会议室',  icon: '📋',  statusFilter: ['meeting'] },
  { key: 'idle',    title: '休息区',  icon: '☕',  statusFilter: ['idle']    },
  { key: 'offline', title: '离线区',  icon: '💤',  statusFilter: ['offline'] },
]
