/**
 * Bug 模块 E2E：报告 Bug、列表筛选/搜索/Board 拖拽、批量删除、
 * Bug 详情页（标题热编辑/侧栏属性/评论/删除）。
 */
import { test as base, expect, type Page } from '@playwright/test'
import { makeApi, uniq, type OrdoApi } from './helpers/api'
import {
  openRowContextMenu,
  pickContextMenu,
  switchViewStyle,
  confirmDialog,
  dragUntil,
  pickCapsuleOption,
  pickCreateCapsuleOption,
  modalDialog,
} from './helpers/ui'

const test = base.extend<{ api: OrdoApi }>({
  api: async ({ request }, use) => {
    await use(await makeApi(request))
  },
})

let cleanupProjects: string[] = []
let cleanupTasks: string[] = []

test.beforeEach(() => {
  cleanupProjects = []
  cleanupTasks = []
})

test.afterEach(async ({ api }) => {
  for (const id of cleanupTasks) await api.deleteTask(id).catch(() => {})
  for (const id of cleanupProjects) await api.archiveProject(id).catch(() => {})
})

async function newProject(api: OrdoApi, label: string) {
  const p = await api.createProject({ name: uniq(label) })
  cleanupProjects.push(p.id)
  await api.ensureProjectModule(p.id)
  return p
}

async function newBug(api: OrdoApi, title: string, projectId: string, extra: Record<string, unknown> = {}) {
  const t = await api.createTask({ title, projectId, moduleCode: 'TASK', type: 'bug', ...extra })
  cleanupTasks.push(t.id)
  return t
}

async function openBugFilter(page: Page) {
  const filterTrigger = page
    .locator('[data-ai-component="task.bug-list.filter-menu"]')
    .or(page.getByRole('button', { name: '筛选' }))
    .first()
  await filterTrigger.click()
}

async function gotoBugs(page: Page) {
  await page.goto('/app/bugs')
  await page.waitForURL(/\/app\/bugs/, { timeout: 30_000 })
  await page
    .locator('[data-ai-component="task.bug-list.new-button"], button')
    .filter({ hasText: '报告 Bug' })
    .first()
    .waitFor({ state: 'visible', timeout: 60_000 })
}

// ---------------------------------------------------------------------------
test('B01 报告Bug-对话框与严重度', async ({ page, api }) => {
  const p = await newProject(api, '建Bug项目')
  await gotoBugs(page)
  await page.getByRole('button', { name: '报告 Bug', exact:true }).click()
  const dialog = modalDialog(page)
  await dialog.waitFor({ state: 'visible' })
  const title = uniq('页面Bug')
  // aui 化后标题输入是无 placeholder 的 TextField（aria-label「Bug 标题」）
  await dialog.getByRole('textbox', { name: /Bug 标题/ }).fill(title)
  // 项目胶囊触发钮无障碍名 = 当前值「无关联项目」
  await pickCreateCapsuleOption(page, dialog, '无关联项目', p.name, new RegExp(`^${p.name}$`))
  await pickCreateCapsuleOption(page, dialog, 'S2 一般', 'S1 严重', /^S1 严重$/)
  await page.getByRole('button', { name: /创建 Bug|Report bug/ }).click()
  await expect(dialog).toBeHidden({ timeout: 25_000 })

  // 直接查询创建结果，不经列表二次修改。
  await expect
    .poll(
      async () => {
        const all = await api.listAllTasks()
        return (all as unknown as { title?: string; severity?: string; type?: string }[]).find(
          (t) => t.title === title,
        )
      },
      { timeout: 15_000 },
    )
    .toMatchObject({ severity: 'high', type: 'bug' })
})

test('B02 Bug列表-搜索与严重度筛选', async ({ page, api }) => {
  const p = await newProject(api, 'Bug筛选项目')
  const a = await newBug(api, uniq('崩溃Bug'), p.id, { severity: 'critical' })
  const low = await newBug(api, uniq('样式Bug'), p.id, { severity: 'low' })
  await gotoBugs(page)

  // 原生筛选弹层内选择严重度，验证包含而非排除。
  await openBugFilter(page)
  const picker=page.locator('.ui-popc')
  await picker.getByRole('button',{name:'严重度',exact:true}).click()
  await picker.getByRole('checkbox',{name:'包含 严重'}).click()
  // 条件条出现所选值（Linear 形态 chips）
  await expect(page.locator('body')).toContainText(/严重|Critical/, { timeout: 10_000 })
  await openBugFilter(page)
  await expect(page.getByText(a.title, { exact: true }).first()).toBeVisible({ timeout: 15_000 })

  await expect(page.getByText(low.title,{exact:true})).toHaveCount(0)
  // 搜索在弹层内
  await openBugFilter(page)
  // 严重度筛选仍生效：搜索命中筛选内目标（a 为严重）
  const search = page.locator('.ui-popc').getByPlaceholder(/搜索|Search/)
  await search.fill(a.title)
  await expect(page.getByText(a.title, { exact: true }).first()).toBeVisible({ timeout: 15_000 })
  await page.keyboard.press('Escape')
})

