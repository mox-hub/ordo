---
description: 前端模块结构（V4 + ADR-023）—— 28 个业务模块真实工程结构 + shared 共享层 + infrastructure + 组件根 + 路由
category: architecture
status:
  - active
tags:
  - architecture
  - frontend
  - modules
version: 4.4.0
created: "2026-05-29 05:54:09"
modified: '2026-12-27'
projects: "[[APM-项目中心]]"
title: 前端模块结构
id: ARCH-FRONTEND-MODULES-001
scope: 前端模块架构
ai-session-types: all
ai-priority: high
ai-freshness: realtime
ai-audiences: "session:all"
---

# 前端模块结构

> 本文档描述 React 前端的真实工程结构：模块清单与结构模式、shared 共享层、infrastructure、组件根与路由。
> 基于对 `apps/frontend/src/` 的完整核对。
> 对齐 [[技术架构总览|技术架构总览]]（§4.2）、[[产品需求文档-v3|PRD V3]]；页面与路由的对应关系见下文 §3 与 `apps/frontend/src/app/router.tsx`（路由真相源；「系统页面清单」文档尚未建立）。
>
> **最后核对：2026-10-27。** 术语基线：后端数据模型已物理改名并落地目录（`Task` 族 → `Issue` 族、`ExecutionRun` → `Execution`），API 面为 `/issues` + `issueId`；下文「对应后端模块」一律用新口径（`issue`、`issue-type`、`issue-template`、`execution`），**前端不再存在 `task`、`terminal`、`plugins` 模块**。
>
> **v4.2.0（2026-10-11）**：工程体检对账（台账 GOV-02）——模块目录口径 39 → **42**：删除不存在的 `task-template`；补录实测存在的 `ai-surface`、`release`、`tour`、`workflow`；`contract` 由「治理与验收」移入新增的「契约知识」域（与 `release` 同域）；shared 子目录口径 23 → **28**，组件根文件口径 103 → **81**（递归计数）。
>
> **v4.3.0（2026-10-27）**：模块目录口径 42 → **43**——新增 `artifact`（产物管理，CAP-A-32：产物列表/详情页 + 标准组件五件落 shared/components/artifact/ + semantic 件 file-type-icon/artifact-source-badge），进路由树、域表与模块详述。
>
> **v4.3.1（2026-10-28）**：补录 `test-mode`（实机测试模式，CAP-A-31：壳内抓现场建单）——2026-10-25 增量此前只记在 `AGENTS.md`，本模块文档漏记；由 `check:doc-coverage` 的「模块目录 → 架构文档」覆盖检查发现。
>
> **v4.4.0（2026-12-23，ADR-023「Agent 干活，Ordo 管账」定位重审，裁决 2026-12-22）**：模块目录口径 43 → **28**——退役并删除模块目录：`ai-hub`、`assistant`、`ai-surface`、`document`、`linear`、`intake`、`onboarding`、`tour`、`test-mode`、`design-system`、`analytics`、`delivery`、`office`、`prompt`、`skills`、`runtime`；`workflow` 目录保留但路由入口摘除（旧路径重定向项目列表兜底）；`team-member`/`project-role` 冻结。shared 子目录口径 28 → **22**（`ai/`、`ai-providers/`、`ai-slot/`、`mdx/`、`prompt/`、`runtime/` 等已删）；组件根改为 ui/raw/semantic/brand/icons 五目录 + `registry.ts` 组件注册表（画廊随 ADR-023 退役，`COMPONENTS.md` 为人读出口）。

## 一、技术栈

