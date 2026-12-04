<div align="center">

# 人生沙盘 · Big Choice

**一句话说出你正在纠结的人生选择，在多个平行世界里把未来几年先过一遍**

[![Live Demo](https://img.shields.io/badge/Live%20Demo-rensheng--shapan.pages.dev-10B981?style=flat-square&logo=cloudflarepages&logoColor=white)](https://rensheng-shapan.pages.dev)
[![React 19](https://img.shields.io/badge/React-19.3-61DAFB?style=flat-square&logo=react&logoColor=111)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-7.0-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Three.js](https://img.shields.io/badge/Three.js-R3F-111111?style=flat-square&logo=threedotjs&logoColor=white)](https://threejs.org/)
[![TLA+](https://img.shields.io/badge/Formal%20Spec-TLA%2B%20(6%20Models)-7C3AED?style=flat-square)](#形式化验证与测试体系)
[![Privacy](https://img.shields.io/badge/Privacy-Local--First%20Web%20Worker-0EA5E9?style=flat-square)](#核心架构)

[在线体验](https://rensheng-shapan.pages.dev) · [特性亮点](#特性亮点) · [核心架构](#核心架构) · [形式化验证](#形式化验证与测试体系) · [本地运行](#本地运行) · [AI 中继配置](#可选-ai-中继与开发工具)

</div>

---

## 项目简介

**人生沙盘（Big Choice）** 是一款基于 **纯本机 Web Worker 蒙特卡洛推演引擎 + 3D 微缩沙盘** 的交互式人生决策模拟器。你只需用一句话描述眼前纠结的重大选择，每个备选方向都会化作一个独立演化的平行世界——按月推演未来数年的收入、税费、房贷、通勤与情绪起伏，并在关键转折点停下交由你亲自拍板。所有数值计算均在你的浏览器本地完成，无需上传隐私数据，最终生成包含 **500 种平行未来分布**、**运气 vs 选择归因拆分** 与 **可收藏结局海报** 的复盘报告。

---

## 特性亮点

- **多剧本并行推演与自定义沙盘**：内置「换工作」「考研 / 考公 / 直接工作（三世界）」「租房 vs 买房」三大专题包、8 套自定义人生选择模板及多款随机挑战剧本，支持移动端一屏式决策队列与桌面端多世界同步视图。
- **纯本机透明数值引擎**：零 DOM 依赖的纯 TypeScript 引擎在 Web Worker 中执行 **500 次共同随机数（CRN）蒙特卡洛推演**（性能目标 `≤ 300 ms`），完整覆盖个税、社保/公积金、房贷、考试概率与坏运气事件，所有输入均标注数据来源（`user` / `typical_table` / `template` 等）。
- **数据驱动的 3D 微缩沙盘 + 剧场级演出**：基于 Three.js（`@react-three/fiber`）构建实时 3D 城市微缩模型与 13 组高光剧情演出——天气、昼夜、季节、加班灯光、存款金条与角色表情全部由真实引擎数值驱动；WebGL 不可用时无缝降级为手绘 SVG 沙盘。
- **复盘、分支回溯与高清海报导出**：支持在任意关键时刻回溯重选（分支随机流严格隔离，仅在分叉点产生差异）、定量拆分「运气 vs 个人选择」贡献度，并导出多风格高清 PNG 结局海报（兼容手机端与微信长按保存）。
- **离线完整可玩 + 可选 AI 增强**：不开启 AI 即可体验全部核心推演与剧情；开启 AI 后仅用于意图解析、选项参数细化（受硬边界钳制并需用户确认）与日记文案润色，**绝不编造任何结果数字**。
- **TLA+ 状态机形式化验证**：使用 6 份 TLA+ 形式化模型覆盖全部 12 个隐式状态机，并与 Vitest 回归测试联动，系统性消除并发、队列与状态流转缺陷。

---

## 核心架构

```mermaid
flowchart TB
    IN["一句话输入 / 剧本选择"] --> PARSE["本地规则解析<br/>*Sentence.ts + 典型值表"]
    IN -.->|"可选增强（可关闭）"| AI["AI 层 (app/src/ai/)<br/>Cloudflare Pages Relay / 自有 OpenAI API"]
    AI -.->|"结构化参数建议（硬边界钳制）"| PARSE

    PARSE --> WORKER["Web Worker 推演桥 (app/src/worker/)"]
    subgraph ENGINE["纯 TS 确定性推演引擎 (app/src/engine/)"]
        RNG["Counter-Based RNG<br/>hash(seed, stream, index)"]
        SIM["月度循环 sim.ts<br/>tax · loans · exams · housing · badluck"]
        ENS["500 路蒙特卡洛 ensemble.ts<br/>共同随机数 + 运气/选择归因"]
        RNG --> SIM --> ENS
    end
    WORKER --> ENGINE

    ENGINE --> STATE["Zustand 状态机 + IndexedDB 存档"]
    STATE --> WORLD["3D 微缩沙盘 (@react-three/fiber)<br/>WebGL 不可用时自动降级 SVG"]
    STATE --> DEBRIEF["复盘对比 · 关键时刻回溯 · PNG 结局海报"]
    TLA["TLA+ 形式化模型 (tla/*.tla)<br/>12 个核心状态机不变量验证"] -.->|"模型检测与回归守护"| STATE
```

---

## 形式化验证与测试体系

仓库在 [`tla/`](./tla/) 与 [`app/src/tla/`](./app/src/tla/) 中引入了面向前端与引擎状态机的 **TLA+ 形式化建模**（覆盖全部 12 个隐式状态机，累计验证并修复 42 项逻辑缺陷）：

| TLA+ 模型规格 | 覆盖状态机与守护范围 |
| --- | --- |
| `ScreenAndAsyncGame.tla` | 页面路由切换与异步 Web Worker 推演请求竞态 |
| `EngineEmploymentAndEffects.tla` | 职业状态流转、空窗期社保与自定义效果块边界 |
| `EngineHousingAndExams.tla` | 租购切换、按揭贷款与考研/考公周期状态 |
| `HighlightsAndOverlays.tla` | 高光演出队列与弹窗遮罩层级一致性 |
| `AiSettingsAndRelay.tla` | 内置 AI 中继连接、超时回退与密钥会话隔离 |
| `ShopAndStorageQueue.tla` | 纪念品小铺权益解锁与 IndexedDB 串行写入队列 |

全量自动化测试由 **36 个 Vitest 测试套件** 组成，覆盖数值精度（`±¥0.01`）、引擎性能基准、分支隔离、常识校验、文案适配、AI 中继、TLA+ 回归与海报生成。

---

## 本地运行

需要 **Node.js 20+**（如需直接运行 `.ts` 辅助脚本建议使用 Node.js 24+）：

```bash
git clone https://github.com/Jokul-Kawa/big-choice.git
cd big-choice/app
npm install
npm run dev
```

### 常用开发命令（在 `app/` 目录下执行）

| 命令 | 说明 |
| --- | --- |
| `npm run dev` | 启动 Vite 8 开发服务器（HMR） |
| `npm run typecheck` | TypeScript 严格类型检查（`tsc -b --noEmit`，覆盖 `src/`、`dev/`、`scripts/`） |
| `npm run lint` | 运行 `oxlint` 静态代码检查 |
| `npm test` | 运行全部 36 个 Vitest 测试套件（串行执行以保障性能基准稳定） |
| `npm run build` | 类型检查并构建生产包至 `app/dist/` |
| `npm run preview` | 本地预览构建产物 |
| `npm run deploy` | 构建并部署至 Cloudflare Pages（锁定 `wrangler@4.40.0` 以保障国内直连） |

单测调试示例：

```bash
npx vitest run src/engine/__tests__/engine.test.ts -t "T13"
```

---

## 可选 AI 中继与开发工具

<details>
<summary>点击展开 Cloudflare Pages 内置 AI 中继环境变量与视觉调试面板</summary>

### 内置 AI 中继（`app/functions/api/ai/[[path]].ts`）

随 `npm run deploy` 自动部署，在 Cloudflare Pages → Settings → Environment variables 中配置以下变量即可启用一键内置 AI：

| 环境变量 | 必填 | 说明 |
| --- | --- | --- |
| `AI_API_KEY` | 是（Secret） | 上游 API 密钥（如 SiliconFlow / DeepSeek） |
| `AI_BASE_URL` | 否 | 上游接口地址，默认 `https://api.siliconflow.cn/v1` |
| `AI_MODEL` | 否 | 上游模型名称，默认 `Qwen/Qwen3-8B` |
| `AI_PASSCODE` | 否（Secret） | 好友内测解锁口令 |
| `AI_DAILY_LIMIT` | 否 | 单 IP 每日免费体验次数，默认 `3` |
| `AI_PRO_SECRET` / `AI_PRO_CODES` | 否（Secret） | AI Pass 校验密钥或静态口令（`AI_PRO_DAILY_LIMIT` 默认 `100`） |

本地开发联调自定义 AI 代理：启动前设置 `AI_PROXY_TARGET=http://127.0.0.1:8080` 即可转发 `/ai-proxy/*`。

### 视觉调试工作台（在 `npm run dev` 下访问）

- `/dev/world-harness.html` — 3D 微缩沙盘状态与主题调试
- `/dev/char-harness.html` — 角色外观预设与服装调试
- `/dev/card-harness.html` — 关键时刻决策卡与结局海报排版调试
- `/ai-guide.html` — 面向玩家的 AI 接入配置指南

</details>

---

## 目录结构

```text
big-choice/
├── app/
│   ├── functions/api/ai/        # Cloudflare Pages Functions 内置 AI 中继
│   ├── dev/                     # 3D 沙盘 / 角色 / 卡片独立视觉调试页
│   ├── public/                  # 头像、高光演出图与玩家 AI 指南
│   └── src/
│       ├── engine/              # 纯 TS 确定性推演引擎（rng/sim/ensemble/tax/loans/exams/housing）
│       ├── content/             # 简体中文本地化典型值表、日记文案与多剧本数据包
│       ├── worker/              # Web Worker 异步调度桥
│       ├── ai/                  # 可选 OpenAI 兼容接入与参数细化层
│       ├── tla/                 # 内置模型检测器与状态机回归测试
│       ├── state/ & lib/        # Zustand 状态管理、IndexedDB 存档与复盘归因
│       ├── shop/                # 好友内测纪念品小铺与 Feature Flag 控制
│       └── ui/                  # 3D 场景、SVG 降级沙盘、决策界面与 PNG 海报导出
├── tla/                         # 6 份 TLA+ 形式化规格与配置文件
├── docs/                        # 产品设计主手册（product-manual-v2.md）与 AI 接口约定
├── reports/ & research_notes/   # 市场调研、中国典型参数来源与产品笔记
└── CLAUDE.md                    # 项目工程规范与架构约定
```

---

## 许可证

当前仓库为个人项目，暂未声明开源许可证；如需二次分发或商用请联系作者。
