---
description: 后端模块结构（V4 + ADR-023）—— 32 个业务模块目录真实工程结构 + app.module 注册顺序 + 域分组 + 共享基础设施
category: architecture
status:
  - active
tags:
  - architecture
  - backend
  - modules
version: 4.5.0
created: 2026-03-14
modified: '2026-12-27'
projects: "[[APM-项目中心]]"
title: 后端模块结构
id: ARCH-BACKEND-MODULES-001
scope: 后端模块架构
ai-session-types: all
ai-priority: high
ai-freshness: realtime
ai-audiences: "session:all"
---

# 后端模块结构

> 本文档描述 NestJS 后端的真实工程结构：目录布局、模块注册顺序、域分组与各模块顶层构成。
> 基于对 `apps/server/src/` 的完整核对。
> 对齐 [[技术架构总览|技术架构总览]]（§4.1 域分组与本文件一致）、[[产品需求文档-v3|PRD V3]]。
>
> **最后核对：2026-12-24（v4.5.0，定位重审修剪后；上一次全量核对 2026-10-27）。** 术语基线：fix/core-model-refactor 分支已将数据模型**物理改名并落地到目录**——Prisma `Task` 族 → `Issue` 族、`ExecutionRun` → `Execution`；模块目录同步改为 `modules/issue`、`modules/issue-type`、`modules/issue-template`（**无 `modules/task`**）。外部 API 面为 `/issues` + `issueId`。下文目录名与数据模型名均为新口径。
>
> **v4.1.0（2026-09-08）**：目录口径 36 → **40**——补录 `profile`（项目档案与考古导入）与 `playbook`（剧本），二者为 AI 同事化 v2 纪要切片于 2026-09-08 落地；同时把 09-07 核对时已存在但漏计的 `contract`/`release` 纳入目录树与注册顺序。
>
> **v4.2.0（2026-09-26）**：目录口径 40 → **41**——新增 `prompt`（提示词治理，CAP-A-24：系统提示词内置资产只读 + 注入开关 + 项目/任务级提示词 + 派发完整 prompt 持久化与干跑预览端点）。
>
> **v4.3.0（2026-10-11）**：工程体检对账（台账 GOV-02）——目录口径 41 → **43**：补录 `environment`（本地基础环境检测）、`search`（全局搜索）、`workflow`（CAP-A-11 执行引擎基座）进目录树、域表与 app.module 注册顺序；删除不存在的 `context` 模块（ContextPack 知识层实际在 `document-context.service`，`ContextPackSnapshot` 为 Prisma 模型、归属模块未逐一核实）；Module 类口径统一为 `modules/` 下 49 个 @Module 声明、app.module 直接挂载 45 个（修正原文 38 / 39 / 43 前后不一致的计数）。
>
> **v4.4.0（2026-10-27）**：目录口径 43 → **44**——新增 `artifact`（产物管理，CAP-A-32：统一产物层 Artifact/ArtifactVersion 双表、受管存储+上传+raw 预览+执行产物登记+文档挂接订阅），进目录树、域表与 app.module 注册顺序；Module 类口径 49 → 50、app.module 直接挂载 45 → 46。
>
> **v4.5.0（2026-12-23，ADR-023「Agent 干活，Ordo 管账」定位重审，裁决 2026-12-22）**：目录口径 44 → **32**、Module 类 50 → **35**、app.module 直接挂载 46 → **31**——退役并删除模块目录：`ai-hub`、`cli-dispatch`、`cli-provider`、`runtime`、`skills`、`prompt`、`document`、`memory`、`office`、`profile`、`playbook`、`plugins`；`workflow` 目录保留但 `WorkflowModule` 已从 app.module 摘除（llm/agent/judge 节点抛「已停用（ADR-023）」）；Linear 集成退役（`integration` 保留 GitHub）；`mcp-server` 成为执行侧唯一接入（8 工具）。**`dashboard` 保留**：它曾随 CAP-C-06 转 gap 一并列入删除范围，执行中发现它是保留页「全局仪表盘」（前端默认钉住标签页 `/app/projects/dashboard`）的唯一供血端点，2026-12-24 恢复——总览七段聚合照旧，档案健康 / 剧本健康两卡只读聚合遗留数据（剧本事件类型常量随 playbook 删除内联到 `dashboard.service.ts`）。本轮不改 Prisma schema，退役模块的数据表列为遗留只读（见 §七）。

