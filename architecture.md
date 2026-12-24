---
title: 架构总览
description: 主架构文档（V4）——双表面架构、Monorepo 结构、系统分层、主线对象、跨层契约、安全与质量门禁
id: ROOT-002
category: architecture
status: active
version: 4.2.0
created: 2026-05-29
modified: 2026-12-24
scope: 系统架构设计
ai-session-types: all
ai-priority: high
ai-freshness: weekly
ai-audiences: session:all
tags: architecture, backend, frontend, cli, runtime
---

# 架构总览

> 本文档是系统**主架构文档**（AI 会话第二步阅读）。v4.0.0（2026-09-07）对齐仓库实况：pnpm/turbo/catalog 工具链、四应用 + @ordo/shared、后端 36 模块目录（38 Module 类）/ 前端 36 模块目录、工作区多库路由、Runtime 守护进程执行链、openapi 契约三件套。v4.1.0（2026-10-11）订正模块口径：后端 43 模块目录（modules/ 下 49 个 Module 类，app.module 直接挂载 45 个业务 Module）/ 前端 42 模块目录，删除不存在的 `context` 模块，补入 environment / search / workflow / ai-surface / release / tour。**v4.2.0（2026-12-23，ADR-023「Agent 干活，Ordo 管账」定位重审，裁决日期 2026-12-22）**：平台重定位为异构编程 agent 的工程账本与验收台，执行侧唯一接入为 MCP（8 工具）；内置 AI / 派发与 CLI 适配（`ordo-runtime` 守护进程、CLI adapters、runtime 模块）/ 文档管理 / Linear 与插件等已退役（workflow、team、mobile、desktop 冻结）；实测后端 32 目录 / 35 个模块内 @Module 声明、前端 28 模块目录（`dashboard` 为保留页「全局仪表盘」的供血端点，随修剪保留，2026-12-24）；`check:cli-contract` 门禁退役、`quality:gate` 补入 `check:boundaries`。
> **术语口径（2026-09 核心模型重构）**：`Task` 族 → `Issue` 族、`ExecutionRun` → `Execution`；模块目录与 API 面均为新口径（`/issues` + `issueId`）。
> 治理入口见 [[AGENTS.md|AGENTS.md]]；精简直览与完整模块结构见 `docs/02-架构设计/architecture/技术架构总览.md`。

## 1. 架构原则

- **模式**：Client-Server + REST + WebSocket
- **API 前缀**：`/_api`；Swagger `/_api/docs`；契约导出 `/_api/openapi.json`
- **部署**：可单进程托管前端静态产物（`FRONTEND_DIST_DIR`），亦可前后端分离
- **治理**：文档先行、契约驱动、测试可追溯；单真相源（代码 / 设计文档 / PRD 冲突时人工裁决）
- **UI 原则**：主线 `@base-ui/react` + shadcn 生成组件 + Tailwind 4；`components/{ui,brand,icons}` 为组件根；`@radix-ui` / `kibo-ui` / `jotai` 已退场
- **主体模型**：统一三类主体 `human` / `platform_ai_member` / `external_agent`（`Member` 统一身份）
- **工具链**：pnpm 11 workspace + catalog 版本集中 + turbo 2 任务编排 + husky/lint-staged

## 2. Monorepo 物理结构

```
ordo/
├── apps/
│   ├── server/        # NestJS 10 + Prisma 6 (SQLite)——控制面 REST/WS + 工程账本内核 + MCP 接入 + 数据层
│   ├── frontend/      # React 19 + Vite 7 + Tailwind 4——人类控制面 (web)
│   ├── cli/           # @ordo/cli：瘦客户端(ordo)：auth / config / workspace / project / mcp / api
│   ├── desktop/       # Electron 桌面壳【冻结：不再发包，ADR-023】
│   └── mobile/        # React Native 移动端【冻结：ADR-023】
├── packages/
│   └── ordo-shared/    # @ordo/shared：事件 / HTTP 封装 / 实体引用（CLI adapters 与 runtime 协议已删）
├── openapi.json       # API 契约真相（contract:check / 前端类型生成）
└── scripts/           # 质量与巡检脚本（check-doc-sync / contract-check / api-audit / check-boundaries …）
```