| 类别 | 技术（当前依赖） |
|------|------|
| 框架 | React 19.2 + TypeScript |
| 构建 | Vite 7 + `@tailwindcss/vite`（Tailwind 4）|
| 路由 | react-router-dom 7.13（`createBrowserRouter` + `lazy`）|
| 样式 | Tailwind 4 + shadcn 生成组件 + **`@base-ui/react`**（主线，无 radix）|
| **状态管理** | **Zustand 5.0（唯一全局状态库；无 jotai）** |
| 异步数据 | TanStack Query 5.90 + TanStack Table 8.21 |
| 表单 | React Hook Form 7.65 + Zod 4.1 |
| HTTP | axios 1.13（契约类型 `generated/api-types.gen.ts`）|
| 实时 | socket.io-client 4.8 |
| 编辑器/渲染 | react-markdown + remark/rehype 管线（CodeMirror 6 / MDX 已随 ADR-023 退役，源码零引用）|
| 图表/拖拽/动效 | recharts · @dnd-kit · motion |
| 面板/弹层 | react-resizable-panels · embla-carousel · cmdk · input-otp · react-day-picker |
| 桌面 | Electron 壳桥（`window.__APM_DESKTOP__.invoke`；ADR-014；**桌面壳冻结不再发包，ADR-023**）|
| AI | 无内置 AI（浏览器端 AI SDK 已随 ADR-023 退役；执行侧由外部 agent 经 MCP 接入）|
| 国际化 | i18next 26 + react-i18next 17（zh/en）|
| 主题/字体 | 自研 theme-context（无 next-themes）· `@fontsource-variable` inter/jetbrains-mono/noto-sans-sc · lucide-react · @lobehub/icons |
| 组件根 | components/aui（本地 affectUI Clean）、components/ui（保留件）、shared/layout（整屏框架） |

## 二、真实目录结构

```
apps/frontend/src/
├── main.tsx                      # 入口（React 渲染）
├── App.tsx                       # 桌面端启动逻辑（壳桥感知）
├── index.css / polyfills.ts
│
├── app/                          # 应用壳与路由
│   ├── main.tsx                  # 历史入口（index.html 未引用）
│   ├── router.tsx                # 路由定义（createBrowserRouter + lazy，539 行，真相源）
│   └── router.test.tsx
│
├── modules/                      # 28 个业务模块（Feature-based，详见 §四）
│   └── AGENTS.md                 # 模块开发规范
│
├── shared/                       # 跨模块共享层（22 个子目录，详见 §五）
├── infrastructure/               # 基础设施层（详见 §六）
│   ├── api-client/               # 契约客户端 + generated/api-types.gen.ts
│   ├── event-client/             # socket.io WebSocket 客户端
│   ├── hooks/                    # use-event-subscription
│   └── store/                    # Zustand（app-store.ts + test）
│
├── components/                   # 全局组件根
│   ├── ui/                       # sheet、sortable、chart
│   ├── aui/                      # 本地 affectUI Clean 与登记的适配件
│   ├── registry.ts               # ★ 组件注册表（五态治理账本，ADR-023 起为组件准入对账真相）
│   ├── brand/                    # logo.tsx
│   └── icons/                    # 品牌图标
│
├── hooks/                        # 全局 Hooks
├── i18n/                         # 国际化（config.ts + locales/）
├── lib/                          # 全局工具
├── assets/                       # 静态资源
├── mocks/ + __mocks__/           # mock / 模块级 mock
├── test/ + test-utils/           # 测试配置与工具
└── __fixtures__/                 # 测试夹具（API mock JSON）
```

> 结构变化要点（相对 v3.4）：
> - **无 `components/kibo-ui`**、无根级散落组件——全局组件收敛为 `components/{ui,raw,semantic,brand,icons}` + `registry.ts`；高级视图（kanban/gantt）在 `shared/components/` 下（如 `board-view/`、`gantt-chart.tsx`）。
> - **无 jotai**（Zustand 为唯一全局状态库）；无 next-themes（theme 自研）。
> - 设计来源见 ADR-024 和 ADR-025。
> - `task/`、`terminal/`、`plugins/` 模块均已不存在；ADR-023（2026-12-22）起 `ai-hub`、`assistant`、`ai-surface`、`document`、`linear`、`intake`、`onboarding`、`tour`、`test-mode`、`design-system`、`analytics`、`delivery`、`office`、`prompt`、`skills`、`runtime` 亦已删除（详见 git 历史）。
> - 无 `src/templates/`（2026-08 已删）。

## 三、入口与路由

### 3.1 入口链路

`index.html` → `/src/main.tsx`（**唯一 web 入口**）：

| 职责 | 说明 |
|------|------|
| polyfill | Buffer 先导（gray-matter 依赖裸 Buffer）→ `../polyfills` |
| Provider 栈 | ThemeProvider（shared/theme）→ ConfirmProvider → ToastProvider → LoadingProvider → QueryClientProvider → RouterProvider（`app/router`）|
| i18n | `import './i18n'` 初始化（react-i18next）|
| mock | `isMockModeEnabled()` → MockBadge（mock 模式 UI）|
| `src/App.tsx` | 桌面启动视图组件（Electron「AgentPM Desktop」launcher，独立于 web 入口）|
| `src/app/main.tsx` | 历史入口（index.html 未引用，仅保留）|