## 一、技术栈与启动配置

| 维度 | 技术 / 配置 |
|------|-----------|
| 框架 | NestJS 10（@nestjs/common@10）|
| ORM | Prisma 6（`prisma-client-js`，`PRISMA_CLIENT_ENGINE_TYPE=library`）|
| 数据库 | **SQLite**（`provider = "sqlite"`）+ **工作区多库路由**（见 §五）|
| 全局前缀 | `/_api` |
| API 文档 | Swagger `/_api/docs` + 契约导出 `/_api/openapi.json` |
| 认证方案 | JWT（Bearer）+ PAT（AccessToken）（原 RuntimeSession 已随 runtime 模块退役，ADR-023）|
| 安全 | Helmet（CSP/HSTS/COEP/COOP）、CORS 白名单、Throttler 限流、CSRF、GitHub webhook raw body HMAC |
| 工作区路由 | `x-workspace-id` 头 → `workspaceALS`（AsyncLocalStorage）→ 数据层按工作区选库 |
| 国际化 | nestjs-i18n（`i18n/resources/{en,zh-CN}`）|
| 前端托管 | SPA fallback（`FRONTEND_DIST_DIR` 存在时托管静态文件）|
| Model 数量 | **116 个 Prisma model**（`schema.prisma`，无独立 enum 块——枚举多为 model 内联字符串；其中 40 个为 ADR-023 遗留只读，见 §七）|

## 二、真实目录结构

```
apps/server/src/
├── main.ts                      # 启动入口（_api 前缀、workspaceALS 中间件、ValidationPipe、
│                                #   Helmet/CORS/Swagger/SPA/GitHub webhook raw body）
├── app.module.ts                # 根模块（7 个 core Module + I18n + 31 个业务 Module 类 + throttlerConfig）
├── app.controller.ts / app.service.ts
│
├── core/                        # 框架级基础设施（8 个子目录）
│   ├── audit/                   # 审计（统一审计入口，按 executionRunId 聚合）
│   ├── config/                  # 配置（ConfigModule：env/schema/校验/脱敏）
│   ├── crypto/                  # AES-256-GCM 加密服务（集成凭据加密）
│   ├── database/                # Prisma 连接 + 工作区多库路由（prisma.service/workspace-registry/…）
│   ├── exceptions/              # 全局异常过滤器 + BusinessException
│   ├── logger/                  # 结构化日志（winston）
│   ├── message-bus/             # 领域事件总线（@nestjs/event-emitter 封装）
│   ├── tracing/                 # 请求追踪（traceId 贯穿日志/审计/事件）
│   └── index.ts
│
├── common/                      # NestJS 请求处理通用（9 个子目录）
│   ├── decorators/              # @Public/@Roles/…
│   ├── dto/                     # Swagger 响应 DTO
│   ├── filters/                 # GlobalExceptionFilter
│   ├── guards/                  # JwtAuthGuard / RateLimitGuard / RolesGuard
│   ├── interceptors/            # logging / transform
│   ├── pipes/                   # 校验管道
│   ├── security/                # CSRF 配置 / Origin 校验
│   ├── throttler/               # throttler.config
│   ├── utils/                   # filter-query 等工具
│   └── index.ts
│
├── gateways/                    # WebSocket（socket.io）
│   └── events.gateway.ts
│
├── i18n/                        # 国际化
│   ├── index.ts / module.ts
│   └── resources/{en,zh-CN}/
│
├── generated/                   # 生成代码
│   └── i18n.generated.ts
│
    └── modules/                     # 32 个业务模块目录（modules/ 下 35 个 Module 类，app.module 直接挂载 31 个）
    ├── acceptance/  activity/  admin/  artifact/  auth/
    ├── collaboration/  config/  contract/  dashboard/  decision/
    ├── environment/  execution/  git/  integration/  issue/  issue-type/
    ├── issue-template/  iteration/  mail/  mcp-server/  metadata/
    ├── notification/  project/  release/  role/  search/
    ├── subscription/  team/  trust/  user/  workflow/(未注册，冻结)
    └── workspace/  (详细见 §四)
```

