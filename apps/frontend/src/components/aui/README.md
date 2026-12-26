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
