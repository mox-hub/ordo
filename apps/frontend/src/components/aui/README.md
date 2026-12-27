# aui/ — affectui 拷贝组件层

affectui 前端整体重构（方案：`docs/roadmap/affectui-前端整体重构方案-2026-12-25.md`，十三裁决 2026-12-25 全落定）的组件落地目录。规约摘要：

- **来源**：本地快照仓 `D:/workspace/affectui/components/<slug>-clean.tsx`（快照 commit `32459ff`），拷贝时统一去 `-clean` 后缀；文件头保留来源注释。
- **风格**：clean 全局唯一（D2）。**自建缺口件用 `o-` 前缀**（D3）：强制走 `--aui-` token + affectui checklist，逐件登记。
- **分叉政策（D4）**：拷入后视为 Ordo 资产，可必要改写（i18n/aria 中文化、接线适配），**文件头注释 + 本账登记改动点**；能用 props 解决的不改内部。
- **红线**：不改件内 CSS 视觉、不叠 Tailwind 类改装、状态只接真实数据（缺契约诚实降级）、每区域一个动效、审批/决策后保持可见。
- **主题**：`--aui-*` 全表在 `src/index.css` 尾部（指向 Ordo 语义变量，亮暗/主题预设自动跟随；`--aui-pink`/`--aui-teal`/`--aui-shadow-popover` 有意留空回落自带默认）。
- **图标**：图标对象由宿主以 `icon` prop 传入（`import { XxxIcon } from "@hugeicons/core-free-icons"`）；组件零运行时 hugeicons import。
- **升级**：上游快照更新（`git -C D:/workspace/affectui pull`）后按本账「分叉」列重放改动重拷。

## 组件账（拷贝登记）

| 件 | 来源 slug | 批次 | 分叉改动 |
|----|-----------|------|---------|
| button | button-clean | 0 | 无 |
| badge | badge-clean | 0 | 无 |
| text-field | text-field-clean | 0 | D11：`aria-label="Clear"` → 「清除」（text-field.tsx:195） |
| icon-button / avatar / breadcrumb / separator / kbd / tooltip / hover-card / scroll-area / spinner / skeleton / pagination / toggle-group / segmented-control | 同名-clean | 1 | D11：breadcrumb「More crumbs」→「更多层级」（:289）、pagination「Previous/Next page」→「上一页/下一页」（:178/:211） |
| button（批 1 追加） | — | 1 | 导出 `buttonCss`（+7 行）：「真链接钮」形态 `<a|Link className="ui-buttonc" data-variant data-size>` 在页面无其他 `<Button>` 渲染时显式注入样式（about-section / invite-page / team-card / contract-bindings-panel 等导航钮场景），保留 href/中键/读屏链接语义 |
| toaster / notification-stack / empty-state / select / checkbox / text-area / number-input / otp-input / tag-input / color-picker / date-picker / time-picker / combobox / form-field / switch / dialog / popover / dropdown-menu / context-menu / command-menu / stat-card / kpi-chart / trend-chart / breakdown-chart / compact-breakdown / usage-meter / change-summary / tree-view / tool-activity / resizable / inline-diff | 同名-clean | 2~5 物料 | D11：批量中文化 21 处 aria（通知/命令/色相/上一页月/接受·拒绝建议/关闭通知等，逐处见各文件） |
| decision-card | decision-card-clean | 8 | D11：LABELS 14 键中文化 + waiting 计数 locale zh-CN（D4 分叉，labels prop 覆写保留）；暂零消费（D10 混搭裁定，主画布仍旧领域卡，见批 8 段） |

## 批 1 主线程裁定与登记