> 目录数 = 32；`modules/` 下 @Module 声明共 35 个，app.module 直接挂载 31 个，其余 4 个不挂根——`modules/auth` 内含 `auth.module.ts` 与 `access-token.module.ts` 两个 Module、`modules/git` 内含 `git.module.ts` 与 `execution-worktree.module.ts`（零依赖游离）、`modules/integration` 内含 `integration.module.ts` 与 `providers/github/github.module.ts`（由 GitModule/IntegrationModule 引入）；`modules/workflow/workflow.module.ts` 未注册（ADR-023 冻结）。ADR-023（2026-12-22）已退役删除的 12 个模块目录（`ai-hub`、`cli-dispatch`、`cli-provider`、`runtime`、`skills`、`prompt`、`document`、`memory`、`office`、`profile`、`playbook`、`plugins`）见 git 历史。

## 三、app.module.ts 模块注册顺序

根模块 imports 顺序如下（**与源码逐项一致**，反映依赖层次）：

```
基础设施层（7 个 core Module + i18n，先于业务）:
  ConfigModule(core/config) → CryptoModule → LoggerModule → TracingModule
  → AuditModule → MessageBusModule → DatabaseModule → I18nConfigModule(i18n/)

业务模块（31 个 Module 类，app.module 直接挂载，按源码 import 顺序）:
  AccessTokenModule(auth) → AuthModule(auth) → ActivityModule
  → MetadataModule → ProjectModule → IssueModule → IssueTypeModule
  → IssueTemplateModule → IterationModule → UserModule → TeamModule
  → MailModule → AdminModule → WorkspaceModule → IntegrationModule
  → NotificationModule → SubscriptionModule → GitModule
  → AppConfigModule(modules/config，源码 `ConfigModule as AppConfigModule` 别名)
  → ExecutionModule → TrustModule → AcceptanceModule
  → ArtifactModule(modules/artifact) → DashboardModule(modules/dashboard)
  → McpServerModule → EnvironmentModule
  → ProjectRoleModule(modules/role) → DecisionModule → SearchModule
  → ContractModule → ReleaseModule → CollaborationModule

附加 import:
  throttlerConfig(common/throttler)

全局 Provider:
  APP_FILTER: GlobalExceptionFilter(common)
  APP_INTERCEPTOR: LoggingInterceptor、TransformInterceptor(common)
  APP_GUARD: JwtAuthGuard、RateLimitGuard(common)
  EventsGateway(gateways)
```

> 原 v4.4.0 注册表中的 `AiHubModule`、`WorkflowModule`、`PluginModule`、`RuntimeModule`、`DocumentEnhanceModule`、`DocumentModule`、`CliDispatchModule`、`CliProviderModule`、`SkillsModule`、`PromptModule`、`OfficeModule`、`MemoryModule`、`ProfileModule`、`PlaybookModule` 已随 ADR-023 摘除（历史注册顺序见 git 历史）。`DashboardModule` 保留（2026-12-24，见文首 v4.5.0 注）。

## 四、32 个业务模块（按域分组）

分组口径与 [[技术架构总览|技术架构总览]] §4.1 一致。下表"顶层构成"为模块目录内的真实子目录/主要文件。

> **注记（2026-12-22，ADR-023）**：原「文档与知识」「AI 执行编排」「协作与记忆」域及其模块（document/ai-hub/runtime/cli-dispatch/cli-provider/skills/prompt/memory/office/profile/playbook/plugins）已退役，本章不再收录，详见 git 历史。`dashboard` 保留为「全局仪表盘」供血端点（2026-12-24，见 4.3）；`workflow` 目录保留但冻结（未注册，llm/agent/judge 节点抛「已停用（ADR-023）」）；`team` 冻结（代码保留、不再发展）。

### 4.1 域分组总表

