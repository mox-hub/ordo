# COMPONENTS.md — 前端组件清单（agent 与人的共用索引）

> **⚠️ 本文件由 `src/components/registry.ts` 再生，请勿手工编辑。**
> 再生命令：`node scripts/gen-components-md.mjs`（在 `apps/frontend/` 下执行）。
> 要增删改组件条目 → 改 `registry.ts` → 重跑上面这条命令；`lint:registry` 会校验双向对账。

> **用途**：开发页面前的第一入口。任何页面开发/改造前先查此表，优先复用；**新增 `components/ui/` 组件必须先登记**（登记表 = registry.ts）。
> **设计宪法**：样式规则最高依据是 `docs/design/PRINCIPLES.md`——分区策略、语义字阶、间距 4px 网格、语义色、阴影档、lucide 唯一 UI 图标、动效白名单、三态 token。本表管「有哪些组件」，宪法管「怎么用」。
> **导入方式**：按文件路径直接导入（如 `@/components/ui/button`），不使用 barrel。
> **展示预览**：设计系统画廊页已随 ADR-023 退役（2026-12-22）；注册表 `src/components/registry.ts` 作为治理账本保留， COMPONENTS.md 是它唯一的人读出口。
> **消费方列**：本表不写推测值——`consumers` 由 `lint:registry` 扫描真实引用后回填 registry，再经本脚本再生。空 `—` = 待回填。

## 治理计数（registry 派生）

| 状态 | 数量 | 计入 LU 分母 | 是否需消费方 |
|---|---|---|---|
| ✅ canonical | 160 | ✅ 计入 | ✅ 必须 ≥1 |
| 📦 standby | 2 | ❌ 不计 | ❌ 不要求 |
| **合计** | **162** | | |

> **展示豁免（H 类，2026-09-29 裁决；画廊已于 2026-12-22 随 ADR-023 退役）**：条目可登记 `galleryExempt`（一句话理由）豁免展示 demo。展示页退役后该槽位无门禁效力，仅作历史裁决痕迹保留在说明列；**展示豁免 ≠ 清退豁免**，五态裁决面不受影响。

> 当前 0 条的状态：`internal` / `deprecated`。注：`ui/menu-surface.ts` 实测有模块层消费方（document 模块页面直接 import 其中的常量），故按实测登记为 `canonical` 而非方案 §三 E6 建议的 `internal`（差异见批 1 报告）。

分区分布（组件类型 11 组分区口径，2026-09-29 重组；modules / shared 组件不在该分区体系、保留 'App Components'）：

| 分区 | 数量 |
|---|---|
| Controls | 1 |
| Data Display | 3 |
| Navigation | 1 |
| Overlays | 1 |
| App Components | 156 |

## 待裁决清单

共 **0** 项：`status: review`（0）或 `status: standby` 但带 review 数据（0）。按方案 §七 D 项裁决：**先标记、不删除**，人工审阅后由后续批次执行清退（决策写入 `component-review-decisions.json`）。

| 组件 | 路径 | 状态 | 建议 | 理由 | 裁决期限 |
|---|---|---|---|---|---|

## 完整清单

### Controls（1）

#### UI 原子层 `src/components/ui/`（1）

| 组件 | 路径 | 状态 | 消费方 | 治理说明 |
|---|---|---|---|---|
| sortable | `src/components/ui/sortable.tsx` | ✅ canonical | — | —（**原画廊豁免**：dnd 内核组合需拖拽容器 demo 语境，单件 demo 无法呈现） |

### Data Display（3）

#### UI 原子层 `src/components/ui/`（1）

| 组件 | 路径 | 状态 | 消费方 | 治理说明 |
|---|---|---|---|---|
| chart | `src/components/ui/chart.tsx` | ✅ canonical | — | — |

#### 跨模块业务组件 `src/shared/components/`（2）