- **真链接钮过渡形态升格约定**：`<a|Link className="ui-buttonc" data-variant data-size>`（+按需注入 buttonCss）为导航钮标准形态；若后续场景增多考虑升格 `o-link-button` 组件。
- **消费方 className 微调类失效**：aui 运行时注入 `<style>` 晚于 Tailwind 主表，同特异性时 aui 赢——按钮/Badge 上的 `h-7 text-xs px-2 bg-accent-*` 等微调类变死类。**按 affectui「不改件外样式」规则这是预期行为**：视觉统一留待视觉走查批收口（tone.badgeClass 自定义色徽章：team-detail / github-integration / route-preview-card / milestones 四处最明显）。
- **SegmentedControl**：旧 `pill`/`rect` → aui `tray`；`SegmentedOption` → `SegmentOption`；选项语义色（green/blue/purple）暂失，视觉走查批回看。
- **Avatar 档位**：aui 仅 20/24/32/40，28px 场景取 24（project-dashboard）。
- ~~**SkeletonListFallback** 局部函数三处待批 2 收编~~ ✅ 批 2 已收编为 `shared/components/skeleton-list-fallback.tsx`。
- **route-preview-trigger.test** 修复：aui 走廊模型需指针离开走廊才启动关闭计时（jsdom 补发 pointermove）。

## 批 2 主线程裁定与登记

- **消费换芯**：o-alert 15 文件（含双引号漏网 release-detail-page）/ o-progress 11 文件全到位；toast 76+2 文件 → aui toaster（main.tsx 挂载点 ToastProvider→Toaster，position top-right 保留）。
- **toast.warning→info 映射 6 处**（aui 无 warning 类型）：acceptance-list-page / use-auth / batch-update-issues-dialog / execution-items-panel / use-assignee-sync / use-project-tasks——视觉走查批回看是否要 o- 扩展 warning 语义。
- **o- 件着色标准通道确立**：CSS 变量继承——根元素 `style={{'--aui-primary':'var(--aui-danger)'}}` 无侵入着色（负荷色阈值条 4 处：project-team-settings-panel / project-team-page / project-dashboard-page / boot-progress-bar）。
- **empty-state 形态裁定**：check-ui-forwarding 对 semantic/ 的冻结门禁使「semantic 内适配器」不可行 → 适配器实体落 `src/shared/components/empty-state.tsx`（icon/visual/text 映射 + page→tall / card→默认 / compact 保留旧横向渲染），34 消费方各改一行 import；semantic/empty-state.ts shim 物理删除。IconStack 等距插画入 42px 图标槽溢出（10 处 page 空态）留视觉走查。
- **加载族删除执行**（旧 D2 裁决）：global-loading-state / loading-overlay 及其测试物理删除，main.tsx 解除 LoadingProvider 包裹——**用户可见行为变化：全局顶部加载条移除**。
- **codemod 教训固化**：--only 显式圈族（跨批贪翻转批 2 实证：FAMILIES 全量会把复合式消费的 dialog/select 翻到 API 不兼容的 aui 单组件），后续每批派发必须带 --only。

## 批 3 主线程裁定与登记

- **aui 拷贝件 matchMedia 防护补齐（5 处，jsdom 兼容）**：快照内各件对 `window.matchMedia` 的写法不一致（dialog/combobox/number-input 等已带 `?.`，button/text-area/otp-input/usage-meter/compact-breakdown 为裸调用）。批 3 起测试组件（TextArea 等）在 jsdom（无 matchMedia）挂载即崩，故把 5 处裸调用对齐为 `window.matchMedia?.(...)?.matches`（button.tsx:80、text-area.tsx:125 附近、otp-input.tsx:74、usage-meter.tsx:103、compact-breakdown.tsx:54）。零行为变化：浏览器内返回值不变；上游重放升级时此项需保留。
- **switch 受控态 DOM 契约补齐（接线适配）**：旧 ordo Switch（Base UI）受控时带 `aria-checked`/`data-checked` 属性，desktop-preferences-card 与 notification-settings-dialog 的测试及潜在状态选择器依赖之；aui switch.tsx 受控 `checked` 时透出同名属性（`data-checked={checked ? "" : undefined}`、`aria-checked={checked ? true : undefined}`；非受控不透出，缺契约诚实降级）。上游重放升级时此项需保留。
- **色板常量收编**（主线程）：aui ColorPicker 无缺省 DEFAULT_SWATCHES → `aui/o-color-presets.ts` 共享常量（16 色），tag-manager 与 status-definition-dialog 两处本地副本去重并入（palette 门禁红线随 aui/ 豁免）。
- **optgroup 拍平**：aui Select 无分组能力，acceptance-detail-page 审计清单「系统/团队」分组拍平为单列（顺序保留）——能力缺口登记。
- **data-ai-\* 协议标记通道**：aui Select 封闭 props 不透传 → 标记挂包裹 div（contract-bindings-panel、project-settings-page）；TextField 经 rest 落 input 与旧行为一致。
- **尺寸档迁移**：旧 `h-7/h-8/h-9/h-10` 微调类 → aui `size="sm|md|lg"`（28/32/36px）；真输入样式（font-mono 等）走 `inputClassName`；布局类留 wrapper——此模式为后续批次标准做法。