### 3.2 路由结构（基于 router.tsx，createBrowserRouter + lazy；ADR-023 后现状）

```
顶层独立路由（无 ShellLayout）:
  /login · /register · /invite/:token
  /boot → 开机引导 · /welcome · /desktop/init → 桌面端初始化（桌面壳冻结，仅保留兼容）
  /app/workspaces/new → 新建工作区（独立全屏）
  `*` → ErrorPage fallback

/app（AuthGuard + ShellLayout，带侧边栏与标签页）
  ├── index                → dashboard
  ├── projects（:projectId 项目首页 · :projectId/board / milestones / team / issues / tasks / settings / roles / init / playbook / profile）
  ├── issues · issues/:issueId · bugs · bugs/:bugId    工单域（issue 统一模型）
  ├── executions                                       执行台账（列表/详情/时间线）
  ├── acceptance · acceptance/:id                      ★ 验收（V3/V4 核心）
  ├── decisions                                        决策收件
  ├── members(:memberId) · teams(:teamId)               组织（冻结）
  ├── artifacts · artifacts/:artifactId                产物管理
  ├── repositories（:repoId · :repoId/settings）        仓库（git）
  ├── notifications（notification → 复数重定向）
  ├── integrations（· /github · /linear/:integrationId）（linear 退役，路由残留待清理）
  ├── releases · releases/:id                          发版
  ├── admin · search · help

/app/settings（独立全屏路由，不嵌入 ShellLayout；分组见 modules/settings/settings-nav.ts，ADR-023 后实测）:
  ├── profile · tokens                                 账户
  ├── appearance · dock · shortcuts                    通用
  ├── labels · statuses · issue-types · checklists · roles · templates · short-id · backups · workspace   工作区元数据治理
  ├── git · mcp                                        工具（★ MCP 接入配置为独立分区——内置 AI 族退役后保留，ADR-023）
  ├── integrations(·/github)                           集成
  └── storage · about                                  系统（含存储分区）

冻结路由：/app/workflows/* → 路由摘除、重定向 /app/projects 兜底（模块目录保留，ADR-023）
```

> 各页面对应关系以 `app/router.tsx` 与本文 §3 路由结构为准。⚠️ router.tsx 中仍保留已退役模块旧路径的**重定向兜底**（`intake`、`documents`、`ai/*`、`analytics`、`office`、`plugins`、`memory`、`prompts`、`workflows/*` 等一律 `Navigate` 到现存页面），只做旧链接收纳，不渲染任何页面组件；原 design-system / tour / test-mode 路由已删。

## 四、28 个业务模块详述

### 4.1 模块清单（按域分组，与后端 §4.1 / 技术总览 §4.2 对齐）

> **注记（2026-12-22，ADR-023）**：原「文档与知识」「AI 执行编排」「协作与办公」域中的已退役模块（document/ai-hub/assistant/ai-surface/runtime/skills/prompt/office/delivery）及 intake/onboarding/tour/test-mode/design-system/analytics/linear 已删除，本章不再收录，详见 git 历史。`workflow` 冻结（目录保留、路由入口摘除）；`team-member`/`project-role` 冻结。