test('B03 Bug Board 拖拽改严重度', async ({ page, api }) => {
  const p = await newProject(api, 'Bug拖拽项目')
  const t = await newBug(api, uniq('拖拽Bug'), p.id, { severity: 'low' })
  // 锚点：保证「严重」列存在（拖拽落点列）
  const anchor = await newBug(api, uniq('锚点Bug'), p.id, { severity: 'critical' })
  await gotoBugs(page)
  // 工具栏视图样式为中文文案（viewDisplay.views.*），现行渲染为 radiogroup 内 radio
  await switchViewStyle(page, '看板')
  // 校验缺陷视图严重度分组（aui Popover，分组区为
  // role=radio 的 button）切到「严重度」
  await page.getByRole('button', { name: '显示', exact: true }).click()
  await page.locator('.ui-popc').getByRole('radio', { name: '严重度' }).first().click()
  await page.keyboard.press('Escape')

  const card = page.getByText(t.title, { exact: true }).first()
  await card.waitFor({ state: 'visible' })
  // 先验证列标题，再拖到目标列的锚点卡。
  const criticalColumn = page
    .getByRole('region', { name: '严重', exact: true })
  await criticalColumn.waitFor({ state: 'visible' })
  const anchorCard = page.getByText(anchor.title, { exact: true }).first()
  await anchorCard.waitFor({ state: 'visible' })
  await dragUntil(
    page,
    card,
    anchorCard,
    () =>
      api
        .getTask(t.id)
        .then((r) => r.severity === 'critical')
        .catch(() => false),
  )
})

test('B04 Bug 行右键菜单-状态/严重度直改', async ({ page, api }) => {
  const p = await newProject(api, 'Bug右键项目')
  const t = await newBug(api, uniq('右键Bug'), p.id)
  await gotoBugs(page)

  await openRowContextMenu(page, t.title)
  await pickContextMenu(page, ['状态', 'In Progress'])
  await expect.poll(async () => (await api.getTask(t.id)).status).toBe('in_progress')

  await openRowContextMenu(page, t.title)
  await pickContextMenu(page, ['严重度', 'Critical'])
  await expect.poll(async () => String((await api.getTask(t.id)).severity)).toBe('critical')
})

test('B05 Bug 批量删除', async ({ page, api }) => {
  const p = await newProject(api, 'Bug批量项目')
  const a = await newBug(api, uniq('批量Bug甲'), p.id)
  const c = await newBug(api, uniq('批量Bug乙'), p.id)
  await gotoBugs(page)

  const rowA = page.locator('div[data-row-id]').filter({ has: page.getByText(a.title, { exact: true }) })
  const rowC = page.locator('div[data-row-id]').filter({ has: page.getByText(c.title, { exact: true }) })
  await rowA.getByRole('checkbox').click()
  await rowC.getByRole('checkbox').click()
  // 多选悬浮胶囊文案 = dataTable.selected（zh-CN「已选 2 项」）
  await expect(page.getByText(/已选 2/)).toBeVisible()
  await page.getByRole('button', { name: /^删除$/ }).first().click()
  await confirmDialog(page, /^删除$/)
  cleanupTasks = cleanupTasks.filter((id) => id !== a.id && id !== c.id)
  await expect
    .poll(
      async () =>
        api
          .getTask(a.id)
          .then(() => false)
          .catch(() => true),
      { timeout: 15_000 },
    )
    .toBe(true)
})

// ---------------------------------------------------------------------------
test('B06 Bug 详情页-标题热编辑与侧栏属性', async ({ page, api }) => {
  const p = await newProject(api, 'Bug详情项目')
  const t = await newBug(api, uniq('详情Bug'), p.id)
  await page.goto(`/app/bugs/${t.id}`)
  await page.waitForURL(new RegExp(`/app/bugs/${t.id}`), { timeout: 30_000 })
  await page.locator('textarea').first().waitFor({ state: 'visible', timeout: 60_000 })

  // 标题热编辑
  const renamed = uniq('Bug改名')
  await page.locator('textarea').first().fill(renamed)
  await page.waitForTimeout(2500)
  await expect.poll(async () => (await api.getTask(t.id)).title, { timeout: 15_000 }).toBe(renamed)

  // 侧栏状态/严重度
  const sidebar = page.locator('aside').filter({ hasText: '负责人' }).last()
  await pickCapsuleOption(page, sidebar, /^状态$/, /^进行中$/, /进行中/)
  await expect.poll(async () => (await api.getTask(t.id)).status).toBe('in_progress')
  await pickCapsuleOption(page, sidebar, /^严重度$/, /S2 一般|Medium/, /S2|Medium/)
  await expect.poll(async () => String((await api.getTask(t.id)).severity)).toBe('medium')
})

test('B07 Bug 详情页-评论', async ({ page, api }) => {
  const p = await newProject(api, 'Bug评论项目')
  const t = await newBug(api, uniq('评论Bug'), p.id)
  await page.goto(`/app/bugs/${t.id}`)
  await page.locator('textarea').first().waitFor({ state: 'visible', timeout: 60_000 })

  const input = page.getByPlaceholder('留下评论…')
  const comment = uniq('Bug评论')
  await input.fill(comment)
  await page.getByRole('button', { name: '发送评论' }).click()
  await expect(page.getByText(comment).first()).toBeVisible({ timeout: 15_000 })
})

test('B08 Bug 详情页-删除回列表', async ({ page, api }) => {
  const p = await newProject(api, 'Bug删除项目')
  const t = await newBug(api, uniq('删除Bug'), p.id)
  await page.goto(`/app/bugs/${t.id}`)
  await page.locator('textarea').first().waitFor({ state: 'visible', timeout: 60_000 })

  await page.getByRole('button', { name: /^删除$/ }).first().click()
  await confirmDialog(page, /删除|Delete/)
  await page.waitForURL(/\/app\/bugs/, { timeout: 15_000 })
  cleanupTasks = cleanupTasks.filter((id) => id !== t.id)
  await expect
    .poll(
      async () =>
        api
          .getTask(t.id)
          .then(() => false)
          .catch(() => true),
      { timeout: 15_000 },
    )
    .toBe(true)
})