| 组件 | 技术 | 职责 |
|------|------|------|
| `apps/server` | NestJS 10 + Prisma 6 (SQLite) | 控制面 REST + 实时 WS + 工程账本内核 + 数据层 |
| `apps/frontend` | React 19 + Vite 7 + Tailwind 4 | 人类控制面（web） |
| `apps/cli` | Node + commander + @ordo/shared | 瘦客户端：`ordo` 命令（认证/工作区/项目/MCP 配置/API 调用） |
| `apps/desktop` | Electron 44 + electron-builder | 桌面壳【冻结：不再发包，ADR-023】 |
| `apps/mobile` | React Native | 移动端【冻结：ADR-023】 |
| `packages/ordo-shared` | 框架无关 TypeScript | 事件 / HTTP 封装（envelope、ordo-client）/ 实体引用（ordo-ref）|

## 3. 双表面架构

两个表面共享同一套后端服务（ADR-023 后：执行侧唯一接入为 MCP）：

```
┌─────────────────────────────────────────────────────────────┐
│  Human Surface   React Web（项目/工单/验收/审批/契约/发版）      │
│                  + Electron 桌面壳【冻结，ADR-023】             │
├─────────────────────────────────────────────────────────────┤
│  Agent Surface   用户自己的编程 agent（Claude Code / Codex /    │
│                  ZCode 等）经 MCP 接入（8 工具）                │
└─────────────────────────────────────────────────────────────┘
            ↓ 共享后端（REST /_api + WebSocket）↓
┌─────────────────────────────────────────────────────────────┐
│  Ledger Core     NestJS + 31 业务模块目录 + 事件总线            │
│  （工程账本内核）工单·验收·裁决·信任·契约·发版·证据回流          │
└─────────────────────────────────────────────────────────────┘
        agent 经 MCP 领取工单 / 回报结果与证据（无平台派发链）
                     ↓
        Acceptance 验收门禁收口（非"完成即放行"，证据齐才通过）
```

> ADR-023（2026-12-22）：原「cli-dispatch 派发 → ordo-runtime 守护进程 → CLI adapters」链路已退役，平台不再代为拆解、派发或内置 AI 对话；保留的是「慢层」：记账、守规矩、跨厂商、担责任。

## 4. 系统分层

### 4.1 后端（NestJS + Prisma/SQLite）

```
apps/server/src/
├── core/           # config, crypto, database, logger, message-bus, audit, tracing, exceptions
├── common/         # decorators, dto, filters, guards, interceptors, pipes, security, throttler, utils
├── gateways/       # events.gateway（socket.io 实时事件推送）
├── i18n/           # nestjs-i18n（en / zh-CN）+ generated/
└── modules/        # 32 个业务模块目录（modules/ 下 35 个 Module 类，其中 31 个由 app.module 直接挂载）
```

`modules/` 域分组（**32 目录 / 35 Module 类**——`auth` 拆 `access-token`、`git` 另含 `execution-worktree`、`integration` 另含 `github`；`workflow` 目录保留但未注册，ADR-023）：

| 域 | 模块 | 说明 |
|---|---|---|
| 身份与访问 | `auth`(+`access-token`) | JWT + OAuth2 + PAT |
| 用户/团队/角色 | `user`·`team`·`role` | Member 体系、ProjectRoleDefinition（`team` 冻结，ADR-023）|
| 项目与工作区 | `project`·`workspace`·`metadata`·`config` | 项目 CRUD+里程碑、多库工作区、标签/状态定义、AppConfig |
| 工单域（Task/Bug 统一）| `issue`·`issue-type`·`issue-template`·`iteration` | Issue 统一模型、IssueType 适配引擎(customFields)、模板、迭代 |
| 执行台账 | `execution`·`artifact` | Execution 状态机与审批（ApprovalRequest）、执行产物 |
| 治理与验收 | `acceptance`·`trust`·`decision` | ★ 验收契约、信任评分、决策卡（DecisionProposal）|
| 契约知识 | `contract`·`release` | 契约文件绑定（三态）、发版与 CHANGELOG 再生 |
| 证据回流 | `git`·`integration`(+`github`) | Git、GitHub Pull Request / Review 证据 |
| 接入面 | `mcp-server` | 执行侧唯一接入：8 个 MCP 工具（ADR-023）|
| 协作与通知 | `collaboration`·`notification`·`mail`·`subscription`·`activity` | 协作卡、通知、MailOutbox、订阅、动态 |
| 总览 | `dashboard` | 全局仪表盘聚合（工作区级七段总览，全派生）|
| 系统/辅助 | `environment`·`search`·`admin` | 本地环境检测（node/git）、全局搜索、运维 |