## 批 4 主线程裁定与登记（双代理配额中断，主线程接手收口）

- **command-menu 受控查询 fork（接线适配，上游重放需保留；代理 B 完成并自登记）**：aui CommandMenu 查询词纯内部自持，命令面板需要查询词驱动 /search 实体搜索（P1-13）——新增可选 `query`/`onQueryChange` 受控形态（未传行为与上游一致）+ `assistantFallback` 开关（缺省 true；Ordo 面板传 false 关「Ask assistant」兜底行）+ `bypassFilter` 免过滤口（服务端已筛过的搜索命中标题未必含查询词，恒放行）。零视觉变化。文件头已注明。
- **aui Dialog 语义差异⚠（迁移铁律）**：aui Dialog 是**常驻渲染**的原生 `<dialog>`（旧 base-ui 复合件仅 open 时挂 children）——消费组件内部必须自守卫空数据（iteration-detail-dialog `iteration.name` 崩溃实证修复）；无显式 role 属性（隐式 dialog 角色），测试选择器用 `dialog[open]` / `.ui-dlgc__panel`。
- **jsdom showModal polyfill**：`src/test/setup.ts` 补 `HTMLDialogElement.showModal/show/close`（open 属性近似；模态层级/焦点圈在 jsdom 无意义）——批 4 起 12 个弹窗测试文件依赖。
- **o-data-table 升 v2**（D6 功能零损失收口）：选择列+悬浮胶囊（selectionActions）、受控/内部排序、manualPagination 服务端分页、maxHeight、行右键菜单（aui ContextMenu 区域包裹 + `items(target)` 按行分发）。
- **行右键菜单管线**：MenuItem→ContextMenuItem 形状全库统一（id 删/onClick→onSelect/destructive→danger/separatorAfter→divider）；中心 builder `shared/context-menu/row-context-menu.tsx` 已 aui 形状，六个列表/表格文件接齐。
- **jsdom 附加 stub 惯例**：matchMedia（批 3）、scrollIntoView、pointermove 走廊离场（批 1）、matchMedia `?.` 防护进 aui 件本体 5 处。

## 批 6 主线程裁定与登记（导航壳重皮，IA 不变）

- **tab-bar 迁出冻结区**：`semantic/tab-bar.tsx`（SEMANTIC_UNMIGRATED 白名单实体）物理删除，实体落 `shared/components/tab-bar.tsx`（empty-state 先例）；registry.ts 条目同步搬迁（门禁以组件名为基线键，按设计支持）；shell-layout 仅 import 行变更。`SEMANTIC_UNMIGRATED` 白名单残留 tab-bar 键为 allow 型无害，批 14 清单。
- **bottom-dock 重皮**：计数徽章→aui Badge count（99+ 折叠内建，手工逻辑删除）、分隔→aui Separator 竖向发丝、胶囊皮发丝化；`data-dock-*`/`dock-item-*`/收起态类名/motion spring 契约逐字保留。
- **dock-user-popover（profile 菜单）**：偏好/登出/新建钮→aui Button ghost sm（补 aria-label）、工作区列表→aui ScrollArea(176px, hover fade)、计数丸→Badge neutral、底分隔→Separator；行式菜单钮保留原生（aui Button 居中/省略/宽度动效与行式菜单语义不符，不硬套）。
- **right-sidebar 收编**：patterns shim 物理删除，实现收编 `shared/components/right-sidebar.tsx`（cost-figure 先例），API/DOM 100% 兼容；RawButton 因 G 类 R1（shared 禁入 components/raw）改文件内本地直通钮（data-slot 锚点保留）；aui 化触点=focus-visible 焦点环补齐。9 消费方仅 import 行机械替换。
- **能力缺口诚实登记**：aui Avatar 不认哨兵头像协议（`nice-avatar:`/`avvvatars:` 确定性插画是双表面规范）→ MemberAvatar 保留；aui Badge 无深底实心 primary tone → 计数映射 info/neutral。
- **视觉走查批回看**：登出钮失去 destructive hover 红染；「新建」紫 accent 降 clean muted；计数丸 font-mono 紫底→neutral 灰丸；头像/新建钮 2~6px 尺寸漂移；tab 胶囊 sidebar-* 着色→中性 ink/muted（有意，D1 口径）。

