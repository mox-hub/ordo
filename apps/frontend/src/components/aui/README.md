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

## o- 自建件账

| 件 | 用途 | 批次 | 依据 |
|----|------|------|------|
| （批 2 起）o-alert / o-progress | 全局提示 / 进度条 | 2 | affectui 无对应件 |
| （批 3 起）o-radio / o-slider | 单选 / 滑杆 | 3 | affectui 无对应件 |
| （批 5 起）o-data-table | TanStack 内核重皮（D6） | 5 | 功能零损失裁决 |
