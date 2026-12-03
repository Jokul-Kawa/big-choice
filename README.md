# 人生沙盘 · Big Choice

一句话说出你正在纠结的人生选择，在多个平行世界里把未来几年先过一遍。纯本机 Web Worker 蒙特卡洛引擎推演（500 种未来分布），数据只留在你的设备上。

- **在线体验**：[https://rensheng-shapan.pages.dev](https://rensheng-shapan.pages.dev)
- **技术栈**：React 19 + TypeScript + Vite 8 + Zustand + Three.js (`@react-three/fiber`) + Web Worker + Cloudflare Pages Functions

## 核心特性

- **多剧本并行推演**：换工作、考研/考公/直接工作、租房 vs 买房、自定义人生选择及多款随机盲盒剧本。
- **纯本机透明数值引擎**：所有收入、税费、房贷、通勤与情绪变化均由确定性引擎在浏览器 Web Worker 内算出（`app/src/engine/`），AI 仅用于可选的意图解析与文本润色，绝不编造结果数字。
- **3D 建筑微缩沙盘 + 剧场级 3D-CG 演出**：天气、昼夜、季节、加班灯光、存款金条与状态立绘全部由真实引擎数值驱动；WebGL 不可用时自动降级为 SVG 沙盘。
- **复盘、分支对比与海报导出**：支持关键时刻回溯重选、运气 vs 选择归因拆分、多风格高清 PNG 结局海报生成。
- **可选 AI 助手（离线亦可完整游玩）**：支持接入内置 Cloudflare Pages AI 中继，或由用户自行连接 OpenAI 兼容接口（默认会话级保存密钥、直连选定平台）。

## 本地运行

```bash
cd app
npm install
npm run dev
```

常用命令（在 `app/` 目录下执行）：

```bash
npm run typecheck   # TypeScript 严格类型检查（含 src / dev / functions）
npm run lint        # oxlint 静态检查
npm test            # Vitest 全量单元测试（33 个测试文件 / 364 项用例）
npm run build       # 构建生产包至 app/dist
npm run deploy      # 构建并部署至 Cloudflare Pages
```

## 目录结构

- [`app/`](./app/) — Web 前端、纯 TS 推演引擎、3D 沙盘、单元测试与 Cloudflare Pages Functions
- [`docs/`](./docs/) — 产品设计手册、规格文档与 AI 接口约定
- [`reports/`](./reports/) & [`research_notes/`](./research_notes/) — 前期市场与产品调研笔记