> 原 `terminal` 已废弃并入 `runtime`；`runtime`/`ai-hub`/`cli-dispatch`/`cli-provider`/`skills`/`prompt`/`document`/`memory`/`office`/`profile`/`playbook`/`plugins` 已随 ADR-023（2026-12-22）退役，详见 git 历史；`dashboard` 一度随 CAP-C-06 列入删除范围，因其为保留页「全局仪表盘」唯一供血端点于 2026-12-24 恢复保留。模块注册顺序与真实目录见 `docs/02-架构设计/architecture/backend/modules.md`。

**数据层与工作区多库**：Prisma 6 + SQLite（每工作区一库）。请求经 `x-workspace-id` 头 → `workspaceALS`（AsyncLocalStorage）→ 数据层路由到对应库；`default` 工作区即 `DATABASE_URL`；新工作区以 `prisma/template.db` 为模板复制初始化。

### 4.2 前端（React + Vite + Tailwind 4）

```
apps/frontend/src/
├── main.tsx                 # 唯一 web 入口 → Provider 栈 → RouterProvider
├── App.tsx                  # 桌面端启动逻辑（壳桥感知；desktop 冻结后仅保留兼容）
├── app/router.tsx           # 路由真相源（createBrowserRouter + lazy）
├── modules/                 # 28 个业务模块目录（Feature-based；workflow 入口隐藏）+ modules/AGENTS.md 规范
├── shared/                  # 22 个子目录跨模块共享层（components/hooks/layout/theme…无 mdx）
├── infrastructure/          # api-client(generated/api-types.gen.ts) · event-client · store(zustand) · hooks
├── components/              # ui/(base-ui/shadcn) · raw/ · semantic/ · brand/ · icons/ + registry.ts（组件注册表）
└── i18n/ lib/ hooks/ test/  # 基础设施
```

- 状态：TanStack Query v5（服务端）+ **Zustand 5**（本地全局，无 jotai）；表单 react-hook-form + Zod；表格 TanStack Table。
- 渲染：react-markdown；图标 lucide-react + @lobehub/icons。（CodeMirror 6 / MDX / AI SDK 已随 ADR-023 退役，源码零引用）
- 测试：Vitest + Testing Library + msw；E2E Playwright（storageState 登录态）。
- 模块清单、放置规范、路由树见 `docs/02-架构设计/architecture/frontend/modules.md`。

### 4.3 执行接入（MCP，ADR-023 后）

- **Server 侧**：`mcp-server` 模块是执行侧唯一接入，提供 8 个工具：list_tasks / get_task_context / claim_task / update_task_status / submit_task_result / request_approval / get_context / search_entities；`mcp/servers` 控制器管理接入配置。
- **Agent 侧**：用户自己的编程 agent（Claude Code / Codex / ZCode 等）按接入配置直连 MCP，领取工单、回报结果与证据；`apps/cli` 瘦客户端提供 `ordo mcp` 等命令辅助配置。
- **执行闭环**：agent 经 MCP claim → update_status → submit_result → **Acceptance 验收门禁**收口；平台不派发、不内置模型调用。
- 原「`runtime` 登记 + `cli-dispatch` 派发 + `ordo-runtime` 守护进程 + CLI adapters」链路已退役（ADR-023，2026-12-22），历史设计见 git 历史。

## 5. 主线对象（数据模型，schema.prisma 116 model）

