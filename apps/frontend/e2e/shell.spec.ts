/**
 * Shell / 引导页 / 仪表盘 E2E：侧边栏导航、命令面板、浮动面板、BootPage、
 * 全局仪表盘 KPI 卡与快捷操作、analytics 旧链接。
 */
import { test as base, expect } from '@playwright/test'
import { makeApi, uniq, type OrdoApi } from './helpers/api'
import { openCommandPalette } from './helpers/ui'

const test = base.extend<{ api: OrdoApi }>({
  api: async ({ request }, use) => {
    await use(await makeApi(request))
  },
})

test('SH01 侧边栏导航覆盖全部主导航路由', async ({ page }) => {
  test.setTimeout(240_000)
  await page.goto('/app/projects')
  // 侧边栏导航（complementary「主导航」内的 navigation）；页面级 aui 分页器也渲染
  // <nav aria-label="Pagination">，裸 locator('nav') 会 strict 冲突，必须圈定侧边栏
  await page
    .getByRole('complementary', { name: '主导航' })
    .getByRole('navigation')
    .waitFor({ state: 'visible' })
  const routes: [RegExp, RegExp][] = [
    [/^仪表盘/, /\/app\/projects\/dashboard/],
    [/^工单/, /\/app\/issues/],
    [/^缺陷/, /\/app\/bugs/],
    [/^验收/, /\/app\/acceptance/],
    [/^Git 仓库/, /\/app\/repositories/],
    [/^执行记录/, /\/app\/executions/],
    [/^发版交付/, /\/app\/releases/],
    [/^成员/, /\/app\/members/],
    [/^团队/, /\/app\/teams/],
    [/^帮助/, /\/app\/help/],
    // 设置是全屏页（无侧边栏），必须放在最后
    [/^设置/, /\/app\/settings/],
  ]
  // 平铺版保留工单类型筛选，同时支持从导航直达缺陷列表。
  for (const [name, url] of routes) {
    await page.getByRole('complementary', { name: '主导航' }).getByRole('link', { name }).first().click()
    await page.waitForURL(url, { timeout: 20_000 })
  }
})

test('SH02 命令面板 Ctrl+K 开合', async ({ page }) => {
  await page.goto('/app/projects')
  await page.getByRole('button', { name: /创建项目|新建/ }).first().waitFor({ state: 'visible', timeout: 30_000 })
  // 缺陷 #10 已修复：CommandDialog 补上 cmdk root，Ctrl+K 稳定打开面板
  const opened = await openCommandPalette(page)
  expect(opened, 'Ctrl+K 应打开命令面板').toBe(true)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: /创建项目|新建/ }).first()).toBeVisible({ timeout: 30_000 })
})

test('SH03 浮动快捷面板：工作区与主题切换', async ({ page }) => {
  await page.goto('/app/projects')
  // 等应用挂载完成再动指针：dock 的 mousemove 监听在 React effect 里注册，
  // 过早的 move 会先于监听注册而丢失（探针证实挂载后单次 move 即浮出）
  await page.getByRole('button', { name: /创建项目|新建/ }).first().waitFor({ state: 'visible', timeout: 30_000 })

  // Dock 默认「悬浮自动显隐」（设置 · Dock 栏可改为常显）：把指针移到视口底部中央，
  // 触发 document mousemove 的靠近判定让 Dock 浮出——与真实使用路径一致。
  // **不能**直接对 Dock 内元素 click/hover：收起态根节点带 pointer-events-none，
  // Playwright 的命中测试会判失败（区域判定走 document 坐标，不看元素命中，故两者不等价）。
  const vp = page.viewportSize()!
  await page.mouse.move(vp.width / 2, vp.height - 24)
  // 根节点上的 data-dock-visible 是显式测试钩子：收起态不存在该值，天然等得动。
  await expect(page.locator('[data-dock-visible="true"]')).toBeVisible({ timeout: 10_000 })

  // ① 工作区入口：账号与工作区菜单（DockUserPopover）展开后可见工作区切换区
  await page.getByRole('button', { name: '账号与工作区菜单' }).click()
  await expect(page.getByText('工作区切换').first()).toBeVisible()
  await expect(page.getByText('进入项目仪表盘').first()).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByText('工作区切换')).toHaveCount(0)

  // ② 主题切换：dock-item-theme 是纯图标按钮，无障碍名称来自 Tooltip（非可访问名），
  // 故用本项目自有的 data-testid 定位；断言 html 根节点 class（dark）翻转。
  const html = page.locator('html')
  const before = await html.getAttribute('class')
  await page.getByTestId('dock-item-theme').click()
  await expect
    .poll(async () => await html.getAttribute('class'), { timeout: 10_000 })
    .not.toBe(before)
})

test('SH04 BootPage 启动检查页渲染', async ({ page }) => {
  await page.goto('/boot')
  // 检查清单与主按钮出现（后端可达时全部通过）
  await expect(page.getByRole('button', { name: /进入系统|进入登录|重试失败项/ }).first()).toBeVisible({
    timeout: 45_000,
  })
})

// ---------------------------------------------------------------------------
// 全局仪表盘
// ---------------------------------------------------------------------------

test('D01 仪表盘 KPI 卡渲染与钻取弹窗', async ({ page, api }) => {
  // 造一条真实数据让 KPI 非空
  const p = await api.createProject({ name: uniq('仪表盘项目') })
  await api.ensureProjectModule(p.id)
  await page.goto('/app/projects/dashboard')
  await expect(page.getByText('团队成员').first()).toBeVisible({ timeout: 30_000 })
  // KPI 卡组（2026-12 仪表盘改版：AI 活动/本月成本卡并入图表区，卡组为以下四张）
  for (const label of ['严重 Bug', '进行中任务', '活跃风险']) {
    await expect(page.getByText(label).first()).toBeVisible()
  }
  // 点击「团队成员」卡 → 钻取弹窗（aui stat-card 整卡命中区 button.ui-statc__hit）
  await page.getByRole('button', { name: /团队成员/ }).first().click()
  const dialog = page.locator('dialog[open]').last()
  await expect(dialog).toBeVisible({ timeout: 15_000 })
  await page.keyboard.press('Escape')

  await api.archiveProject(p.id)
})

test('D02 仪表盘快捷操作按钮跳转', async ({ page }) => {
  await page.goto('/app/projects/dashboard')
  await expect(page.getByText('快捷操作').first()).toBeVisible({ timeout: 30_000 })
  // 点「查看任务」快捷按钮应离开仪表盘（快捷入口落 /app/issues 列表页，无子路径）
  const quick = page.getByRole('button', { name: /查看任务/ }).first()
  await quick.click()
  await page.waitForURL(/\/app\/issues/, { timeout: 20_000 })
})

test('D03 旧 analytics 地址回到工作台', async ({ page }) => {
  await page.goto('/app/analytics')
  await expect(page).toHaveURL(/\/app\/?$/)
  await expect(page.getByRole('complementary',{name:'主导航'})).toBeVisible()
  await expect(page.locator('a[href="/app/analytics"]')).toHaveCount(0)
})
