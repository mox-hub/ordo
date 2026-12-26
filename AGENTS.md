---
title: AGENTS.md - 跨工具 AI 会话入口
description: 仓库统一 AI 指令入口（AGENTS.md 标准）——会话启动、治理铁律、技术栈、模块地图、文档导航、质量门禁、分支策略
id: ROOT-001
category: meta
status: active
version: 1.7.0
created: '2026-09-07'
modified: '2026-12-24'
scope: AI 会话（Claude Code / Codex / Cursor / opencode 等跨工具入口）
ai-session-types: all
ai-priority: critical
ai-freshness: realtime
ai-audiences: 'session:all'
tags: 'AI, governance, meta, entry, agents'
ordo_project_id: cmu8iciuo001sfyo0kc7uj6m1
ordo_file_type: agents
ordo_sync_mode: managed
---

# AGENTS.md — 跨工具 AI 会话入口

> **本文件 = 仓库统一 AI 指令入口**（跨工具 `AGENTS.md` 标准，Claude Code / Codex / Cursor / opencode 均原生读取），取代原根 `CLAUDE.md`（已合并入库）。v1.0.0（2026-09-07）随核心模型重构落地：数据模型已物理改名（`Task` 族 → `Issue` 族、`ExecutionRun` → `Execution`）。v1.1.0（2026-09-08）随需求治理收口更新：模块口径 40 目录、术语基线分支已合入、补契约知识域与需求入口闸门。v1.2.0（2026-09-17）随需求重审更新：能力卡口径 42 张、补重审三轴心与三批优先级指引。v1.3.0（2026-09-26）随 prompt 模块增量。v1.4.0（2026-10-11）工程体检对账：能力卡实测 67 张（42 张为 2026-09-17 重审逐卡范围）、后端 43 目录 / 49 个 @Module 声明、前端 42 模块目录；删除模块表中不存在的 `context`、`task-template`，补入 environment / search / workflow / ai-surface / release / tour。v1.5.0（2026-10-28）真相源入库：`docs/01-需求/`、`docs/02-架构设计/`、`docs/roadmap/` 根层 md 纳入版本控制，`check-doc-sync` 治理范围随之扩大。v1.6.0（2026-10-28）能力账本机器化：`scripts/gen-capability-ledger.mjs` 从能力清单解析 71 张卡生成 `能力账本-v1.json` + `摘要-v1.md`，`check:ledger` 入质量门禁；实测能力卡 71 张（A32/B10/C8/K3/X3/P1/S4/M10）、后端 43 目录 / 49 个模块内 @Module 声明、前端 43 模块目录。v1.7.0（2026-12-22，ADR-023「Agent 干活，Ordo 管账」定位重审）：平台重定位为异构编程 agent 的**工程账本与验收台**，执行侧唯一接入为 MCP（8 工具）；内置 AI / 派发与 CLI 适配（含 `ordo-runtime` 守护进程）/ 文档管理 / Linear 与插件 / 设计系统画廊等已退役，工作流引擎、团队与成员管理、`apps/mobile`、`apps/desktop` 冻结；实测后端 32 目录 / 35 个模块内 @Module 声明、前端 28 模块目录；`check:cli-contract` 门禁随守护进程删除，`quality:gate` 补入 `check:boundaries`。
>
> 三真相源：**代码实现** = 运行时真相；**docs/02-架构设计/** = 开发时真相；**PRD + 能力清单** = 需求真相。冲突时停止开发、人工裁决。
>
> **本文档自身受 `scripts/check-doc-sync.mjs` 管理**：必须保留 YAML frontmatter（`title`/`description`/`status`）；`docs/design/`、`docs/01-需求/`、`docs/02-架构设计/`、`docs/roadmap/` 根层 md 的变更需与本文件或 `CHANGELOG.md` 同 PR 提交。
>
> **文档版本控制范围（2026-10-28 起）**：`docs/` 不再整体排除，**真相子集必须入库受版本控制**——`docs/design/`（设计宪法）、`docs/01-需求/`（需求真相源：PRD、能力清单、测试矩阵、重审、需求入口）、`docs/02-架构设计/`（开发真相源：architecture、策略、决策日志）、`docs/roadmap/*.md`（管理与验收账，根层 md；报告/截图等子目录仍不入库）。其余 `docs/` 内容（reports、archive、diagrams、子目录资产）继续本地持有。理由：不进 git 的文档无评审、无历史、无法回滚，不能作为「真相源」。

## 一、会话启动清单

1. 读本文件 — 治理铁律 + 技术栈 + 模块地图
2. 读根 `architecture.md` — 主架构文档（v4，双表面/系统分层/主线对象/契约）
3. 读 `docs/01-需求/产品需求文档-v3.md` — 需求真相源（范式与愿景）
4. 读 `docs/01-需求/能力清单-v1.md` — 功能点总账（四条工作线 + **71 能力卡**（A32/B10/C8/D3/桥3/P1/S4/M10；42 张经 2026-09-17 重审）+ 候补区 + 重审三批优先级 §3.1；**新功能想法先走 `requirement-intake` skill**，开工登记附六问评审标准）。机器可读状态见 `docs/01-需求/能力账本-摘要-v1.md`（`pnpm ledger:gen` 生成，勿手改；2026-12-22 账本分布：done 17 / doing 18 / planned 18 / gap 15）
5. 涉及具体模块时读 `docs/02-架构设计/architecture/{backend,frontend}/modules.md`
6. 确认工作目录与分支状态

## 二、项目简介

Ordo (Ordo) 是**异构编程 agent 的工程账本与验收台**——「**Agent 干活，Ordo 管账**」（ADR-023，2026-12-22 定位重审）。工单与验收内核、裁决台（决策卡·审批·通知）、信任账、契约托管与发版、Git/GitHub 证据回流构成「慢层」：记账、守规矩、跨厂商、担责任。平台**不**代为拆解、派发或内置 AI 对话，执行侧唯一接入是 **MCP**（后端 `mcp-server` 模块 8 个工具：list_tasks / get_task_context / claim_task / update_task_status / submit_task_result / request_approval / get_context / search_entities）：

- **人类控制面**：React Web（项目/工单/验收/审批/契约/发版）
- **Agent 执行面**：用户自己的编程 agent（Claude Code / Codex / ZCode 等）经 MCP 接入，领取工单、回报结果

| 用户角色 | 核心需求 |
|----------|----------|
| 项目经理 | 任务分配、执行监控、审批决策 |
| 开发工程师 | 接收任务、执行代码、提交结果 |
| AI Agent | 经 MCP 领取工单与上下文、回报执行结果与证据 |

**差异化**：Agent 经 MCP 跨厂商接入 · 双轨成本（Token + 工时）· 信任演进（执行评估驱动的 Agent 信任等级）· **Acceptance 验收门禁收口执行闭环** 与 **工作区多库路由**。

> **ADR-023 修订注记（2026-12-22）**：定位已改判为「工程账本与验收台」。原「AI 原生双表面 / AI 同事代写治理条件」主轴段落保留为历史背景，其内置 AI 与派发链实现已退役。

**产品主轴（2026-09-08 裁决，历史背景——ADR-023 已改判，内置 AI 同事链路已退役）**：**AI 同事是手段，工程治理是目的**——治理条件（验收标准/完备性清单/契约）由 AI 同事代写、人确认、完整性审计把关，让不了解工程各环节的小白团队也能交付靠谱软件。四条工作线：主线=需求承接与拆解管道（CAP-P-01）、副线=CI/PR 证据回流（CAP-B-08）、支线=UX 手感与 e2e 深化（固定比例并行）。详见 `docs/01-需求/能力清单-v1.md` §二/§三。

**需求重审基线（2026-09-17 裁决，历史背景——ADR-023 已改判定位）**：**工程化可信度是下一阶段主轴**（做的是对的、能证明做成了、变化后仍可信——主要由 B 治理线兑现）；**AI Native 内生于功能设计**（「人确认」不得成为责任转移）；**非专业用户是核心考虑对象**（渐进展开交互，不做两套产品）。三批优先级（批一 P0=工程可信闭环：B-01/B-02/B-08/C-04/A-04+B-03/P-01/A-19）与逐卡复审见 `docs/01-需求/需求重审-总纲-v1.md`、`docs/01-需求/需求重审-逐卡意见-v1.md`；PRD 前提已修订为双入口（独立使用 + 生态接入，PRD v3.1 §18/§23）。其中「AI Native 内生」的内置 AI 实现已随 ADR-023 退役，治理条件改为人在平台录入、agent 经 MCP 领取。

## 三、治理铁律 [MUST]

| 规则 | 内容 | 违反后果 |
|------|------|---------|
| **中文优先** | 所有对话、文档、思考输出均用**中文** | MUST |
| **单一真相源** | 代码 = 运行时真相；设计文档 = 开发真相；PRD + 能力清单 = 需求真相 | 冲突时停止开发，人工裁决 |
| **文档即契约** | `[MUST]` 变更需显式更新文档；`[SHOULD]` 偏离记录到 `docs/02-架构设计/策略/决策日志.md`；`[MAY]` AI 自决 | 文档不同步 = CI 阻断 |
| **变更摘要** | 每次回复附变更摘要：修改范围 / 变更类型（feature/refactor/fix/config/docs）/ 影响分析 / 同步状态 | MUST |
| **不静默覆盖** | 文档/契约冲突一律升级人审，绝不静默覆盖 | MUST |

## 四、仓库结构（pnpm 11 + turbo 2 + pnpm catalog）

```
ordo/
├── apps/
│   ├── server/        # NestJS 10 + Prisma 6 (SQLite) —— 控制面 REST/WS + 工程账本内核 + MCP 执行接入 + 数据层
│   ├── frontend/      # React 19 + Vite 7 + Tailwind 4 —— 人类控制面 (web)
│   ├── cli/           # @ordo/cli：瘦客户端(ordo)：auth / config / workspace / project / mcp / api
│   ├── desktop/       # Electron 桌面壳【冻结：不再发包，ADR-023】
│   └── mobile/        # React Native 移动端【冻结：ADR-023】
├── packages/
│   └── ordo-shared/    # @ordo/shared：事件 / HTTP 封装 / 实体引用等（无 CLI adapters，runtime 协议已随守护进程删除）
├── openapi.json       # API 契约真相（供 contract:check / 前端类型生成）
└── scripts/           # 质量与巡检脚本（check-doc-sync / contract-check / api-audit / check-boundaries …）
```

> 依赖治理：`pnpm-workspace.yaml` 集中版本（catalog）+ `turbo.json` 任务编排 + husky/lint-staged 提交护栏 + knip/dependency-cruiser/renovate 巡检。Node/包管理基线：pnpm **11**（非 8）。

### 技术栈要点

| 层 | 技术 | 状态 |
|----|------|------|
| 后端 | NestJS 10 · Prisma 6 · SQLite（每工作区一库）| 主线 |
| 前端 | React 19 · Vite 7 · Tailwind 4 · **affectui 组件层（`components/aui/`，ADR-024）** | base-ui / radix / kibo-ui / @mox-hub 均已退场（`ui/` 仅存 3 件 vendored：sortable/chart/sheet） |
| 前端状态 | **Zustand 5**（唯一全局状态库）| 无 jotai |
| 异步 | TanStack Query v5 + TanStack Table | 主线 |
| 表单/校验 | React Hook Form + Zod | 主线 |
| 渲染 | react-markdown | 主线（CodeMirror 6 / MDX / AI SDK 已随 ADR-023 退役，源码零引用）|
| AI | 无内置 AI：执行侧由用户编程 agent 经 MCP 接入（后端 `mcp-server` 8 工具）| ADR-023 |
| 实时 | socket.io（Server Gateway / 前端 event-client）| 主线 |
| 桌面 | Electron 44 + electron-builder（ADR-014）| **冻结**（不再发包，ADR-023）|
| 测试 | Vitest 5（server / frontend / desktop / mobile / shared；`apps/cli` 修剪后仅剩连接类瘦命令、无测试文件，不再定义 test 任务）· Playwright（E2E）| 主线 |

## 五、常用命令

```bash
# 根目录
pnpm dev            # 并行启动 server + frontend
pnpm build          # 全仓构建（turbo）
pnpm lint           # Lint 所有包
pnpm quality:gate   # 全链路质量门禁（见 §七）
pnpm check:docs-sync
pnpm ledger:gen     # 能力清单 → 能力账本重新生成（改状态后必跑）
pnpm check:ledger   # 能力账本零漂移校验（门禁内）

# 测试（Vitest 5 全仓：server / frontend / desktop / mobile / shared；apps/cli 修剪后无测试文件，不定义 test 任务）
pnpm test           # 全仓单测（turbo run test）
pnpm test:watch     # server + frontend watch 模式
pnpm test:ui        # Vitest UI（frontend）
pnpm test:coverage  # server + frontend 覆盖率
pnpm test:e2e       # server E2E（vitest；前端 E2E 是 Playwright，在 apps/frontend）

# Server (apps/server)
pnpm dev:server     # nest start --watch
pnpm --filter ./apps/server prisma:migrate:dev
pnpm --filter ./apps/server build:template-db   # 重建工作区模板库
```

## 六、模块地图（v4 + ADR-023 修剪后，术语一律用新口径）

> 前后端模块结构、真实目录与模块注册顺序见
> `docs/02-架构设计/architecture/backend/modules.md`（**32 目录 / 35 个模块内 @Module 声明**，v4.5.0）
> 与 `frontend/modules.md`（**28 模块目录**，v4.4.0）。下为高层地图。

**域分组（概念归类：同域名，目录不一一对应；标注「冻结」= 代码保留、不再发展、入口隐藏，ADR-023）**

| 域 | 后端模块 | 前端模块 |
|----|---------|---------|
| 身份与访问 | `auth`（+`access-token`）| `auth` |
| 用户/团队/角色 | `user`·`team`·`role`（`team` 冻结）| `team-member`·`project-role`（冻结）|
| 项目与工作区 | `project`·`workspace`·`metadata`·`config` | `project`·`workspace`·`config`·`core-config` |
| 工单域（Task/Bug 统一）| `issue`·`issue-type`·`issue-template`·`iteration` | `issue` |
| 执行台账 | `execution`·`artifact` | `execution`·`executions`·`artifact` |
| 治理与验收 | `acceptance`·`trust`·`decision` | `acceptance`·`decision` |
| 契约知识 | `contract`·`release` | `contract`·`release` |
| 证据回流 | `git`·`integration`（GitHub）| `git`·`github`·`integration` |
| 接入面 | `mcp-server`（8 工具，执行侧唯一接入）| `mcp-server`（接入指引）；`settings` 含 MCP 接入与存储分区 |
| 协作与通知 | `collaboration`·`notification`·`mail`·`subscription`·`activity` | `notification`·`activity`·`desktop`（壳桥）|
| 总览 | `dashboard`（全局仪表盘聚合）| `project`（全局仪表盘页）|
| 系统/辅助 | `environment`·`search`·`admin` | `boot`·`search`·`settings`·`help`·`admin` |
| 冻结 | `workflow`（目录保留，`WorkflowModule` 已从 app.module 摘除）| `workflow`（目录保留，路由入口隐藏）|

> 后端共 **32 目录 / 35 个模块内 @Module 声明**（`auth` 拆 `access-token`、`git` 另含 `execution-worktree`、`integration` 另含 `github` 两个子模块声明；`workflow` 目录保留但未注册）；前端共 **28 模块目录**。ADR-023（2026-12-22）已退役：后端 `ai-hub`/`cli-dispatch`/`cli-provider`/`runtime`/`skills`/`prompt`/`document`/`memory`/`office`/`profile`/`playbook`/`plugins`，前端 `ai-hub`/`assistant`/`ai-surface`/`document`/`linear`/`intake`/`onboarding`/`tour`/`test-mode`/`design-system`/`analytics`/`delivery`/`office`/`prompt`/`skills`/`runtime` 等目录；`dashboard` 后端为保留页「全局仪表盘」的供血端点，随修剪保留（2026-12-24）；退役模块详见 git 历史。能力级归类与供血关系见 `docs/01-需求/能力清单-v1.md`。

**主线对象（数据模型）**

| 对象 | 模块 | 说明 |
|------|------|------|
| `Issue`（原 Task 族）| issue | 工单统一模型（Task/Bug），API `/issues` + `issueId` |
| `Acceptance` / 标准 / 证据 | acceptance | ★ 验收门禁（V3/V4 核心）|
| `Execution`（原 ExecutionRun）/ `ApprovalRequest` | execution | 执行台账状态机 / 审批 |
| `Member`（human / platform_ai_member / external_agent）| team | 统一主体身份（`team` 冻结）|
| `DecisionProposal` | decision | 决策卡（裁决台）|
| `ContractFileBinding`（三态绑定）| contract | 文档 spec ↔ 代码文件绑定（managed/synced/detached）|
| `Release` | release | 发版实体，CHANGELOG 唯一真相（单向再生）|

> 原 `Runtime`/`RuntimeSession`（runtime 模块）、`Document` 族 / `MemoryAtom`（document/memory 模块）已随 ADR-023 退役为**遗留只读模型**（本轮不改 Prisma schema，数据留作只读，导出与删表为后续批次）——完整清单见 `docs/02-架构设计/architecture/backend/modules.md` 数据模型一节。

## 七、契约与质量门禁

**跨层契约**

| 契约 | 位置 | 校验 |
|------|------|------|
| API 契约（三件套）| 仓库根 `openapi.json` | server `contract:export` → 前端 `api-types.gen.ts` → `contract:check` 零漂移 |
| 变更契约 | `CHANGELOG.md` | — |
| 需求契约（功能点总账）| `docs/01-需求/能力清单-v1.md`（配套 `测试映射矩阵-v1.md` / `需求入口流程-v1.md`）| `requirement-intake` skill 闸门：未进清单不得开工；状态变更后 `pnpm ledger:gen`，`check:ledger` 校验账本零漂移 |
| 文档契约 | 本文件 + `docs/README.md` + docs/ | `check:docs-sync`（**本文件为 CI 治理对象**）|

> 原「CLI 运行时协议」（`packages/ordo-shared/src/runtime/protocol.ts` ↔ server `modules/runtime/`，`check:cli-contract`）已随 `ordo-runtime` 守护进程删除而退役（ADR-023）。

**质量门禁（根 `quality:gate` 顺序）**：`type-check` → `lint` → `test`（全仓 Vitest）→ `contract:check` → server `test:e2e` → `api:audit --min=95` → `check:boundaries` → `check:ledger` → `check:docs-sync`。CI = `quality-gate.yml`（七并行 job + pnpm 缓存）。**文档不同步 / 能力账本漂移 / 验收证据缺失 / api 覆盖率不达标不得合并。**

**后端关键机制**：全局前缀 `/_api`；`x-workspace-id` 头 → `workspaceALS`（AsyncLocalStorage）→ 数据层按工作区路由到对应 SQLite 库（`default` = `DATABASE_URL`，新库以 `prisma/template.db` 复制初始化）；JWT + PAT 认证；Helmet/Throttler/CSRF/CORS 白名单。

## 八、分支策略与发布

```
main  ← pre-prod ← develop ← feat/* · chore/* · fix/*
hotfix/*（从 main 检出） · release/*（从 pre-prod 检出）
```

- 命名：`feat/<module>-<short-desc>` · `fix/<module>-<short-desc>` · `hotfix/<version>-<desc>` · `release/<version>` · `chore/<short-desc>`
- 流程：`develop → pre-prod → main`；标签：dev 无 / alpha `-alpha` / beta `-beta` / rc `-rc.N` / release 无后缀
- **术语口径基线**：`fix/core-model-refactor` 已随 PR #23/#24 合入 develop（2026-09-08）并删分支——Prisma `Task` 族 → `Issue` 族、`ExecutionRun` → `Execution` 的新口径已是全仓唯一真相（API `/issues` + `issueId`、目录 `modules/issue` 族），旧名仅存于历史文档。

## 九、AI 协作约定

- 改模块前先读 `docs/02-架构设计/architecture/{backend,frontend}/modules.md` 对应域，遵守模块放置规范（前端：模块专用组件入 `modules/{module}/components`，跨模块业务组件入 `shared/components`，UI 原子入 `components/ui`）。
- 契约驱动：涉及 API 字段 → 先动根 `openapi.json` / 后端 DTO，再 `contract:export` 生成前端类型，禁手工改 `api-types.gen.ts`。
- **执行侧能力只经 MCP 暴露，不得在平台内重新引入派发链或内置模型调用（ADR-023）**。
- 行为/状态变更 → 同步 `docs/` 设计文档 + `CHANGELOG.md`（文档即契约）。
- 定义完成：改完自查 `pnpm quality:gate`（或最小子集 type-check + test + lint），并在回复附变更摘要。
- 需求入口：新功能想法 / 功能变更 / 功能废弃一律先走 `requirement-intake` skill（流程见 `docs/01-需求/需求入口流程-v1.md`）——**未进能力清单（`docs/01-需求/能力清单-v1.md`）的功能不得开工**；测试映射与缺口账见 `docs/01-需求/测试映射矩阵-v1.md`。
- 能力状态变更（开工/交付/改判）→ 同一 PR 内更新能力清单卡内 `状态` 并跑 `pnpm ledger:gen` 重生账本；`check:ledger` 红 = 清单与账本不一致，禁止手改账本文件绕过。

<!-- BEGIN ordo:managed:project-intro -->
# Ordo

Ordo 自举（dogfooding）：用 Ordo 管理 Ordo 自己的开发——需求管理、发布与版本管理、任务与文档纳入本系统管辖
<!-- END ordo:managed:project-intro -->