| 域 | 模块目录（Module 类） | 说明 |
|----|----------------------|------|
| 身份与访问 | `auth`（AuthModule、**AccessTokenModule**）| JWT+OAuth2+PAT（AccessToken 独立 Module）|
| 用户/团队/角色 | `user`、`team`（冻结）、`role`（ProjectRoleModule）| 用户、Member 体系、ProjectRoleDefinition |
| 项目与工作区 | `project`、`workspace`、`metadata`、`config`（AppConfigModule）| 项目 CRUD+里程碑、多库工作区、标签/状态定义、业务配置 |
| 工单域 | `issue`、`issue-type`、`issue-template`、`iteration` | Issue 统一模型、IssueType 适配引擎、模板、迭代 |
| 执行台账 | `execution`、`artifact`（ArtifactModule）| Execution 状态机+审批（ApprovalRequest）、统一产物层（上传/执行产物登记+版本+预览）|
| 治理与验收 | `acceptance`、`trust`、`decision` | 验收契约、信任评分、决策卡（DecisionProposal）|
| 契约知识 | `contract`、`release` | 契约文件绑定域、发版与 CHANGELOG 再生 |
| 证据回流 | `git`（GitModule）、`integration`（IntegrationModule + **GitHubModule**）| 仓库/分支/diff/受控动作 + GitHub Pull Request/Review 证据（Linear 已退役）|
| 接入面 | `mcp-server` | **执行侧唯一接入**：8 个 MCP 工具（ADR-023）|
| 协作与通知 | `collaboration`、`notification`、`mail`、`subscription`、`activity` | 协作卡、通知、MailOutbox、订阅、动态追踪 |
| 总览 | `dashboard` | 全局仪表盘聚合（工作区级七段总览；档案健康 / 剧本健康为遗留数据只读派生）|
| 系统/辅助 | `environment`、`search`、`admin` | 本地环境检测（node/git）、全局搜索、运维 |

> 与 [[技术架构总览|技术架构总览]] §4.1 域表基本一致；能力级归类与供血关系见 `docs/01-需求/能力清单-v1.md`。

### 4.2 复杂 / 核心模块顶层构成

#### `acceptance/` — 验收管理 ★V3/V4 核心

扁平结构（规范样板）：

| 文件 | 职责 |
|------|------|
| `acceptance.module.ts` / `acceptance.controller.ts` | 模块 / 控制器 |
| `acceptance.service.ts` | 验收契约 CRUD + 状态机 |
| `acceptance-criteria.service.ts` | 验收标准分层 CRUD（functional/technical）|
| `completeness-audit.service.ts` | 完整性审计（依赖+工程+三级响应+执行前门）|
| `completeness-checklist.service.ts` | 工程完备性清单（系统/团队/技术栈/应用）|
| `dto/` | 请求/响应 DTO |

> **退役注记（2026-12-22，ADR-023）**：原 4.2 节收录的 `ai-hub/`（AI 编排）、`workflow/`（执行引擎基座）、`document/`（文档管理）、`runtime/`（本地运行时）小节已随模块退役移除，详见 git 历史。

#### `artifact/` — 产物管理（统一产物层，CAP-A-32）

| 文件 | 职责 |
|------|------|
| `artifact.module.ts` + `artifact.controller.ts` | 模块 / 主控制器（列表/详情/版本/raw 预览）|
| `artifact-upload.controller.ts` | multipart 上传（multer，projectId+issueId?+文件 → v1；重传新版本）|
| `artifact.service.ts` | 产物 CRUD + 软删 + 分页筛选（projectId/issueId/kind/executionId/mime/q）|
| `artifact-registry.service.ts` | 三源登记：upload 落版本快照、execution 变更文件 upsert（projectId+logicalPath 合并键幂等）、document.created 事件挂引用行 |
| `artifact-storage.service.ts` | 受管存储（AppConfig `artifact.storage.config`，默认 `~/ordo/artifacts`，`{artifactId}/v{version}/` 布局，sanitize+流式 sha256）|
| `artifact-source.service.ts` | 执行产物源文件读取（worktree→主工作区三级回退+越界防线+text/image 分流+unavailable 诚实降级，批二）|
| `dto/` | 请求/响应 DTO（契约三件套 @ApiOkResponse 全挂）|