## o- 自建件账

| 件 | 用途 | 批次 | 依据 |
|----|------|------|------|
| o-alert | 全局提示（API 对齐原 shadcn 复合式：Alert/AlertTitle/AlertDescription；variant destructive 用色 13 处全量） | 2 已建 | affectui 无对应件；affectui clean 视觉语言 + --aui- token |
| o-progress | 进度条（API 对齐：<Progress value className/>，默认高 6px=h-1.5；不确定态扫动 + reduced-motion 降级） | 2 已建 | affectui 无纯进度条 |
| o-color-presets | 16 色共享色板常量（DEFAULT_SWATCHES 平移） | 3 已建 | aui ColorPicker 无缺省色板 |
| o-data-table | TanStack 内核重皮 v2（D6）：全消费面 API（选择胶囊/排序/服务端分页/maxHeight/行右键菜单） | 4 已建 | aui data-table 是可编辑电子表格语义不适用；功能零损失裁决 |
| o-table | 呈现型表格原语（Table/TableHeader/TableBody/TableRow/TableHead/TableCell/TableCaption + dense/comfortable 两档行高） | 5 已建 | affectui 无普通表格件；API 对齐原 ui/table 最小化迁移 |
| o-meters | ConfidenceBar（AI 建议置信度双轨信号计，A4 档位）+ ProportionBar（分段占比条+四段式图例） | 5 已建 | affectui 无对应件；patterns 语义件 aui 化收编 |
| o-radio / o-slider | 单选 / 滑杆 | 不建（批 3 实测全仓零消费，YAGNI；收口批复核） | affectui 无对应件 |
| o-detail-section | 详情分区（收展机制沿用 grid-rows，sentence-case 安静标题） | 7 已建 | DetailSection 冻结适配器替代 |
| o-form-dialog | 表单弹窗（aui Dialog+RHF+zodResolver；open 重置/成功关窗/抛错不关窗/提交中禁用合同） | 7 已建 | form-dialog 冻结适配器替代 |
| o-ai-verdict-badge | AI 裁决徽章（A4 阈值档位置信+弱信号标注+advisory tooltip） | 7 已建 | ai-verdict-pill 冻结适配器替代 |
| o-issue-views | 视图 pills+右键管理+新建/编辑面板+图标网格（持久化键 `toolbar-views:<key>` 不变） | 7 已建 | toolbar-row 冻结适配器的视图面 |
| o-issue-filter | 筛选级联按钮+值胶囊行（字段→值两段，is/notInclude 算子，值搜索，计数 hint） | 7 已建 | filter-chips + FilterCascadeMenu 替代 |
| o-issue-display | Linear 显示选项弹层（排序用原生 select 紧凑行） | 7 已建 | ViewDisplayPopover 替代 |
| o-subpage-toolbar | 子页工具条（面包屑 react-router Link 化/页码器/侧栏开关） | 7 已建 | SubPageToolbar 替代 |
| o-path-input | 路径选择输入（patterns PathInput 直挂 + Electron pick/i18n 注入，与 semantic/path-input 同构；git 域已改挂） | 10 已建 | CAP-A-28 路径选择语义组件延续 |
| commit-trail | commit-trail-clean（零分叉，中文走 labels prop；commit-list 接线首消费） | 11 已拷 | 方案批 11 commit-trail 语义 |
| o-avatar-picker-field | 头像选择域（ui/avatar-picker-field 逐字移位，双表面哨兵协议；双实体过渡：settings 批次改挂后 ui/ 原件退役） | 13 已建 | 目录违规迁正（批 3 已 aui 组合范式升级） |