| 组件 | 路径 | 状态 | 消费方 | 治理说明 |
|---|---|---|---|---|
| mock-badge | `src/shared/components/mock-badge.tsx` | ✅ canonical | — | —（**原画廊豁免**：运行时挂载件（入口/错误边界挂载），非画廊可 demo 形态） |
| artifact-source-badge | `src/shared/components/artifact-source-badge.tsx` | ✅ canonical | — | — |

### Navigation（1）

#### 跨模块业务组件 `src/shared/components/`（1）

| 组件 | 路径 | 状态 | 消费方 | 治理说明 |
|---|---|---|---|---|
| tab-bar | `src/shared/components/tab-bar.tsx` | ✅ canonical | — | — |

### Overlays（1）

#### UI 原子层 `src/components/ui/`（1）

| 组件 | 路径 | 状态 | 消费方 | 治理说明 |
|---|---|---|---|---|
| sheet | `src/components/ui/sheet.tsx` | ✅ canonical | — | — |

### App Components（156）

#### 跨模块业务组件 `src/shared/components/`（35）

| 组件 | 路径 | 状态 | 消费方 | 治理说明 |
|---|---|---|---|---|
| data-list | `src/shared/components/data-list.tsx` | ✅ canonical | — | — |
| inline-name-cell | `src/shared/components/inline-name-cell.tsx` | ✅ canonical | — | — |
| day-field | `src/shared/components/day-field.tsx` | ✅ canonical | — | — |
| tag-field | `src/shared/components/tag-field.tsx` | ✅ canonical | — | — |
| property-panel | `src/shared/components/property-panel.tsx` | ✅ canonical | — | — |
| status-definition-list | `src/shared/components/status-definition-list.tsx` | ✅ canonical | — | — |
| status-definition-dialog | `src/shared/components/status-definition-dialog.tsx` | ✅ canonical | — | —（**原画廊豁免**：受控表单弹窗（候选/回调由消费方注入），画廊以 status-definition-list demo 间接覆盖） |
| artifact-preview-dialog | `src/shared/components/artifact/artifact-preview-dialog.tsx` | ✅ canonical | — | — |
| artifact-section | `src/shared/components/artifact/artifact-section.tsx` | ✅ canonical | — | — |
| artifact-upload-dialog | `src/shared/components/artifact/artifact-upload-dialog.tsx` | ✅ canonical | — | — |
| artifact-version-list | `src/shared/components/artifact/artifact-version-list.tsx` | ✅ canonical | — | — |
| file-previewer | `src/shared/components/artifact/file-previewer.tsx` | ✅ canonical | — | — |
| board-view | `src/shared/components/board-view/board-view.tsx` | ✅ canonical | — | — |
| bottom-dock | `src/shared/components/bottom-dock/bottom-dock.tsx` | ✅ canonical | — | — |
| dock-user-popover | `src/shared/components/bottom-dock/dock-user-popover.tsx` | ✅ canonical | — | — |
| cell-select | `src/shared/components/cell-select.tsx` | ✅ canonical | — | — |
| connection-banner | `src/shared/components/connection-banner.tsx` | ✅ canonical | — | — |
| acceptance-criteria-field | `src/shared/components/create-dialog/acceptance-criteria-field.tsx` | ✅ canonical | — | — |
| create-dialog/index | `src/shared/components/create-dialog/index.tsx` | ✅ canonical | — | — |
| property-pills-bar | `src/shared/components/create-dialog/property-pills-bar.tsx` | ✅ canonical | — | — |
| unified-create-dialog | `src/shared/components/create-dialog/unified-create-dialog.tsx` | ✅ canonical | — | — |
| emoji-picker | `src/shared/components/emoji-picker/emoji-picker.tsx` | ✅ canonical | — | — |
| favorite-toggle | `src/shared/components/favorite-toggle.tsx` | ✅ canonical | — | — |
| gantt-chart | `src/shared/components/gantt-chart.tsx` | ✅ canonical | — | — |
| global-create-dialog | `src/shared/components/global-create-dialog.tsx` | ✅ canonical | — | — |
| issue-type-icon | `src/shared/components/issue-type-icon.tsx` | ✅ canonical | — | — |
| issue-type-pill | `src/shared/components/issue-type-pill.tsx` | ✅ canonical | — | — |
| language-switcher | `src/shared/components/language-switcher.tsx` | ✅ canonical | — | — |
| markdown-editor | `src/shared/components/markdown-editor.tsx` | ✅ canonical | — | — |
| markdown-live-editor | `src/shared/components/markdown-live-editor.tsx` | ✅ canonical | — | — |
| markdown-view | `src/shared/components/markdown-view.tsx` | ✅ canonical | — | — |
| prompt-editor | `src/shared/components/prompt-editor.tsx` | ✅ canonical | — | — |
| decision-reader | `src/shared/decision-card/decision-reader.tsx` | ✅ canonical | — | — |
| decision-review-modal | `src/shared/decision-card/decision-review-modal.tsx` | ✅ canonical | — | — |
| app-shell | `src/shared/layout/app-shell.tsx` | ✅ canonical | — | — |