> 与 `document` 的关系（历史）：原「文档是产物的一种（kind=document）」链路已随 document 模块退役（ADR-023）；与 `ExecutionArtifact` 旧表的关系：旧表保留为执行域 result 摘要记录，产物登记走本模块新表。

#### `runtime/`（已退役）

> `runtime/`（本地运行时：注册/心跳/派发控制/`/runtime/ws`）已随 ADR-023 删除，此处仅存目。

#### `execution/` — 执行与审批

| 文件 | 职责 |
|------|------|
| `execution.module.ts` / `execution.controller.ts` / `execution.service.ts` | Execution 八态状态机（原 ExecutionRun）|
| `approval.service.ts` | ApprovalRequest 审批 |
| `dto/` | 执行事件 / 审批 DTO |

#### `team/` — 团队与成员（多 service 聚合，**冻结**）

多 controller + 多 service：member / invite / issue-assignee / mention / team（controller+service）、team-stats、member-card、member-search、member-tool-grant、project-membership-sync、issue-assignee 等。ADR-023 起冻结：代码保留、不再发展。

#### `mcp-server/` — MCP 服务（**执行侧唯一接入**，ADR-023）

mcp-server / mcp-servers 双控制器 + 双 service + `mcp-client.registry.ts` + `mcp-config.generator.ts` + `index.ts`。MCP 工具面 8 个：`list_tasks` / `get_task_context` / `claim_task` / `update_task_status` / `submit_task_result` / `request_approval` / `get_context` / `search_entities`。

#### 原 `plugins/` 小节（已退役）

> `plugins/`（插件宿主/沙箱）已随 ADR-023 删除，此处仅存目。

### 4.3 其余模块（一行职责）

> **注记（2026-12-22，ADR-023）**：原表中的 `memory`/`profile`/`playbook`/`office`/`skills`/`cli-provider`/`cli-dispatch` 行已随模块退役移除，详见 git 历史。

| 模块目录 | Module 类 | 职责 / 结构要点 |
|---------|-----------|-----------------|
| `auth` | AuthModule / **AccessTokenModule** | JWT+OAuth2+PAT；含 `strategies/`、`guards/`、`oauth2.controller` |
| `user` | UserModule | 用户 CRUD |
| `role` | ProjectRoleModule | ProjectRoleDefinition（executionRole/promptHint）|
| `project` | ProjectModule | 项目 CRUD+状态机+成员+里程碑；含 `controllers/`、`services/` 子目录 |
| `workspace` | WorkspaceModule | 工作区管理（controller+module，面向 `x-workspace-id` 多库）|
| `contract` | ContractModule | 契约文件绑定域（v2 纪要，2026-09-08 落地）：round-trip 区间引擎/三态绑定（managed/synced/detached）与冲突升级 DecisionProposal(kind=contract_conflict)/种生三件套/工作区根解析（Repository.workspacePath→localPath→ProjectWorkspace.localPath 三级回退）；REST 面 `/projects/:id/contract/*`（bindings 只读/seed 幂等种生 fileTypes 可过滤 + **formatOnly 格式化纳管**：已有文件仅并入 apm_ frontmatter 建 synced 指纹观察绑定、不注入托管区间/check 显式对齐/PATCH 三态）；事件节拍 project.created（种生）+ runtime.execution.result（对齐） |
| `release` | ReleaseModule | 发版与 CHANGELOG 单向导出（v2 纪要 1b）：publishRelease 发 release.created → 订阅器再生 Keep a Changelog 风格 CHANGELOG.md（apm:derived-file 头，派生型绑定） |
| `metadata` | MetadataModule | 标签/状态/字段定义等元数据 |
| `config` | AppConfigModule | 业务 AppConfig（源码 import 时别名 `ConfigModule as AppConfigModule`）|
| `issue` | IssueModule | Issue CRUD+状态机+依赖+评论；含 `services/` 子目录（shortId 等）|
| `issue-type` | IssueTypeModule | IssueType 适配引擎（customFields 动态字段）|
| `issue-template` | IssueTemplateModule | 工单模板 |
| `iteration` | IterationModule | 迭代 |
| `activity` | ActivityModule | 动态追踪 |
| `environment` | EnvironmentModule | 本地基础环境检测（node/git，`/_api/environment`）|
| `search` | SearchModule | 全局搜索（`/_api/search`）|
| `workflow` | WorkflowModule | **冻结（ADR-023）**：目录保留但已从 app.module 摘除、不再注册；llm/agent/judge 节点抛「已停用（ADR-023）」；历史能力（CAP-A-11）见 git 历史 |
| `trust` | TrustModule | 渐进信任评分（**纯 service，无 controller**）|
| `decision` | DecisionModule | DecisionProposal（proposal + decision 双控制器，决策卡裁决台）|
| `dashboard` | DashboardModule | 全局仪表盘聚合：`/_api/dashboard/overview`（团队/成本/交付/健康/风险/趋势，全派生）+ 档案健康 / 剧本健康两卡（遗留数据只读）；前端默认钉住标签页 `/app/projects/dashboard` 的唯一供血端点，ADR-023 执行中保留（2026-12-24）|
| `collaboration` | CollaborationModule | 接口协作卡 + 事件订阅 |
| `subscription` | SubscriptionModule | 订阅 + 事件订阅器 |
| `integration` | IntegrationModule | 外部集成（GitHub；ADR-023 起 Linear 退役移除；含 `providers/github/`）|
| `git` | GitModule | 仓库/分支/diff/受控动作；git-service/command/tool/project-workspace 多 service |
| `mail` | MailModule | MailOutbox 邮件外发 |
| `notification` | NotificationModule | 通知 + 事件订阅器 |
| `admin` | AdminModule | 运维/管理 + register-invite |

