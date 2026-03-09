# MEMORY.md - 长期记忆

## 用户
- 称呼：老板
- 时区：Asia/Shanghai
- 偏好：简洁、逻辑清晰

## 团队
共7个AI成员，均通过飞书独立账号接入，配置在 `~/.openclaw/openclaw.json`。
成员：小帅(main)、需求分析师(analyst)、技术架构师(architect)、UI设计师(designer)、前端开发(frontend)、后端开发(backend)、测试员(tester)。

## 进行中的项目
- **AI员工办公室可视化**：像素风界面，代码在 `/Users/box/.openclaw/workspace/ai-office`，DNS已配好，待 Cloudflare Tunnel 上线。

## 重要配置
- Mac mini 公网IP：`120.244.232.249`，内网：`192.168.1.133`
- 域名：`boxsblog.com`（Cloudflare管理），已配 `office.boxsblog.com`
- 模型代理：`https://code.aipor.cc`
- 图片识别：openai/gpt-5.4 通过代理，已验证可用

## 跨agent通信
sessions_send 需要用 sessionKey 格式：`agent:<agentId>:feishu:direct:<userId>`
各agent的飞书用户ID（老板的）：`ou_b587e7d22599298b168f684082bc8023`