## 批 10/11 主线程裁定与登记

- **批 10 project/workspace/search/help**：dashboard 两页 analytics 高贴合（KPI=aui StatCard 行+下钻保位；图卡族消费 shared 适配器，recharts 内核与数据契约零改动）；project-list crm 中贴合（OIssueViews+DropdownMenu 等价 ContextMenu：menuitemcheckbox keepOpen 多选+候选过滤）；project-detail-frame 自绘详情母版（顶栏+主区/右栏并列各自滚动）；SidebarQuietPanel 共用口径（批 7 AsidePanel 同构：发丝边框+grid-rows 收展）。
- **批 10 登记缺口（留批 12）**：project-settings-page 的 ui/form×45 装配 + ui/card×7——settings 域统一工程强改风险不成比例，本批行为零变化跳过；图表内核 carve-out：global/project-overview-charts 保留 ui/chart（ChartContainer）——与冻结适配器 donut-chart 同源消费，豁免字面零残留。
- **批 11 contract/release/git/github**：release-list agent-releases 高贴合（`?q/?status/?project` 深链契约保持，多值仅客户端——登记）；release-detail 详情母版+右栏操作台（ui/stepper→自绘步链，SectionScrubber 退役）；git 三页重写；**tree-view 首个消费方**（diff-viewer 文件树：分组建树+折叠+FileTypeIcon+A/D/M/R 徽标）；**commit-trail 新拷即接线**（commit-list：conventional 前缀诚实推导 kind，旧 Date.now() 相对时间函数退役）；bind-repository/create-release→OFormDialog；PathInput 3 处改挂 o-path-input（semantic/path-input 消费清零）。
- **批 11 能力缺口登记**：条件条多值时 URL 深链不表达（旧 UI 本为单选，多值为增强）；repository-settings 无右栏（有意避免双编辑入口）。

## 批 7 主线程裁定与登记（工单与验收域 screens 化，单刀）

- **page-shell 族领地内全灭**（6 页）：PageShell/PageHeader/ToolbarRow/SubPageToolbar/DetailPageFrame/DetailSection/QuickCardsToggle/HeaderActionButton/RightSidebar/AsyncState/IconStack/StatusPill/SectionCard 消费清零；任务/BUG 列表拷 agent-tasks 版式、验收列表拷 files/folder、详情页与 milestones 低贴合 aui 拼装（主区自滚动 max-w-4xl + 右栏 360px 发丝边框）。
- **冻结适配器消费替代表**：filter-chips→o-issue-filter/o-issue-filter 胶囊行（is/notInclude 算子逐值移除）；form-dialog→o-form-dialog（RHF 接线保持，ui/form 复合件退役）；ai-verdict-pill→o-ai-verdict-badge；useToolbarViews→`modules/issue/hooks/use-issue-views` 逐字移植（持久化键不变，已存视图无缝延续）；useToolbarViews 原件不动（toolbar-row 他批页面还在用）。
- **ui/radio-group 补充裁定**：消费面出现（task-import-export/global-task-export-dialog，批 3 时为零）→ 不回建 o-radio，CSV/JSON 单选以 aui SegmentedControl 等价重构（≤3 选项场景）。
- **data-ai 协议零删除**：page/role 标记从 PageShell 迁自绘容器，值逐字不变（.shell/.context-bar/.sub-page-toolbar/.back-button/.pager/.sidebar-toggle/filter-menu/display-menu/filter-chips 等）；RightSidebar `<aside hidden>`→条件卸载（依赖 hidden 属性的选择器需对账）。
- **裁剪登记**：保存视图图标网格 18→16 键（gantt 域不用的 folder/clock 两键，纯装饰零状态损失）；ViewDisplayPopover 次级分组 subGroupBy 本页未消费未重建；icon-stack 空态等距插画退役→EmptyState。
- **SPA 改进**：SubPageToolbar 面包屑 `<a href>` → react-router `<Link>`（整页刷新→客户端导航）。
- **mixed-in 依赖注记**：acceptance-detail/bug-detail/task-detail 三文件同时含批 6 的 right-sidebar import 行变更与本批重写（提交切分按依赖序，见 git log）。

