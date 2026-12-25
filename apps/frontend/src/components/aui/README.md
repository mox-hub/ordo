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

## 批 1 主线程裁定与登记

- **真链接钮过渡形态升格约定**：`<a|Link className="ui-buttonc" data-variant data-size>`（+按需注入 buttonCss）为导航钮标准形态；若后续场景增多考虑升格 `o-link-button` 组件。
- **消费方 className 微调类失效**：aui 运行时注入 `<style>` 晚于 Tailwind 主表，同特异性时 aui 赢——按钮/Badge 上的 `h-7 text-xs px-2 bg-accent-*` 等微调类变死类。**按 affectui「不改件外样式」规则这是预期行为**：视觉统一留待视觉走查批收口（tone.badgeClass 自定义色徽章：team-detail / github-integration / route-preview-card / milestones 四处最明显）。
- **SegmentedControl**：旧 `pill`/`rect` → aui `tray`；`SegmentedOption` → `SegmentOption`；选项语义色（green/blue/purple）暂失，视觉走查批回看。
- **Avatar 档位**：aui 仅 20/24/32/40，28px 场景取 24（project-dashboard）。
- **SkeletonListFallback** 局部函数三处（project-team-settings-panel / project-milestones / project-team-page）待批 2 骨架件收编后删除。
- **route-preview-trigger.test** 修复：aui 走廊模型需指针离开走廊才启动关闭计时（jsdom 补发 pointermove）。

## o- 自建件账

| 件 | 用途 | 批次 | 依据 |
|----|------|------|------|
| o-alert | 全局提示（API 对齐原 shadcn 复合式：Alert/AlertTitle/AlertDescription；variant destructive 用色 13 处全量） | 2 已建 | affectui 无对应件；affectui clean 视觉语言 + --aui- token |
| o-progress | 进度条（API 对齐：<Progress value className/>，默认高 6px=h-1.5；不确定态扫动 + reduced-motion 降级） | 2 已建 | affectui 无纯进度条 |
| （批 3）o-radio / o-slider | 单选 / 滑杆 | 待建 | affectui 无对应件 |
| （批 5）o-data-table | TanStack 内核重皮（D6） | 待建 | 功能零损失裁决 |