#### 模块专用组件 `src/modules/*/components/`（121）

| 组件 | 路径 | 状态 | 消费方 | 治理说明 |
|---|---|---|---|---|
| acceptance-form-dialog | `src/modules/acceptance/components/acceptance-form-dialog.tsx` | ✅ canonical | — | — |
| audit-report-panel | `src/modules/acceptance/components/audit-report-panel.tsx` | ✅ canonical | — | — |
| activity-comment | `src/modules/activity/components/activity-comment.tsx` | ✅ canonical | — | — |
| activity-feed | `src/modules/activity/components/activity-feed.tsx` | ✅ canonical | — | — |
| comment-input | `src/modules/activity/components/comment-input.tsx` | ✅ canonical | — | — |
| reaction-bar | `src/modules/activity/components/reaction-bar.tsx` | ✅ canonical | — | — |
| generated-password-dialog | `src/modules/admin/components/generated-password-dialog.tsx` | ✅ canonical | — | — |
| invite-create-dialog | `src/modules/admin/components/invite-create-dialog.tsx` | ✅ canonical | — | — |
| invites-section | `src/modules/admin/components/invites-section.tsx` | ✅ canonical | — | — |
| members-section | `src/modules/admin/components/members-section.tsx` | ✅ canonical | — | — |
| user-accounts-section | `src/modules/admin/components/user-accounts-section.tsx` | ✅ canonical | — | — |
| user-create-dialog | `src/modules/admin/components/user-create-dialog.tsx` | ✅ canonical | — | — |
| user-edit-dialog | `src/modules/admin/components/user-edit-dialog.tsx` | ✅ canonical | — | — |
| admin-guard | `src/modules/auth/components/admin-guard.tsx` | ✅ canonical | — | — |
| auth-guard | `src/modules/auth/components/auth-guard.tsx` | ✅ canonical | — | — |
| auth-shell | `src/modules/auth/components/auth-shell.tsx` | ✅ canonical | — | — |
| auth-visual-card | `src/modules/auth/components/auth-visual-card.tsx` | ✅ canonical | — | — |
| member-card | `src/modules/auth/components/member-card.tsx` | ✅ canonical | — | — |
| server-config-dialog | `src/modules/auth/components/server-config-dialog.tsx` | ✅ canonical | — | — |
| boot-checklist | `src/modules/boot/components/boot-checklist.tsx` | ✅ canonical | — | — |
| boot-error-drawer | `src/modules/boot/components/boot-error-drawer.tsx` | ✅ canonical | — | — |
| boot-progress-bar | `src/modules/boot/components/boot-progress-bar.tsx` | ✅ canonical | — | — |
| boot-toggle | `src/modules/boot/components/boot-toggle.tsx` | ✅ canonical | — | — |
| contract-bindings-panel | `src/modules/contract/components/contract-bindings-panel.tsx` | ✅ canonical | — | — |
| role-manager | `src/modules/core-config/components/role-manager.tsx` | ✅ canonical | — | — |
| status-manager | `src/modules/core-config/components/status-manager.tsx` | ✅ canonical | — | — |
| tag-manager | `src/modules/core-config/components/tag-manager.tsx` | ✅ canonical | — | — |
| template-manager | `src/modules/core-config/components/template-manager.tsx` | ✅ canonical | — | — |
| BackendStatusBadge | `src/modules/desktop/components/BackendStatusBadge.tsx` | ✅ canonical | — | — |
| desktop-gate | `src/modules/desktop/components/desktop-gate.tsx` | ✅ canonical | — | — |
| desktop-log-card | `src/modules/desktop/components/desktop-log-card.tsx` | ✅ canonical | — | — |
| desktop-preferences-card | `src/modules/desktop/components/desktop-preferences-card.tsx` | ✅ canonical | — | — |
| process-monitor-card | `src/modules/desktop/components/process-monitor-card.tsx` | ✅ canonical | — | — |
| run-details-dialog | `src/modules/executions/components/run-details-dialog.tsx` | ✅ canonical | — | — |
| run-event-list | `src/modules/executions/components/run-event-list.tsx` | ✅ canonical | — | — |
| run-info-panel | `src/modules/executions/components/run-info-panel.tsx` | ✅ canonical | — | — |
| run-overview-card | `src/modules/executions/components/run-overview-card.tsx` | ✅ canonical | — | — |
| run-status | `src/modules/executions/components/run-status.tsx` | ✅ canonical | — | — |
| run-trace | `src/modules/executions/components/run-trace.tsx` | ✅ canonical | — | — |
| run-timeline | `src/modules/executions/components/run-timeline.tsx` | ✅ canonical | — | — |
| step-detail-panel | `src/modules/executions/components/step-detail-panel.tsx` | ✅ canonical | — | — |
| bind-repository-dialog | `src/modules/git/components/bind-repository-dialog.tsx` | ✅ canonical | — | — |
| branch-list | `src/modules/git/components/branch-list.tsx` | ✅ canonical | — | — |
| commit-list | `src/modules/git/components/commit-list.tsx` | ✅ canonical | — | — |
| diff-viewer | `src/modules/git/components/diff-viewer.tsx` | ✅ canonical | — | — |
| git-command-panel | `src/modules/git/components/git-command-panel.tsx` | ✅ canonical | — | — |
| git-tool-status | `src/modules/git/components/git-tool-status.tsx` | ✅ canonical | — | — |
| pull-request-card | `src/modules/git/components/pull-request-card.tsx` | ✅ canonical | — | — |
| pull-request-list | `src/modules/git/components/pull-request-list.tsx` | ✅ canonical | — | — |
| repository-list | `src/modules/git/components/repository-list.tsx` | ✅ canonical | — | — |
| workspace-config | `src/modules/git/components/workspace-config.tsx` | ✅ canonical | — | — |
| github-config-form | `src/modules/github/components/github-config-form.tsx` | ✅ canonical | — | — |
| github-panel | `src/modules/github/components/github-panel.tsx` | ✅ canonical | — | — |
| github-setup-card | `src/modules/github/components/github-setup-card.tsx` | ✅ canonical | — | — |
| acceptance-criteria-preview | `src/modules/issue/components/acceptance-criteria-preview.tsx` | ✅ canonical | — | — |
| batch-update-issues-dialog | `src/modules/issue/components/batch-update-issues-dialog.tsx` | ✅ canonical | — | — |
| board-presets | `src/modules/issue/components/board-presets.tsx` | ✅ canonical | — | — |
| bug-simple-list | `src/modules/issue/components/bug-simple-list.tsx` | ✅ canonical | — | — |
| cell-editors | `src/modules/issue/components/cell-editors.tsx` | ✅ canonical | — | — |
| completion-review | `src/modules/issue/components/completion-review.tsx` | ✅ canonical | — | — |
| custom-field-input | `src/modules/issue/components/custom-field-input.tsx` | ✅ canonical | — | — |
| execution-items-panel | `src/modules/issue/components/execution-items-panel.tsx` | ✅ canonical | — | — |
| global-task-export-dialog | `src/modules/issue/components/global-task-export-dialog.tsx` | ✅ canonical | — | — |
| issue-dependencies-section | `src/modules/issue/components/issue-dependencies-section.tsx` | ✅ canonical | — | — |
| issue-type-switcher | `src/modules/issue/components/issue-type-switcher.tsx` | ✅ canonical | — | — |
| iteration-detail-dialog | `src/modules/issue/components/iteration-detail-dialog.tsx` | ✅ canonical | — | — |
| iteration-form-dialog | `src/modules/issue/components/iteration-form-dialog.tsx` | ✅ canonical | — | — |
| task-gantt | `src/modules/issue/components/task-gantt.tsx` | ✅ canonical | — | — |
| task-import-export | `src/modules/issue/components/task-import-export.tsx` | ✅ canonical | — | — |
| issue-board | `src/modules/issue/components/issue-board.tsx` | ✅ canonical | — | — |
| kanban-toolbar | `src/modules/issue/components/kanban-toolbar.tsx` | ✅ canonical | — | — |
| issue-detail-screen | `src/modules/issue/components/issue-detail-screen.tsx` | ✅ canonical | — | — |
| agent-task-rows | `src/modules/issue/components/agent-task-rows.tsx` | ✅ canonical | — | — |
| agent-tasks-header | `src/modules/issue/components/agent-tasks-header.tsx` | ✅ canonical | — | — |
| issue-work-area | `src/modules/issue/components/issue-work-area.tsx` | ✅ canonical | — | — |
| task-simple-list | `src/modules/issue/components/task-simple-list.tsx` | ✅ canonical | — | — |
| task-table-view | `src/modules/issue/components/task-table-view.tsx` | ✅ canonical | — | — |
| inbox-item-row | `src/modules/notification/components/inbox-item-row.tsx` | ✅ canonical | — | — |
| notification-settings-dialog | `src/modules/notification/components/notification-settings-dialog.tsx` | ✅ canonical | — | — |
| api-doc-links-manager | `src/modules/project/components/api-doc-links-manager.tsx` | ✅ canonical | — | — |
| integration-status-strip | `src/modules/project/components/dashboard/integration-status-strip.tsx` | ✅ canonical | — | — |
| project-detail-frame | `src/modules/project/components/dashboard/project-detail-frame.tsx` | ✅ canonical | — | — |
| project-detail-header-card | `src/modules/project/components/dashboard/project-detail-header-card.tsx` | ✅ canonical | — | — |
| project-detail-nav | `src/modules/project/components/dashboard/project-detail-nav.tsx` | ✅ canonical | — | — |
| project-overview-charts | `src/modules/project/components/dashboard/project-overview-charts.tsx` | ✅ canonical | — | — |
| project-right-sidebar | `src/modules/project/components/dashboard/project-right-sidebar.tsx` | ✅ canonical | — | — |
| project-sidebar-context | `src/modules/project/components/dashboard/project-sidebar-context.tsx` | ✅ canonical | — | — |
| doc-links-manager | `src/modules/project/components/doc-links-manager.tsx` | ✅ canonical | — | — |
| external-links-manager | `src/modules/project/components/external-links-manager.tsx` | ✅ canonical | — | — |
| project-board | `src/modules/project/components/project-board.tsx` | ✅ canonical | — | — |
| project-cell-editors | `src/modules/project/components/project-cell-editors.tsx` | ✅ canonical | — | — |
| project-gantt | `src/modules/project/components/project-gantt.tsx` | ✅ canonical | — | — |
| project-property-panel | `src/modules/project/components/project-property-panel.tsx` | ✅ canonical | — | — |
| project-simple-list | `src/modules/project/components/project-simple-list.tsx` | ✅ canonical | — | — |
| project-team-bindings | `src/modules/project/components/project-team-bindings.tsx` | ✅ canonical | — | — |
| project-team-settings-panel | `src/modules/project/components/settings/project-team-settings-panel.tsx` | ✅ canonical | — | — |
| project-roles-section | `src/modules/project-role/components/project-roles-section.tsx` | ✅ canonical | — | — |
| release-deliverables-card | `src/modules/release/components/release-deliverables-card.tsx` | ✅ canonical | — | — |
| release-trace-section | `src/modules/release/components/release-trace-section.tsx` | ✅ canonical | — | — |
| storage-settings | `src/modules/settings/components/storage-settings.tsx` | ✅ canonical | — | — |
| member-avatar | `src/modules/team-member/components/member-avatar.tsx` | ✅ canonical | — | — |
| member-card-popover | `src/modules/team-member/components/member-card-popover.tsx` | ✅ canonical | — | — |
| member-card-team | `src/modules/team-member/components/member-card.tsx` | ✅ canonical | — | — |
| member-chip | `src/modules/team-member/components/member-chip.tsx` | ✅ canonical | — | — |
| member-create-dialog | `src/modules/team-member/components/member-create-dialog.tsx` | ✅ canonical | — | — |
| member-list | `src/modules/team-member/components/member-list.tsx` | ✅ canonical | — | — |
| member-picker | `src/modules/team-member/components/member-picker.tsx` | ✅ canonical | — | — |
| mention-renderer | `src/modules/team-member/components/mention-renderer.tsx` | 📦 standby | — | — |
| mention-textarea | `src/modules/team-member/components/mention-textarea.tsx` | 📦 standby | — | — |
| team-card | `src/modules/team-member/components/team-card.tsx` | ✅ canonical | — | — |
| team-create-dialog | `src/modules/team-member/components/team-create-dialog.tsx` | ✅ canonical | — | — |
| team-hierarchy-section | `src/modules/team-member/components/team-hierarchy-section.tsx` | ✅ canonical | — | — |
| team-list | `src/modules/team-member/components/team-list.tsx` | ✅ canonical | — | — |
| team-stats-section | `src/modules/team-member/components/team-stats-section.tsx` | ✅ canonical | — | — |
| trust-level-badge | `src/modules/team-member/components/trust-level-badge.tsx` | ✅ canonical | — | — |
| workflow-canvas | `src/modules/workflow/components/workflow-canvas.tsx` | ✅ canonical | — | — |
| workflow-node-palette | `src/modules/workflow/components/workflow-node-palette.tsx` | ✅ canonical | — | — |
| workflow-run-panel | `src/modules/workflow/components/workflow-run-panel.tsx` | ✅ canonical | — | — |
| workflow-run-timeline | `src/modules/workflow/components/workflow-run-timeline.tsx` | ✅ canonical | — | — |
| workflow-step-editor | `src/modules/workflow/components/workflow-step-editor.tsx` | ✅ canonical | — | — |
| workflow-trigger-dialog | `src/modules/workflow/components/workflow-trigger-dialog.tsx` | ✅ canonical | — | — |

