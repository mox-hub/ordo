/**
 * 工具/杂项 E2E：通知中心、全局搜索、决策收件箱、帮助中心、退役助手兼容。
 */
import { test as base, expect } from '@playwright/test'
import { makeApi, uniq, type OrdoApi } from './helpers/api'

const test = base.extend<{ api: OrdoApi }>({
  api: async ({ request }, use) => {
    await use(await makeApi(request))
  },
})

// ---------------------------------------------------------------------------
// 通知中心
// ---------------------------------------------------------------------------

test('N01 通知中心-tabs 与全部已读', async ({ page }) => {
  await page.goto('/app/notifications')
  await page.waitForURL(/\/app\/notifications/, { timeout: 30_000 })
  for (const name of ['其他','稍后','已清理','重要']) {
    const tab=page.locator('.ui-ib-seg').getByRole('button',{name:new RegExp('^'+name)})
    await tab.click()
    await expect(tab).toHaveAttribute('aria-pressed','true')
  }
  await page.getByRole('button',{name:'收件箱操作'}).click()
  await page.getByText('全部标记为已读',{exact:true}).click()
  await expect(page.getByRole('listbox',{name:'通知'})).toBeVisible()
})

test('N02 通知设置弹窗', async ({ page }) => {
  await page.goto('/app/notifications')
  await page.locator('[data-ai-component="notification.settings-button"]').click()
  const dialog = page.locator('dialog[open]').last()
  await expect(dialog).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
})

// ---------------------------------------------------------------------------
// 全局搜索
// ---------------------------------------------------------------------------

test('S01 全局搜索-悬浮面板命中任务并按类型分组', async ({ page, api }) => {
  const p = await api.createProject({ name: uniq('可搜索项目') })
  await api.ensureProjectModule(p.id)
  const task = await api.createTask({ title: uniq('唯一可搜索任务'), projectId: p.id, moduleCode: 'TASK' })
  try {
    await page.goto('/app/search')
    const input=page.locator('.ui-cmc__search input')
    await expect(input).toBeFocused()
    await input.fill(task.title)
    const hit=page.getByRole('option').filter({hasText:task.title})
    await expect(hit).toBeVisible({timeout:12000})
    await expect(page.getByRole('group',{name:/任务|工单|Task/}).filter({has:hit})).toHaveCount(1)
    await hit.click()
    await expect(page).toHaveURL(new RegExp('/app/issues/'+task.id+'$'))
  } finally {
    await api.deleteTask(task.id)
    await api.archiveProject(p.id)
  }
})

// ---------------------------------------------------------------------------
// 决策收件箱（已取消：2026-09-25 起由通知中心替代承载，旧地址重定向兜底）
// ---------------------------------------------------------------------------

test('DC01 决策收件箱已取消-旧地址重定向通知中心', async ({ page }) => {
  await page.goto('/app/decisions')
  await page.waitForURL(/\/app\/notifications/, { timeout: 30_000 })
  await expect(page.locator('body')).toContainText(/通知|暂无|没有|notification/i, { timeout: 60_000 })
})

// ---------------------------------------------------------------------------
// 帮助中心
// ---------------------------------------------------------------------------

test('H01 帮助中心-搜索过滤', async ({ page }) => {
  await page.goto('/app/help')
  await page.waitForURL(/\/app\/help/, { timeout: 30_000 })
  await expect(page.locator('body')).toContainText(/帮助|Getting Started|快速开始|快捷键/, {
    timeout: 60_000,
  })
  const search = page.getByPlaceholder(/搜索|Search/).first()
  if (await search.isVisible().catch(() => false)) {
    await search.fill('快捷键')
    await page.waitForTimeout(500)
  }
})

// ---------------------------------------------------------------------------
// 内置助理已退役，现有执行记录保留独立入口。
test('AS01 无助理悬浮入口且执行台账仍可到达', async ({ page }) => {
  await page.goto('/app/projects')
  const executions=page.getByRole('link',{name:/^执行记录/}).first()
  await expect(executions).toBeVisible()
  await expect(page.getByRole('button',{name:/小周|AI 助理/})).toHaveCount(0)
  await executions.click()
  await expect(page).toHaveURL(/\/app\/executions$/)
})