## 批 14 主线程裁定与登记（清偿退役）

- **删除 135 件**：semantic/ 整目录 62（含冻结 shim 与 SEMANTIC_UNMIGRATED 实体迁出）、raw/ 3、ui/ 66（63 零消费转发壳 + avatar-picker-field 迁 o- 件 + 旧 sheet.ts）；`components/semantic` 与 `components/raw` 目录不复存在。
- **vendored 幸存件（ui/ 仅存 3 个 .tsx，registry 153 条目重生）**：sortable（dnd 内核组合，重写超比例）、chart（recharts 内核 carve-out，包内 useFormatters 两处内联 Intl.NumberFormat）、sheet（run-details 侧抽屉；关闭钮换 aui IconButton、文案主仓 t()，修包内两处失效 token：bg-scrim-overlay→rgba、text-heading-4→text-lg）。
- **实体迁出账**：status-definition-list/dialog、artifact-source-badge、exec-tree（B1 798 行）、approval-card（新建 shared 复刻：props/DOM/键盘/1s 收场仪式契约）、ai-execution-badge（.tsx vendored）→ 全落 shared/components；error-boundary + page-error-fallback → 新建 `shared/layout/error-boundary.tsx`（aui OAlert）；ui/tone 词表 → `shared/status/tone.ts`。
- **消费 sweep**：status-pill×8→Badge、page-shell/settings-header/page-header（manager 子页+notification-center）→批 12 版式页头、async-state→三态组合、sub-page-toolbar（ProjectContextBar）→自绘三段栏；settings 测试 6 处 `vi.mock('semantic/page-shell')` 删除；存量任意值 10 处叶子级清理。
- **check-ui-forwarding 整体退役**（semantic/ 已清）：package.json lint 链摘除 lint:forwarding，脚本存档头部标注退役；check-layers 将 raw/semantic 移出硬门禁目录（RETIRED_LAYERS 防回潮）。
- **mox-hub 出依赖**：业务 import 归零（ai-execution-badge vendored、ai-agent-badge/ai-context-summary 零消费删、ui-i18n-provider 死代码摘除）；o-path-input 收编 patterns 实现后摘除 `@mox-hub/ui`/`@mox-hub/patterns` 依赖与 catalog 条目（主线程执行）。
- **lucide×213 文件登记为批 14 余留**（独立图标大扫除，零功能风险，另行专项批）。
- **i18n 补键**：nav.backHome / shell.hideSidebar / shell.showSidebar / common.errorFallback（zh/en 双语，此前均有 fallback 无资源）。

## 批 12/13 主线程裁定与登记

- **批 12 settings/admin/project-settings**：settings-* 屏高贴合改（settings-general 行卡版式 label 左/control 右 min-h-15 发丝分隔）；settings-header/section-scrubber/settings-section-card/settings-field-row 四件 2026-10 设置语义批产物全部退役（screens 无此件，栏目导航归左侧栏）；ST01-11 e2e 契约逐字保持（只读卡+编辑弹窗=屏天然形态）；admin→crm 母版（OIssueViews+useIssueViews 持久化键不变）；ui/sortable（issue-types 拖拽）与 ui/avatar-picker-field（双表面协议）留批 14 清偿。
- **批 13 auth/boot/desktop/workflow 冻结域/team-member**：auth 4 页核实零残留免重写（批 1-4 已迁）；tool-activity 两处首消费（member-activity CLI 调用 28 天聚合 + team-stats 成员活动热力替代）；boot ui/stepper→自绘纵列步链；workflow 冻结域画布/节点/run 面板零触碰只换壳与叶子；use-workflow-views/use-team-views 移植（useToolbarViews 六胞胎家族齐）；members/teams 旧筛选 tab→单值 is 条件条（旧快照兼容读取）。
- **tool-activity 内嵌英文微文案**（Today/N days/Day N）无 labels 注入口——aui 冻结件，留视觉走查批或上游扩展。

## 批 5 主线程裁定与登记（双子代理：5A 表格页签族 / 5B 数据展示族）