| 对象 | 模块 | 角色 |
|------|------|------|
| `Issue`（原 Task 族）| issue | 工单统一模型（Task/Bug），依赖/评论/状态机 |
| `IssueType` / `IssueTemplate` | issue-type / issue-template | 类型适配引擎（customFields）/ 模板 |
| `Acceptance` / `AcceptanceCriteria` / `AcceptanceEvidence` | acceptance | ★ 验收原子单位 |
| `Project` / `Iteration` | project / iteration | 聚合顶层 / 迭代 |
| `Execution`（原 ExecutionRun）/ `ApprovalRequest` | execution | 执行台账 / 审批治理 |
| `Member` / `MemberToolGrant` | team | 统一身份（human / platform_ai_member / external_agent；`team` 冻结）|
| `Repository` / `Commit` / `PullRequest` | git | 代码证据 |
| `DecisionProposal` | decision | 决策卡（裁决台）|
| `ContractFileBinding` | contract | 契约文件绑定（三态）|
| `Release` | release | 发版实体，CHANGELOG 唯一真相（单向再生）|
| `McpServerConfig` | mcp-server | MCP 接入配置 |

```
User ──┬── Member ── Project ── Iteration ── Issue(原Task族) ── Execution(原ExecutionRun)
       │                                            │                    │
       ├── 统一主体(human/ai_member/external_agent)  ├── Acceptance       ├── ExecutionStep/Artifact
       └── （信任账：trust 模块）                     └── ApprovalRequest  └── 审批：ApprovalRequest
```

**遗留只读模型（ADR-023，本轮不改 Prisma schema、不做删表迁移）**：schema 共 116 个模型，其中 **40 个**为退役能力的遗留模型——约束/索引保留在 schema 里，数据留作只读遗留，导出与删表为后续批次。包括：文档族 12（`Document`/`DocumentTag`/`DocumentAuthor`/`DocumentReviewer`/`DocumentTaskLinkAssignee`/`DocumentDigest`/`DocumentFolder`/`DocumentApproval`/`DocumentSection`/`DocumentTaskLink`/`DocumentVersion`/`DocumentReference`）、记忆 1（`MemoryAtom`）、内置 AI 7（`PromptTemplate`/`AIModelConfig`/`AIProviderConfig`/`AIConversation`/`AIMessage`/`AIUsageLog`/`SkillConfig`）、CLI 服务商与派发会话 4（`CliProviderConfig`/`CliSession`/`CliExecutionBinding`/`ContextPackSnapshot`）、运行时 3（`Runtime`/`RuntimeSession`/`RuntimeCapabilitySnapshot`）、工作流引擎 4（`AIWorkflowDefinition`/`AIWorkflowRun`/`WorkflowNodeRun`/`WorkflowEvent`）、插件 2（`Plugin`/`PluginPermission`）、终端会话 2（`TerminalSession`/`CommandExecution`）、Linear 链接 1（`IssueProviderLink`）、其它零引用 4（`CommitFile`/`MilestoneTask`/`GlobalSequence`/`IssueTemplateItem`）。

## 6. API 架构

### REST API（`/_api/*`）

| 模块 | 路径 | 说明 |
|------|------|------|
| Auth | `/_api/auth/*` | 认证（JWT/OAuth2）+ PAT（access-token）|
| Users/Teams | `/_api/users/*` · `/_api/members/*` · `/_api/teams/*` | 用户 / Member（冻结）/ 团队 |
| Projects | `/_api/projects/*` | 项目 CRUD + 里程碑 + 成员 |
| Issues | `/_api/issues/*`（含 `/issues/:issueId`）| 工单统一模型（原 tasks）|
| Iterations | `/_api/iterations/*` | 迭代 |
| Executions | `/_api/executions/*` | 执行台账（原 execution-runs）|
| MCP | `/_api/mcp/*` · `/_api/mcp/servers/*` | 执行侧唯一接入（8 工具）与接入配置 |
| Decisions | `/_api/decisions/*` | 决策卡 / 提案 |
| Git/Repos | `/_api/git/*` · `/_api/repositories/*` | Git / 仓库 |
| Contract/Release | `/_api/projects/:projectId/contract/*` · `/_api/releases/*` | 契约绑定 / 发版 |
| Acceptance | `/_api/acceptance/*` | ★ 验收契约 |

> API 真相：仓库根 `openapi.json`（server `contract:export`）；控制器路径以 `openapi.json` 为准。原 `/_api/ai/*`、`/_api/runtime/*`、`/_api/documents/*` 已随对应模块退役（ADR-023）。

### WebSocket Gateway

