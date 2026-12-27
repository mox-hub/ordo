/**
 * UI 交互助手：封装两模块反复出现的操作模式（行右键菜单、创建对话框、属性胶囊、行多选）。
 * 选择器约定见各函数注释；界面语言固定 zh-CN（见 playwright.config.ts）。
 */
import { type Page, type Locator, expect } from '@playwright/test'

/** DataList 行根节点（含行首多选框与右键菜单触发区） */
export function rowByTitle(page: Page, title: string): Locator {
  return page.locator('div[data-row-id]').filter({ has: page.getByText(title, { exact: true }) })
}

/**
 * aui Dialog 内容节点（批 4 后唯一对话框原语 = src/components/aui/dialog.tsx 的原生
 * `<dialog class="ui-dlgc">`；打开态才有 `[open]` 属性）。toast 在 aui toaster 里
 * 不再是 role=dialog，`dialog[open]` 天然无歧义。
 */
export function modalDialog(page: Page): Locator {
  return page.locator('dialog[open]')
}

/** 行右键菜单：对行内标题文本右键（ContextMenu.Trigger 包裹整行，事件冒泡） */
export async function openRowContextMenu(page: Page, title: string) {
  const titleEl = page.getByText(title, { exact: true }).first()
  await titleEl.waitFor({ state: 'visible' })
  // 长清单需要先滚到目标行。若滚动事件和右键在同一帧派发，ContextMenu 会按设计随滚动关闭。
  await titleEl.scrollIntoViewIfNeeded()
  await titleEl.evaluate(() => new Promise<void>(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
  await titleEl.click({ button: 'right' })
  await expect(page.getByRole('menu').first()).toBeVisible()
}

/** 点击右键菜单项；支持 `['父级', '子级']` 打开二级子菜单（hover 展开后点击） */
export async function pickContextMenu(page: Page, path: string[]) {
  for (let i = 0; i < path.length; i += 1) {
    const name = path[i]
    const isLast = i === path.length - 1
    // aui ContextMenu 子菜单面板带 data-sub 属性（src/components/aui/context-menu.tsx SubMenu），
    // 内含自己的 role=menu 列表；一级菜单取页面第一个 role=menu
    const scope: Locator =
      i === 0 ? page.getByRole('menu').first() : page.locator('[data-sub] [role="menu"]').last()
    const item = scope
      .getByRole('menuitem', { name })
      .or(scope.getByRole('menuitemcheckbox', { name }))
      .or(scope.getByRole('menuitemradio', { name }))
      .first()
    await item.waitFor({ state: 'visible' })
    if (isLast) {
      await item.click()
    } else {
      await item.hover()
      await page.locator('[data-sub] [role="menu"]').last().waitFor({ state: 'visible' })
    }
  }
}

/**
 * 属性行胶囊按钮：按行标签文本定位同行胶囊。兼容两种行结构——
 * 旧 PropertyRow `<span>标签</span><div><button/></div>`（标签 right sibling 容器）
 * 与新形态 `<div>标签</div><button/>` 直邻（详情侧栏并行重构中两形态并存）。
 * scope 限定搜索范围（详情侧栏 / 各类属性行）。
 */
export function capsuleByRowLabel(scope: Locator, label: RegExp): Locator {
  const labelEl = scope.getByText(label, { exact: true }).last()
  return labelEl
    .locator('xpath=following-sibling::div[1]')
    .getByRole('button')
    .first()
    .or(labelEl.locator('xpath=..').getByRole('button').first())
}

/**
 * 创建对话框属性行胶囊（CapsuleSelect）：触发钮的无障碍名 = 当前值文案
 * （严重度默认 None、优先级默认 高、项目默认 无关联项目…）。
 * 注意不能按行标签「严重度」等定位——属性胶囊条（pill bar）还有同名 sr-only 标签的
 * 另一枚胶囊（options 恒空），按标签找会命中空选项的那颗。
 */
export function createDialogCapsule(scope: Locator, triggerName: RegExp | string): Locator {
  return scope.getByRole('button', { name: triggerName, exact: true }).first()
}

/** 打开创建对话框胶囊的 aui Popover 并选择选项；expectedText（正则）断言选中后触发钮显示新值 */
export async function pickCreateCapsuleOption(
  page: Page,
  scope: Locator,
  triggerName: RegExp | string,
  optionName: RegExp | string,
  expectedText?: RegExp,
) {
  const trigger = createDialogCapsule(scope, triggerName)
  await trigger.click()
  const option = page.locator('.ui-popc').getByRole('button', { name: optionName }).last()
  await option.click()
  if (expectedText) {
    // 选中后触发钮无障碍名变为新值，原 trigger 定位已失效，按新值断言
    await expect(scope.getByRole('button', { name: expectedText }).first()).toBeVisible()
  }
}

/** 打开胶囊的 Popover 并选择选项；可选断言胶囊显示的新值 */
export async function pickCapsuleOption(
  page: Page,
  scope: Locator,
  label: RegExp,
  optionName: RegExp | string,
  expectedText?: RegExp | string,
) {
  await capsuleByRowLabel(scope, label).click()
  const option = page.getByRole('button', { name: optionName }).last()
  await option.click()
  if (expectedText) {
    await expect(capsuleByRowLabel(scope, label)).toContainText(expectedText)
  }
}

/**
 * 列表工具栏视图样式切换（列表/看板/甘特图/表格）。现行渲染为 radiogroup 内 radio；
 * 兼容旧 button 形态（工具栏仍在并行重构中，两形态都见过）。
 */
export async function switchViewStyle(page: Page, name: string) {
  const radio = page.getByRole('radio', { name, exact: true })
  const trigger = radio.or(page.getByRole('button', { name, exact: true })).first()
  await trigger.click()
}

/** 多选行：点击行首 checkbox（DataList SelectCell，role=checkbox） */
export async function selectRowByTitle(page: Page, title: string) {
  await rowByTitle(page, title).getByRole('checkbox').click()
}

/**
 * 命令面板弹层（批 4 aui 化后 = aui Dialog 壳内的 aui CommandMenu）。
 * 面板内没有标题元素（标题只是 Dialog 的 aria-labelledby 文案，随语言变化），
 * 故用 aui CommandMenu 根类名 `ui-cmc` 定位（含 `dialog[open]` 限定，避免命中无主弹层）。
 */
export function commandPaletteDialog(page: Page): Locator {
  return page.locator('dialog[open] .ui-cmc').first()
}

/** 命令面板输入框（aui CommandMenu 搜索输入，aria-label=「命令」，用类名定位不依赖语言） */
export function commandPaletteInput(page: Page): Locator {
  return page.locator('dialog[open] .ui-cmc__search input').first()
}

/**
 * 打开命令面板（Ctrl+K）。崩溃缺陷 #10 已修复；保留短暂重试以吸收慢环境时序。
 * 返回是否成功打开。
 */
export async function openCommandPalette(page: Page, attempts = 4): Promise<boolean> {
  for (let i = 0; i < attempts; i += 1) {
    await page.keyboard.press('Control+k')
    const opened = await commandPaletteDialog(page)
      .waitFor({ state: 'visible', timeout: 4000 })
      .then(() => true)
      .catch(() => false)
    if (opened) return true
    // 崩溃恢复：错误页出现「刷新页面」按钮
    const refresh = page.getByRole('button', { name: '刷新页面' })
    if (await refresh.isVisible().catch(() => false)) {
      await refresh.click()
      await page.getByRole('button', { name: /创建项目|新建/ }).first().waitFor({ state: 'visible', timeout: 30_000 }).catch(() => {})
      await page.waitForTimeout(800)
    }
  }
  return false
}

/** 确认对话框（useConfirm）：点击确认按钮 */
export async function confirmDialog(page: Page, confirmLabel: RegExp) {
  const btn = page.getByRole('button', { name: confirmLabel }).last()
  await expect(btn).toBeVisible()
  await btn.click()
}

/** dnd-kit 看板拖拽：pointer 按下 → 分步移动 → 松开（激活距离默认 8px），落到目标中心 */
export async function dragCard(page: Page, source: Locator, target: Locator) {
  // 最终结论（探针 .probe-dnd1~5 实证，2026-12-26）——拖拽失败有两层根因，均已修在 src：
  // 1. ShellLayout 面板 backdrop-filter（毛玻璃）为 position:fixed 后代创建 containing
  //    block，DragOverlay 幽灵被面板原点平移（内联 left=554+tf30 期望 bbox(584,204)，
  //    实测 (809,245)，偏移=面板原点(225,41)）；dnd-kit 以幽灵 bbox+位移算碰撞，
  //    over 恒偏右/下一列 → 落错列。修法=board-view.tsx 把 DragOverlay portal 到 body。
  // 2. dnd-kit core 的 DragOverlay useInitialValue（useLazyMemo）把首测幽灵矩形冻结在
  //    组件生命周期内，同页第二次拖拽锚到上次矩形。修法=按 activeId 重挂 DragOverlay。
  // 另：激活前提仍是起拖点必须在视口内——mouse.move 不做 hit-test 滚动，故仍先
  // scrollIntoViewIfNeeded 只滚源卡（源/目标互滚会互相把对方推出屏，先测的框失效）；
  // 目标框仅取方向，落点交给 dnd-kit 命中。
  await source.scrollIntoViewIfNeeded()
  const from = await source.boundingBox()
  const to = await target.boundingBox()
  if (!from || !to) throw new Error('拖拽源/目标不可见')
  const startX = from.x + from.width / 2
  const startY = from.y + from.height / 2
  const endX = to.x + to.width / 2
  const endY = to.y + Math.max(60, Math.min(to.height / 2, 300))
  await page.mouse.move(startX, startY)
  await page.mouse.down()
  await page.mouse.move(startX + 12, startY + 6, { steps: 4 })
  await page.mouse.move((startX + endX) / 2, (startY + endY) / 2, { steps: 16 })
  await page.mouse.move(endX, endY, { steps: 16 })
  await page.waitForTimeout(600) // 等待 dnd-kit 计算落点高亮
  await page.mouse.up()
  await page.waitForTimeout(300)
}

/** 拖拽重试封装：dnd-kit 偶发不落点，最多尝试 attempts 次直至 poll 断言通过 */
export async function dragUntil(
  page: Page,
  source: Locator,
  target: Locator,
  poll: () => Promise<boolean>,
  attempts = 3,
) {
  for (let i = 0; i < attempts; i += 1) {
    await dragCard(page, source, target)
    for (let w = 0; w < 8; w += 1) {
      if (await poll()) return
      await page.waitForTimeout(500)
    }
  }
  throw new Error(`拖拽重试 ${attempts} 次后仍未生效`)
}