## 五、数据层与工作区多库路由

> v4 关键基础设施变化——从"单 SQLite 库"演进为"**工作区多库路由**"。

- 单 `dev.db` 之外的**工作区化存储**由 `core/database` 承载：
  - 工作区 = 用户指定目录（含 `data/apm.db`、`uploads`、`logs`、`workspace.json`）；`workspaces.json` 注册表统一登记；
  - 请求经 `x-workspace-id` 头 → `workspaceALS`（AsyncLocalStorage）→ 数据层按工作区路由到对应 SQLite 库；`default` 工作区即 `DATABASE_URL`；
  - 新工作区以 `prisma/template.db` 为模板复制初始化（`pnpm build:template-db`）。
- 因此 **SQLite 并非"不适合生产待替换"，而是作为每工作区一个库的既定存储形态**；需关注的是并发写与多工作区一致性（见 §六 风险提示）。

## 六、结构一致性与风险提示（当前实况）

| 主题 | 现状 |
|------|------|
| core/common 重叠 | ✅ 已解决（decorators/guards/interceptors 统一到 `common/`，core 保留 8 框架级子目录）|
| ValidationPipe | ✅ 统一由 `main.ts` 原生 ValidationPipe（whitelist/transform）承担 |
| 模块目录命名 | ✅ 已物理改名（`task/`→`issue` 族），无 `modules/task` |
| 术语一致性 | ✅ API/目录/schema 均已新口径 |
| 结构不统一 | ⚠️ 已知：`trust` 纯 service 无 controller；`team`/`project` 多 controller；`workflow` 目录保留但未注册（冻结）|
| 退役模块 | ⚠️ ADR-023（2026-12-22）删除 12 个模块目录（ai-hub/cli-dispatch/cli-provider/runtime/skills/prompt/document/memory/office/profile/playbook/plugins）；`dashboard` 一度随 CAP-C-06 列入删除范围，因其为保留页「全局仪表盘」唯一供血端点于 2026-12-24 恢复；Prisma schema 未动，遗留表只读（见 §七）|
| 生成契约 | openapi `contract:export` → 仓库根 `openapi.json` → `contract:check` 防双端漂移 |
| 生产边界 | ⚠️ SQLite 每工作区一库适合单机/小团队；多用户高并发写、跨工作区聚合需关注（Postgres 迁移仍列演进方向）|

## 七、后端主线对象（数据模型，schema.prisma 116 model）