---

## 附录 A · 页面骨架速查（人工维护常量，非 registry 派生）

| 场景 | 用什么 |
|------|--------|
| 页面外壳 | `AppShell`（shared/layout，ADR-025）。工单首屏使用 `AgentTasksHeader` 与 `IssueWorkArea` |
| 页头操作 | `HeaderActionButton`（唯一合法形态，圆形图标 hover 展开胶囊） |
| 统计卡 | `StatsCard`（多项网格）+ `QuickCardsToggle`（页头显隐开关） |
| 列表页工具栏 | `OIssueViews` + `useIssueViews`（视图快照持久化），全局工单从「视图与筛选」展开 |
| 详情页工具栏 | `SubPageToolbar`（返回/面包屑/居中页签/翻页器/侧栏开关） |
| 详情右栏 | `RightSidebar` + `SidebarButtonGroup` + `PropsCard`/`PropertyRow`/`CapsuleSelect` |
| 列表内容 | `DataList`（多选/分组/右键菜单）、`DataTable`（交互表格）和 `Table`（语义展示表） |
| 表格与行编辑 | 本地 accounts-database 表头和行键盘由 `DataTable` 接入。服务端分页选择用 `usePagedTable`，名称用 `InlineNameCell`，枚举用 `CellSelect` |
| 字段适配 | 日历日用 `DayField`，自由标签用 `TagField`，数字、颜色用 affectUI 的 `NumberInput`、`ColorPicker`。表单错误和重复提交在 `OFormDialog` 处理 |
| 三态处理 | `AsyncState`（加载/空/错误）或 `PageLoader` / `EmptyState` |
| 弹窗 | `Dialog` 套件；创建类用 `UnifiedCreateDialog` |
| 反馈 | `toast()` + `ToastProvider`（唯一合法 toast）/ `useConfirm` / `Alert` |
| 状态统一视觉 | `status-visuals`（shared/status/）：业务状态 → tone+图标+i18n 的唯一映射源（§19.5 分层：业务层管 status→tone，视觉层管 tone→class） |
| 状态图标底框 | `StatusIconFrame`（shared/status/）：tone 浅底 + 圆角框 + 居中图标，与 status-visuals 配套 |
| 工单类型胶囊 | `IssueTypePill`（shared/components/）：pill=图标+类型名+浅色底、frame=图标圆框 |
| 实体图标注册表 | `EntityIcon`/`getEntityIcon`（shared/entity-icons/）：实体→图标+语义 tone 的唯一映射 |
| Markdown 渲染/编辑 | `MarkdownView` / `MarkdownEditor` / `MarkdownLiveEditor`（shared/components/） |
| 全局实体引用 | `SlashRefTextarea`（shared/entity-ref/）：`/` 触发补全；渲染侧 `OrdoRefLink` |
| 提示词编辑/查看 | `PromptEditor`（shared/components/） |
| 决策卡/收件箱 | `DecisionCard`/`DecisionCardShell`（shared/decision-card/） |
| 工作流运行面板 | `WorkflowRunPanel`/`WorkflowRunTimeline`/`buildRunView`（modules/workflow/；冻结保留，入口已隐藏） |