- 实时事件推送（gateways/events.gateway）· 执行状态变更 · 审批通知。（原 `/runtime/ws` 运行时会话事件已随 runtime 模块退役）

## 7. 跨层契约

| 契约 | 位置 | 校验 |
|------|------|------|
| 需求契约 | `docs/01-需求/产品需求文档-v3.md` + 能力清单 | FR 定义、边界、验收 |
| 设计契约 | `docs/02-架构设计/策略/*` | 权限、执行审批等 |
| **API 契约（三件套）** | 仓库根 `openapi.json` | `contract:export` → 前端 `api-types.gen.ts` → `contract:check` 零漂移 |
| 变更契约 | `CHANGELOG.md` | 版本-模块-证据追溯 |

> ADR-023（2026-12-22）：原「CLI 运行时协议」行（`@ordo/shared/src/runtime/protocol.ts` ↔ server `modules/runtime/`，`check:cli-contract`）已随守护进程退役；「文档契约（演进方向）」指向的文档知识层双向绑定随 document 模块退役，该方向冻结。

## 8. 安全架构

- **认证**：JWT（Bearer）+ PAT（AccessToken）。（原 RuntimeSession（`x-runtime-session-token`）已随 runtime 模块退役，ADR-023）
- **防护**：Helmet（CSP/HSTS/COEP/COOP）、CORS 白名单、Throttler（RateLimitGuard）、CSRF、ValidationPipe（whitelist/transform）。
- **Webhook**：GitHub webhook raw body HMAC 验签。
- **敏感配置**：环境变量强制 + 脱敏；集成凭据 AES-256-GCM 加密（core/crypto）。
- **审计**：统一审计入口（core/audit），按 executionRunId 聚合，不可篡改。

## 9. 质量门禁

**根 `quality:gate` 顺序**：`type-check` → `lint` → `test`（全仓 Vitest）→ `contract:check` → server `test:e2e` → `api:audit --min=95` → `check:boundaries` → `check:ledger` → `check:docs-sync`。

- **CI**：`quality-gate.yml`（七并行 job + pnpm 缓存）、`release.yml`。
- **巡检护栏**：knip（未用依赖/导出）、dependency-cruiser（server 依赖边界）、`check:boundaries`、`check:i18n-sync`、renovate、husky + lint-staged。
- **阻断策略**：文档不同步、能力账本漂移、验收证据缺失、api 覆盖率不达标不得合并。

> ADR-023（2026-12-22）：原 `check:cli-contract` 门禁已随守护进程删除。

## 10. 详细文档路径

| 分类 | 文档 |
|------|------|
| AI 治理入口 | `AGENTS.md`（本仓库跨工具 AI 指令入口）|
| 技术精览 | `docs/02-架构设计/architecture/技术架构总览.md` |
| 后端模块 | `docs/02-架构设计/architecture/backend/modules.md` |
| 前端模块 | `docs/02-架构设计/architecture/frontend/modules.md` |
| 产品架构愿景 | `docs/02-架构设计/architecture/产品架构愿景.md` |
| 控制面/运行时 | `docs/02-架构设计/architecture/控制平面-本地运行时-v1.md` · `本地运行时模块-v1.md` · `本地运行时通信协议-v1.md`（**历史设计存档**：运行时链路已随 ADR-023 退役）|
| CLI/MCP 现状 | `docs/02-架构设计/architecture/CLI-MCP-接入现状.md`（ADR-023 后仅 MCP 单轨，待该文档自行修订）|
| 策略与治理 | `docs/02-架构设计/策略/角色级权限模型-v1.md` · `渐进式信任模型.md` · `执行审批模型-v1.md` · `上下文管理设计.md` · `运行时数据模型-v1.md` · `CLI适配器模型-v1.md` · `外部AI集成协议-v1.md` · `决策日志.md` |
| API/协议真相 | 根 `openapi.json`（MCP 工具面见 `apps/server/src/modules/mcp-server`；原 `@ordo/shared/src/runtime/protocol.ts` 已删除）|
| 交互图表 | `docs/diagrams/`（ordo-system-architecture / module-dependencies / main-workflow / engineering-workflow）|
| 实施路线 | `docs/roadmap/tasks-phase1-3.md` · `docs/roadmap/stabilization-plan.md` |