- **o-table 样式通道例外**：不走 aui 惯例的 `<style>` 注入，改用 Tailwind 语义类 + `cn()` 合并——unlayered 注入样式会压过 Tailwind utilities 层，破坏消费方逐格覆写（`p-2`/`[&_th]:…`）。o- 件首例，与 o-alert/o-progress 注入式不同源；默认类低特异性，消费方覆写恒胜出。
- **安静表头裁定**：o-table TableHead 默认 `text-muted-foreground`（对齐 o-data-table thead 与 aui clean 语言）——视觉统一非回归。
- **segmented-control 无内容面板**：四处消费（member-picker / git-command-panel / issue-type-detail-section / acceptance-detail-page）统一「受控 value + 条件渲染 + `role="tabpanel"` 对应」模式；非激活页签卸载语义与旧 TabsContent 一致。ui/tabs 全仓清零。
- **semantic 冻结族适配器模式批量化**（empty-state 先例推广）：8 适配器落 `shared/components/`（stats-card / cost-figure / icon-metric / chart-card / donut-chart / file-type-icon / confidence-bar / proportion-bar），props 保持旧语义 API、内部 aui 化，消费方只改 import 行。
- **D5 混搭落地**：chart-card 壳沿 ui/card 同源 token（bg-card/border 与 --aui-surface/--aui-border 同源）；donut-chart recharts PieChart 内核逐字保留、系列色 --aui- 化（teal 未注册回落字面色）。recharts 依赖保留。
- **file-type-icon 图标换源**：lucide → `@hugeicons/core-free-icons`（判定树逐字移植）。
- **resizable 裁定**：全仓零消费（project-right-sidebar 为 hidden 收起非拖拽面板），aui resizable 不接线，不引入行为变更。
- **aui 在位零消费件**（待页面批接线）：usage-meter / change-summary / tool-activity / tree-view / inline-diff。
- **清单外 semantic 数据展示残留**（后续批清偿）：release-detail-page（confidence-bar，批 11）、team-member 系 5 文件（stats-card/activity-heatmap，批 13）。
- **视觉走查批回看**：compact 统计瓦片改 aui StatCard（label 上/value 24px 下）；featured hint→footer 槽（卡底 hairline 行）；icon-metric 同左；red 点缀保留 text-accent-red。

## 批 8 主线程裁定与登记（D10 现场比选：改判「混搭换芯」）

- **D10 裁定（代理执行中论证改判，方案原倾向「整卡替换」）**：`aui/decision-card.tsx` 整拷中文化（canonical 基件，labels 14 键中文化 + waiting locale zh-CN），但**旧领域卡不换芯为 aui 卡协议**——反证四条：① 12 个 kind 全部有富主体（conflict 区间对照/gate 知识夹层/release 门禁清单/integration 溯源/acceptance 证据/plan diff…），aui Decision props 无 body 槽；② evidence 槽是事件注册表协议，禁止静默丢；③ aui 卡「作答后折叠离场」与红线「审批/决策后保持可见」（§22.4 凭证行）直接抵触；④ 概率徽章/高危冷却门禁/needsReason chips 无诚实落点，强造 decisions[] 队列=造假状态。
- **换芯范围**：卡壳 CSS clean 化（0.5px 发丝描边+柔和抬升）、头部状态 chips→aui Badge（含批准过期 CAP-C-04 徽标）、驳回原因 chips→aui 语义色按钮（`{reason}` 上送契约不变）、receipt 结果 pill→aui Badge；**12 kind 富主体/evidence 抽屉/3D 翻面/收场仪式全保留旧渲染**。
- **收场仪式保全**（§22.4）：decision-review-ceremony / decision-review-modal / decision-receipt 不删，叶子件 aui 化；3D 翻面保留（evidence 槽呈现协议+高危冷却联动，退役需重设计证据访问）。
- **通知中心**：tab 计数与行动标签→aui Badge（blue→info 映射）；aui notification-stack 不采用（Notice 堆叠卡 ≠ ActionableInboxItem 列表页，且零消费）。
- **残留例外登记**（aui 无等价件）：ui/sheet（详情抽屉）、semantic/page-shell / icon-stack / page-header / async-state / ai-verdict-pill——批 14 清偿。
- **semantic/chip shim 全仓零消费化**（shell 换芯后唯一消费点移除）：knip 巡检可能报警，批 14 处置。
- **视觉走查批回看**：deck 手卡气质与印章/滑出动效观感；Badge 换芯 chips 密度；凭证行 Badge 对齐；aui 基卡（中文）零消费，可评估给 execution 快捷批准接线。