| 对象 | 所属模块 | 角色 |
|------|---------|------|
| `Issue`（原 Task 族）| issue | 工单统一模型（Task/Bug）|
| `IssueType` / `IssueTemplate` | issue-type / issue-template | 类型适配引擎（customFields）/ 模板 |
| `Acceptance` / `AcceptanceCriteria` / `AcceptanceEvidence` | acceptance | ★ 验收原子单位 |
| `Project` / `Iteration` | project / iteration | 聚合顶层 / 迭代 |
| `Execution`（原 ExecutionRun）/ `ApprovalRequest` | execution | 执行台账 / 审批治理 |
| `Member` / `MemberToolGrant` | team | 统一身份（human/platform_ai_member/external_agent；`team` 冻结）|
| `Repository` / `Commit` / `PullRequest` | git | 代码证据 |
| `DecisionProposal` | decision | 决策卡（裁决台）|
| `ContractFileBinding` | contract | 契约文件绑定（三态）|
| `Release` | release | 发版实体，CHANGELOG 唯一真相（单向再生）|
| `McpServerConfig` | mcp-server | MCP 接入配置 |

**遗留只读模型清单（ADR-023，2026-12-22）**：schema 共 116 个模型，其中 **40 个**为已退役能力的遗留模型。数据处置口径：本轮不改 Prisma schema、不做删表迁移，退役表的约束/索引保留在 schema 里，数据留作只读遗留；导出与删表为后续批次。清单（按退役能力分组）：

- 文档族 12：`Document`、`DocumentTag`、`DocumentAuthor`、`DocumentReviewer`、`DocumentTaskLinkAssignee`、`DocumentDigest`、`DocumentFolder`、`DocumentApproval`、`DocumentSection`、`DocumentTaskLink`、`DocumentVersion`、`DocumentReference`
- 记忆 1：`MemoryAtom`（`dashboard` 档案健康卡只读引用）
- 内置 AI 7：`PromptTemplate`、`AIModelConfig`、`AIProviderConfig`、`AIConversation`、`AIMessage`、`AIUsageLog`、`SkillConfig`（`AIConversation`/`AIUsageLog` 由 `dashboard` 总览只读引用，`SkillConfig` 仍有 team 冻结代码残留引用）
- CLI 服务商与派发会话 4：`CliProviderConfig`、`CliSession`、`CliExecutionBinding`、`ContextPackSnapshot`
- 运行时 3：`Runtime`、`RuntimeSession`、`RuntimeCapabilitySnapshot`
- 工作流引擎（冻结关联）4：`AIWorkflowDefinition`、`AIWorkflowRun`、`WorkflowNodeRun`、`WorkflowEvent`（仅未注册的 workflow 目录引用）
- 插件 2：`Plugin`、`PluginPermission`
- 终端会话 2：`TerminalSession`、`CommandExecution`
- Linear 链接 1：`IssueProviderLink`
- 其它零引用 4：`CommitFile`、`MilestoneTask`、`GlobalSequence`、`IssueTemplateItem`

### 发布执行边界（ADR-025，2026-12-27）

1. 发布审批只把 gated 推进到 approved。决策卡驳回退到 draft。release.approved 仅用作事件通知，不触发 Git、推送或外部 Release。
2. 人工确认后调用 POST /releases/:id/publish。发布服务以 approved 条件抢占，进入 publishing 后记录每个步骤。以 released 或 failed 的回读为准。失败重开需再次走门禁与审批。
3. POST /releases/:id/deploy 仅在 released 时登记部署结果。此动作不执行部署。查询、审批、发布、登记均使用既有接口和权限。客户端确认属于交互保护，服务端约束是状态与权限。

## 八、阅读顺序

1. [[产品架构愿景|架构愿景]]
2. [[技术架构总览|技术架构总览]]（§4.1 域分组 = 本文 §4.1）
3. [[产品需求文档-v3|PRD V3]]
4. `apps/server/src/app.module.ts`（模块注册与依赖顺序真相源）
5. `apps/server/src/main.ts`（启动配置 / workspaceALS）
6. `apps/server/prisma/schema.prisma`（116 个 model 的数据模型真相源）
7. `apps/server/src/modules/mcp-server`（执行侧唯一接入的 MCP 工具面真相源）