| 域 | 前端模块 |
|----|---------|
| 身份与访问 | `auth` |
| 用户/团队/角色 | `team-member`、`project-role`（**冻结**）|
| 项目与工作区 | `project`、`workspace`、`config`、`core-config` |
| 工单域 | `issue` |
| 执行台账 | `execution`、`executions`、`artifact`（产物管理，CAP-A-32）|
| 治理与验收 | `acceptance`、`decision` |
| 契约知识 | `contract`（契约绑定面板 ContractBindingsPanel，消费 /projects/:id/contract/*）、`release`（发版列表/详情，含 CAP-A-29 表格视图）|
| 证据回流 | `git`、`github`、`integration` |
| 接入面 | `mcp-server`（api/hooks 纯数据层）；`settings` 的 MCP 分区为接入配置 UI |
| 协作与通知 | `notification`、`activity`（动态追踪，原属「文档与知识」域，文档模块退役后归入本域）、`desktop`（壳桥组件/hooks/pages）|
| 系统/辅助 | `boot`、`search`、`settings`、`help`、`admin` |
| 冻结 | `workflow`（目录保留，路由入口摘除，旧路径重定向项目列表兜底）|

> 域分组口径与后端 §4.1 对齐（`git` = 仓库能力归「证据回流」）。

### 4.2 模块内部结构差异（当前实况，2026-12-23 实测）

| 结构模式 | 模块 |
|---------|------|
| api/components/hooks/pages（标准）| acceptance（+lib）、admin、auth、boot（+lib/types）、git（+AGENTS.md）、issue（+constants/lib）、notification（+types）、project、release（+release-status-meta.ts）、settings（+settings-nav.ts）、team-member（+types）、workspace、workflow（冻结）|
| api/hooks/pages | artifact |
| components/hooks/pages（无 api）| desktop（壳桥）|
| api/components/pages（无 hooks）| executions |
| api/components/hooks | activity、contract（+__tests__）、decision、github、project-role |
| api/hooks（纯数据层）| config、execution、integration、mcp-server |
| components/hooks（纯 UI 层）| core-config |
| 仅 api | search |
| 仅 pages | help |

### 4.3 核心模块职责

#### `issue/` — 工单统一模型（Task/Bug）★

api（issue-api、issue-type-api）+ components + hooks + pages（+constants/lib）。页面：看板/列表/详情。

#### `acceptance/` — 验收管理 ★V4 核心

api/components/hooks/lib/pages。完整性审计报告、标准分层、证据。

#### `execution/` 与 `executions/`

- `execution/`：api/hooks（单次执行语义数据层）。
- `executions/`：api/components/pages（执行台账——列表/详情/时间线）。

#### `artifact/` — 产物管理（CAP-A-32）

api/hooks/pages。产物列表页 `/app/artifacts` 与详情页（预览器+版本账+溯源 aside）。可复用面落 `shared/components/artifact/`（file-previewer/artifact-preview-dialog/artifact-upload-dialog/artifact-section/artifact-version-list）与 semantic 件 `file-type-icon`/`artifact-source-badge`。

#### `decision/` — 决策收件箱

api/components/hooks——DecisionProposal 人工裁决入口（裁决台）。

#### `settings/` — 设置（ADR-023 后分区实测）

api/components/hooks/pages + `settings-nav.ts`（分组导航真相源）。分组：账户（profile/tokens）、通用（appearance/dock/shortcuts）、工作区（labels/statuses/issue-types/checklists/roles/templates/short-id/backups/workspace 可见性）、工具（git/**mcp**——内置 AI 族退役后 MCP 接入配置保留为独立分区）、集成（integrations/github）、系统（storage/**about**）。原 terminal/memory/runtime/ai 管理/办公分区已随 ADR-023 退役。

#### `mcp-server/` — MCP 接入数据层

api/hooks 纯数据层（服务端 `mcp-server` 模块 8 工具的前端镜像消费）。

## 五、shared 共享层（22 个子目录，2026-12-23 实测；ADR-023 起 `ai/`、`ai-providers/`、`ai-slot/`、`mdx/`、`prompt/`、`runtime/` 已删）

| 子目录 | 职责 |
|--------|------|
| `components/` | 跨模块业务组件：board-view/、emoji-picker/、error-boundary、expandable-search、floating-actions、favorite-toggle、gantt-chart、issue-type-icon、language-switcher、markdown-editor/view、page-error-fallback、view-switcher… |
| `ordo-ref/` | Ordo 实体引用芯片（ordo-ref-chip；原 `apm-ref/` 改名）|
| `entity-icons/` | 实体图标 |
| `entity-ref/` | 实体引用建议 + 斜杠引用输入框（slash-ref-textarea）|
| `hotkeys/` | 快捷键定义、存储与全局 Hook（hotkey-store / use-global-hotkey）|
| `hooks/` | 通用 Hook（use-action-with-toast、use-debounced-callback、use-route-context…）|
| `layout/` | 主壳布局（shell-layout/sidebar-adapter）|
| `theme/` | 主题系统（theme-context + presets）|
| `subscription/` | 订阅 UI/API（subscribe-button、use-subscription）|
| `route-preview/` | 路由预览卡（preview registry/trigger）|
| `decision-card/` | 决策卡（decision-card/shell/types）|
| `status/` | 状态视觉（status-icon-frame、status-visuals）|
| `viewing-context/` | 浏览上下文 |
| `context-menu/` | 行上下文菜单 |
| `command-palette/` | 命令面板（provider/hook/commands 注册表；UI 基元=ui/command，base-ui autocomplete 引擎）|
| `confirm/` | 全局确认对话框 |
| `filters/` | 筛选类型与序列化适配器 |
| `member/` | 成员类型 |
| `tabs/` | Tab 上下文 |
| `pages/` | 通用页（error-page）|
| `lib/` | date-format、logger |
| `types/` | 全局类型 |

## 六、infrastructure 基础设施层

| 文件/目录 | 职责 |
|-----------|------|
| `api-client/contract.ts` + `index.ts` | axios HTTP 客户端（ApiResponse 封装、filter 序列化）|
| `api-client/generated/api-types.gen.ts` | **契约生成类型**（openapi → 前端 gen，`contract:check` 防漂移）|
| `event-client/index.ts` | socket.io 单例客户端（自动重连、事件监听管理）|
| `hooks/use-event-subscription.ts` | `useEventSubscription<T>`（订阅后端事件）|
| `store/app-store.ts` | Zustand（唯一全局状态库）persist store（currentUser/AppState）|

## 七、组件放置规范（当前实况）

### 表格与字段推广（F102 第 3–5 批）

- 本地 32459ff 的 accounts-database 由同步脚本提取到 shared/layout/affectui/database.tsx 与 database.css。共用表头、方向键与行滚动边距。原有 agent-tasks、kanban、agent-executions、agent-releases、inbox 和 files 屏幕仍由宿主提供路由与数据。
- TaskTableView 为缺陷增加独立严重度列，为项目工单接入 MilestoneCell。项目清单页在查询层持有成员和状态配置，ProjectTableView 的单元格引用稳定，异步数据返回时菜单不卸载。项目与验收用 usePagedTable 持有跨页勾选，查询范围不包含页码。项目归档前复查页外快照，验收跨页删除前复查所有选择。产物的页码、搜索和来源保存在 URL。
- InlineNameCell 只管理名称草稿、提交锁、错误与焦点。发布草案通过 releaseApi.update 写 name，验收草稿通过 useUpdateAcceptance 写 title，上传产物通过 useUpdateArtifact 写 name。执行表复用 rowMenuItems，按毫秒数排序时长。未新增 API 或跨域状态。
- DayField、TagField、NumberInput、ColorPicker 对接 React Hook Form 和各模块受控状态。日历日不从 UTC 字符串反推，发版计划时间仍提交 ISO 时间点。切换发布项目清除里程碑、计划日期与热修基线。成员标签提交数组，日费率展示元并提交整数分。仓库路径保留验证和目录动作，已绑定设置不开放写入。

### 表格和工单表单（F102 前两批试点）

- 共享表格 `components/aui/o-data-table.tsx` 保留 TanStack Table 和业务行 ID，复用本地 accounts-database 的表头及行导航模式。Checkbox 只切换当前页，Pagination 与 TanStack 之间转换页码。表格按选中 ID 去重，从分页前的记录或宿主快照解析操作对象，缺失记录阻止提交。验收表格保留跨页选择快照，跨页删除前通过 findOne 复核版本和状态。
- 工单 `TaskTableView` 负责列、层级和选中范围。排序以顶层工单为基准，返回列表按行 ID 定位。批量修改用 Select 和单选 Combobox。状态、优先级走工单更新接口，负责人沿用 issue-assignees 关系接口，不能把成员 ID 写到用户外键。每批并发最多 5 条，部分失败保留待处理列表及已完成步骤。
- 快捷创建用 Checkbox、TextField、IconButton 编辑验收要点，TagInput 受控写入既有标签字段。沿用四类表单、草稿确认和业务校验。新建成员两处 Select 通过 React Hook Form 绑定，未开放冻结功能或变更角色权限。组件同步注意事项见 `components/aui/README.md`。

### 发布、设置和共享操作（ADR-025 第四至六批）

- release 对接 agent-releases，清单基于版本状态、目标日期与项目过滤。详情共享版本范围、门禁、审批、执行日志和部署记录。决策卡只更新审批，版本页需再确认发布，失败允许重开，发布成功后才能登记部署。
- settings 对接 settings-general、settings-profile、integrations 与受控区块。共享目录承载 21 个有效路径模式（含类型详情和 GitHub），窄屏使用弹窗。team-member 和 admin 复用 settings-members、列表与表单。普通账户不显示管理操作，管理页保留 AdminGuard。
- auth、boot、workspace 使用 onboarding-website 和 onboarding-ready 的表单、身份与进度布局。登录前工作区、校验、邀请回跳和启动检查沿用现有服务。桌面原生初始化及冻结的 workflow 源码保留。旧文档及工作流书签回项目清单。
- ShellLayout 和 SettingsPage 各在自己的路由树挂载一个 CommandPaletteProvider 与 GlobalCreateDialog。useAppCommands 统一权限、图标和可改键命令。Dock 的显隐与排列仍由 app-store 持久化。通知入口使用既有未读查询。快捷创建按实体类型隔离字段，保留草稿和关闭确认。
- 本地快照 32459ff 的 16 个 screen、2 个组件通过 scripts/sync-affectui-screens.mjs 提取受控结构与样式。页面差异和回退范围见 docs/roadmap/affectui-平铺重构-交付核对-2026-12-27.md。

### 项目与交付视图（ADR-025 第四批）

- /app/projects、/app/projects/dashboard 与 /app/projects/:projectId 的概览、里程碑、团队、初始化和设置共享平铺壳。清单保留 DataList 的键盘、多选、右键菜单和视图快照。概览用项目汇总生成工单分布与待推进队列，里程碑和迭代按实际日期合并排列。未排期节点独立展示。
- /app/artifacts 的来源、项目、搜索、展示模式与页号保存在 URL。文件详情的 version 参数选择历史版本，预览和下载用同一版本号。执行产物按版本追溯 executionId，读取现场仍由原服务端负责，保留现场不存在的提示。中文上传名在 multipart 边界还原，原始下载以 ASCII 备用名和 UTF-8 文件名传输。
- /app/repositories 复用 files 文件夹和项目清单结构。详情以 CommitTrail 展示最近提交，按所选提交联动 TreeView。工作区统计以 HEAD 为基准，包含已暂存变更，文件数按路径去重。分支操作成功后刷新提交、状态与两类差异。仓库绑定的修改与解除不在当前服务契约内，设置只读，见 ORD-140。
- 复用 analytics、files、folder、settings-general、settings-members、project-card-clean 和 dropzone-clean 中的受控区域。生成物位于 shared/layout/affectui，数据由应用 hooks 提供，未引入示例文件、模拟上传、假燃尽图或自动发布。

### 收件箱、执行与验收（ADR-025 第三批）

- `/app/notifications` 与旧入口 `/app/decisions` 共用收件箱。InboxRow / Options / Facts 来自本地 inbox。DecisionReader 组装十二类领域内容，普通审阅和快速审阅都通过 useDecisionActions 交给 useResolveDecision。提案回传所见指纹。409 后须重新核对。执行审批详情经 `?decision=approval:<id>` 进入同一入口。
- `/app/executions` 由 agent-executions 的 ExecutionRow 显示台账。保留表格、保存视图、筛选和右键菜单。`?run=<id>` 使用 RunTrace 加载真实步骤，复用 agent-run-detail 的 RunStats 和 RunStep，按需进入日志、事件、Prompt 与产物。重试引用原执行，未上报费用不累加为零。
- `/app/acceptance` 在桌面以 InboxRow 与 AcceptanceReader 双栏阅读，窄屏进入 `/app/acceptance/:id`。列表和独立详情共享标准、证据、审计和执行联动。只有 in_review 显示接收。逐条保留服务端失败清单。豁免、驳回、审计与标准变更使相关缓存失效。
- 本批复用本地快照 32459ff。生成物只放在 shared/layout/affectui，受控属性、样式命名隔离与来源校验集中在 scripts/sync-affectui-screens.mjs。保留单个应用壳，由业务层提供路由、权限、时间和数据。

### 工单平铺视图（ADR-025）

- `/app/issues?view=board`、`/app/bugs?view=board` 与项目工单复用 IssueBoard。缺陷默认为按严重度分组的清单。状态与严重度跨列由服务端确认，拒绝不改列，列内手动排序仅在当前看板生效。项目分组不做跨项目写入。
- 详情由 IssueDetailScreen 组装 KanbanIssue、KanbanProperties 和现有业务组件。窄屏默认收起属性，点击页头开关可展开。按路由 ID 隔离标题、描述的未到期编辑，离开时提交。
- `apps/frontend/scripts/sync-affectui-screens.mjs` 从本机 32459ff 提取受控片段。脚本末尾传 `D:/workspace/affectui --check` 校验源码与生成物，前端运行不依赖本机源码路径。未复用上游的演示菜单、假数据、前端独立创建与评论状态。


```
组件类型                 → 放置位置
──────────────────────────────────
UI 原子组件 → components/aui（本地 affectUI 快照）
整屏组件 → shared/layout 与模块 components，原版 AppShell 与 agent-tasks 结构分别接入路由和工单数据。
品牌/图标                → components/brand/ · components/icons/
跨模块业务组件 / 复杂视图  → shared/components/（board-view、gantt-chart、emoji-picker…）
模块专用组件             → modules/{module}/components/
共享 UI 面板             → shared/ui/
```

> **组件治理（ADR-023 后）**：设计系统画廊页（原 `modules/design-system`）已退役；组件注册表（五态治理账本）迁移至 `src/components/registry.ts` 保留，`COMPONENTS.md` 是它的人读出口；新组件不再要求画廊收录，registry 与 COMPONENTS.md 对账继续有效。原画廊覆盖率门禁已退役。

> v3.4 提出的「三层放置混乱」（components/ 根级散落 + kibo-ui + shared 重叠）**已解决**：无根级散落、无 kibo-ui，统一落在 components/{ui,raw,semantic,brand,icons} 与 shared/components。

## 八、已知问题与不一致点（当前实况）

| 主题 | 现状 |
|------|------|
| task/terminal/plugins 模块 | ✅ 已不存在（`issue` 统一）|
| ADR-023 退役模块 | ⚠️ 模块目录已删；router.tsx 中仍残留部分退役路由定义（intake/documents/ai/analytics/office/plugins/memory/prompts 等），代码侧并行清理中 |
| 状态管理双库（zustand+jotai）| ✅ 已解决（无 jotai，仅 Zustand 5）|
| 组件三层混乱 | ✅ 已收敛为 §七 规范 |
| notification 单复数 | ⚠️ 目录 `notification`（单数），路由 `/app/notifications`（复数，含单→复重定向）|
| settings 无 hooks/ | 结构偏平（api/components/pages）——允许但留意 |
| 结构特例 | `boot`（多 lib/）、`integration`（多 constants/）（见 §4.2）|
| `shared/components` 与 `modules/*/components` 边界 | ⚠️ 需按「跨模块业务」vs「模块专用」判定放置；AGENTS.md 有约束 |
| 路由与模块命名 | github 是独立模块但共享 integration 的 provider 语义；集成功能以 `integration` 为收口页（linear 已退役）|

## 九、数据流

```
React Components
  → hooks（模块专用 + shared/hooks + infrastructure）
  → api-client（axios REST + generated 类型）/ event-client（socket.io WS）
  → NestJS 控制面 /_api / WebSocket Gateway
```

| 数据类型 | 管理方式 |
|---------|---------|
| 异步查询数据 | TanStack Query（缓存/失效/乐观更新）|
| 全局 UI 状态 | Zustand（app-store.ts）|
| 实时事件 | event-client → useEventSubscription |
| 表单状态 | React Hook Form + Zod |
| 表格状态 | TanStack Table |

## 十、阅读顺序

1. [[产品架构愿景|架构愿景]]
2. [[技术架构总览|技术架构总览]]（§4.2）
3. [[产品需求文档-v3|PRD V3]]
4. `apps/frontend/src/app/router.tsx`（路由真相源，完整页面与路由）
5. `apps/frontend/src/modules/AGENTS.md`（模块开发规范）
6. `apps/frontend/src/infrastructure/api-client/generated/api-types.gen.ts`（契约类型真相源）