### 2026-12-27 · 全局命令

同步本地 `command-menu-clean` 时保留 `manageShortcut`、`labels`、`status`、`empty`、`footer`、`searchAction` 插槽。Ordo 由可配置的快捷键注册表接管全局监听。候选项按业务 ID 保持键盘选中，输入法合成期间不执行。分组过滤、方向键、Tab 跨组、数字直选和选中动效沿用原组件，Dialog 负责焦点与遮罩。

### F102 · 表格和表单试点

- o-data-table 采用本地 `screens/accounts-database.tsx@32459ff` 的排序列语义、单行焦点和键盘模式，保留 TanStack 核心与受控 ID。表格业务样板仅用于工单视图，普通展示表继续用 o-table。
- pagination-clean 适配可选 labels，支持传入范围、上一页、下一页及页码名称。保留原有页码算法、响应布局、焦点与默认文案。
- combobox-clean 新增可选 inline 候选区域和 messages 文案，弹窗中列表随内容滚动，避免被页脚拦截。输入法选字时放行 Enter。
- tag-input-clean 新增可选 messages 并将组合快捷键交还创建窗口，标签与任务和缺陷草稿分别受控。
- select-clean、combobox-clean 和 tag-input-clean 在 Dialog 内按 Escape 优先退出当前菜单或标签草稿，下一次再关闭弹窗。TagInput 支持中文逗号和分号。

### F102 · 表格与控件推广（ORD-156、157、158）

| 来源 | 接入位置与同步时要保留的行为 |
| --- | --- |
| 本地 accounts-database 32459ff | 同步脚本提取 507–510 行表头、534–539 行方向键和 1044–1050、1062 行样式。共享表格调用 DatabaseSort、moveDatabaseRow。每一行的键、表头排序、查询、显隐和勾选由 TanStack 与宿主控制。避免把上游的样例行和工作区引入主应用。 |
| agent-tasks、kanban、agent-executions、agent-releases、inbox、files | 复用已有原屏壳、列表、工具区和详情。表格视图只切换内容区域，使用同一批数据、当前筛选与权限。 |
| dropdown-menu-clean | 包括单选项在内的菜单项不向可点击的行冒泡。图标按钮、选择器、文本框和浮层各自处理键盘事件。 |
| date-picker-clean、number-input-clean | 日历与未提交数值先处理 Escape。DayField 只转换日历日。NumberInput 将清空回传为 null，金额以元展示、提交前换算为分。 |
| select-clean、text-field-clean、text-area-clean、color-picker-clean、tag-input-clean | 直接使用字段的标签、错误和禁用接口。TagField 仅统一分隔符及本地化。OFormDialog 锁定同次提交、拒绝时保留输入。属性面板沿用 kanban 触发器及 Popover，候选用 Button，长名单用 TextField。 |

#### 回归边界

- 本地快照用 `node scripts/sync-affectui-screens.mjs D:/workspace/affectui --check` 核对。17 份 screen 与 2 份组件来源受快照保护。更新快照须审查对应行与哈希。
- `pnpm run lint:controls` 随 lint 执行。检查业务 JSX 中的原生表格、选择与输入，以及 TextField / Input 对特殊原生类型的包装。现有 13 个例外按文件、类型、数量校验。新增例外或移除原控件后要同步清单。
- 两个表格容器承担原生表格语义。文件选择保留版本替换、上传和 CSV 导入，Markdown 保留 GFM 任务标记，外观保留缩放滑块。标题编辑和实体引用需要保留行高或光标选区。其余四处为冻结的工作流与提及编辑器。未把原件内部 DOM 计为业务缺口。
- 16 条控件浏览器用例在 `e2e/control-{pilot,rollout}.spec.ts`。CT09–10 用隔离项目回读缺陷、里程碑和项目状态，CT11–16 使用受控响应核对操作边界，不触发真实发布、终态审批或归档。