## 附录 B · 契约备忘（人工维护常量）

- **Select label 契约（2026-09-11）**：base-ui `Select.Value` 只在 Root 收到 `items` 时才能把 value 映射成 label，否则回退 `String(value)`。用 `Select` 裸件且 value ≠ 展示文本时**必须传 `items`**（`{value,label}[]` 或 Record），或改用 `SelectValue` 函数式 children；哨兵项也要写进 `items`。
- **组件准入（§19.6）**：新增 `components/ui/` 组件必须 ① 过 `lint:duplicate`（无同名/近义件）② registry.ts 已登记 ③ 有真实消费方或登记为 `standby` ④ 外部注册表来源需注明。
- **禁止裸组件（§19.2）**：`components/ui/` 之外禁止 `<button>` `<input>` `<select>` `<textarea>` `<label>` `<table>` `<img>`（站内跳转禁用裸 `<a>`）；豁免走 `design-governance.allowlist.json`（必填 `expiresAt`，最长 90 天）。
- **变体优先（§19.4）**：同一 UI 能力出现第二处实现 → 统一组件 + 新增变体；禁止复制源码（D1）、`className` 视觉覆盖（D2）、包裹改写（D3）。`size` 全库统一 `xs/sm/md/lg` 四档。
- **门禁命令**：`pnpm --filter frontend lint:registry`（本表双向对账）/ `lint:ui-governance` / `check-palette` / `check-icons`。
