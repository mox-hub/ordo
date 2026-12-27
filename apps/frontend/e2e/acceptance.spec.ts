/**
 * 验收模块 E2E：新建验收契约（选任务/标准行）、标准循环判定、
 * 驳回闭环、列表筛选。
 */
import { test as base, expect, type Page } from '@playwright/test'
import { makeApi, uniq, type OrdoApi } from './helpers/api'
import { modalDialog } from './helpers/ui'

const test = base.extend<{ api: OrdoApi }>({
  api: async ({ request }, use) => {
    await use(await makeApi(request))
  },
})

let cleanupProjects: string[] = []
let cleanupTasks: string[] = []
let cleanupAcceptance: string[] = []

test.beforeEach(() => {
  cleanupProjects = []
  cleanupTasks = []
  cleanupAcceptance = []
})

test.afterEach(async ({ api }) => {
  for (const id of cleanupAcceptance) await api.deleteAcceptance(id).catch(() => {})
  for (const id of cleanupTasks) await api.deleteTask(id).catch(() => {})
  for (const id of cleanupProjects) await api.archiveProject(id).catch(() => {})
})

async function gotoAcceptance(page: Page) {
  await page.goto('/app/acceptance')
  await page.waitForURL(/\/app\/acceptance/, { timeout: 30_000 })
  await page
    .getByRole('button', { name: /新建验收契约|新建/ })
    .first()
    .waitFor({ state: 'visible', timeout: 60_000 })
}

// ---------------------------------------------------------------------------
test('AC01 新建验收契约', async ({ page, api }) => {
  const p = await api.createProject({ name: uniq('验收项目') })
  await api.ensureProjectModule(p.id)
  const task = await api.createTask({ title: uniq('被验收任务'), projectId: p.id, moduleCode: 'TASK' })
  cleanupProjects.push(p.id)
  cleanupTasks.push(task.id)

  await gotoAcceptance(page)
  // 注意：TabBar 也有「新建标签」按钮，必须用精确名称
  // 全新工作区还会展示同名空态按钮，精确使用页头入口。
  const create = page.locator('[data-ai-component="acceptance.acceptance-list.new-button"]')
  await expect(create).toHaveAccessibleName('新建验收契约')
  await create.click()
  const dialog = modalDialog(page)
  await dialog.waitFor({ state: 'visible' })

  // 必填：任务 Select + 标题（批 4 aui 化后：标题/描述为无 aria-label 的裸 textbox，
  // 任务下拉为自定义 combobox——点开再按任务名选 option）
  const title = uniq('验收契约')
  await dialog.getByRole('textbox').first().fill(title)
  const trigger = dialog.getByRole('combobox').first()
  await trigger.click()
  const option = page.getByRole('option', { name: task.title }).first()
  await option.waitFor({ state: 'visible' })
  await option.click()
  await dialog
    .getByRole('button', { name: /^创建$/ })
    .last()
    .click()
  await page.waitForURL(/\/app\/acceptance\/[a-zA-Z0-9]+/, { timeout: 25_000 })

  // 契约标题由服务端按任务自动派生（验收 - <任务名>），按 issueId 断言
  await expect
    .poll(
      async () => (await api.listAcceptance()).some((a) => (a as { issueId?: string }).issueId === task.id),
      { timeout: 15_000 },
    )
    .toBe(true)
  const created = (await api.listAcceptance()).find((a) => (a as { issueId?: string }).issueId === task.id)
  if (created) cleanupAcceptance.push(created.id)
})

test('AC02 详情页-添加标准与循环判定', async ({ page, api }) => {
  const p = await api.createProject({ name: uniq('验收标准项目') })
  await api.ensureProjectModule(p.id)
  const task = await api.createTask({ title: uniq('标准任务'), projectId: p.id, moduleCode: 'TASK' })
  const acc = await api.createAcceptance({
    issueId: task.id,
    title: uniq('标准契约'),
  })
  cleanupProjects.push(p.id)
  cleanupTasks.push(task.id)
  cleanupAcceptance.push(acc.id)

  await page.goto(`/app/acceptance/${acc.id}`)
  await page.waitForURL(new RegExp(`/app/acceptance/${acc.id}`), { timeout: 30_000 })

  // 添加一条验收标准：类型分「功能标准/技术标准」，输入框回车即添加
  const addInput = page.getByPlaceholder(/输入标准内容/)
  await addInput.waitFor({ state: 'visible', timeout: 60_000 })
  await addInput.fill('接口返回 200')
  await addInput.press('Enter')
  await expect(page.getByText('接口返回 200').first()).toBeVisible({ timeout: 15_000 })

  // 循环判定：点击标准行的状态胶囊推进（自动落 human_approval 证据）
  const row = page.locator('.ordo-criterion').filter({ hasText: '接口返回 200' })
  await row.locator('[data-ai-action="acceptance.criterion.toggle"]').click()
  await expect(row).toHaveAttribute('data-status', 'passed')
  await page.reload()
  await expect(row).toHaveAttribute('data-status', 'passed')
  await row.locator('[data-ai-action="acceptance.evidence"]').click()
  await expect(row).toContainText('证据版本 v1')
  await row.locator('[data-ai-action="acceptance.criterion.toggle"]').click()
  await expect(row).toHaveAttribute('data-status', 'failed')
})

test('AC03 详情页-驳回闭环（需填写原因）', async ({ page, api }) => {
  const p = await api.createProject({ name: uniq('验收驳回项目') })
  await api.ensureProjectModule(p.id)
  const task = await api.createTask({ title: uniq('驳回任务'), projectId: p.id, moduleCode: 'TASK' })
  const acc = await api.createAcceptance({ issueId: task.id, title: uniq('驳回契约') })
  cleanupProjects.push(p.id)
  cleanupTasks.push(task.id)
  cleanupAcceptance.push(acc.id)

  await page.goto(`/app/acceptance/${acc.id}`)
  await expect(page.getByPlaceholder(/输入标准内容/)).toBeVisible()
  await expect(page.getByRole('button', { name: '接收', exact: true })).toHaveCount(0)
  const pending = await api.raw('PATCH', '/acceptance/' + acc.id, { status: 'in_review' })
  expect(pending.status).toBe(200)
  await page.reload()
  await page.getByRole('button', { name: '驳回', exact: true }).click()
  const dialog = modalDialog(page)
  const confirm = dialog.getByRole('button', { name: '确认驳回' })
  await expect(confirm).toBeDisabled()
  await dialog.getByRole('textbox').fill('测试覆盖不足')
  await confirm.click()
  await expect(page.locator('.ordo-acc-side')).toContainText('测试覆盖不足')
  await expect
    .poll(async () => (await api.listAcceptance()).find((a) => a.id === acc.id)?.status)
    .toBe('failed')
})

test('AC04 列表-风险/状态筛选', async ({ page, api }) => {
  const p = await api.createProject({ name: uniq('验收列表项目') })
  await api.ensureProjectModule(p.id)
  const task = await api.createTask({ title: uniq('列表任务'), projectId: p.id, moduleCode: 'TASK' })
  cleanupProjects.push(p.id)
  cleanupTasks.push(task.id)
  const acc = await api.createAcceptance({ issueId: task.id, title: uniq('列表契约') })
  cleanupAcceptance.push(acc.id)

  await gotoAcceptance(page)
  await expect(page.locator('body')).toContainText(/验收|契约|暂无/, { timeout: 15_000 })
  // 视图切换（卡片/表格）可用
  await page.getByText('表格', { exact: true }).first().click()
  await expect(page.locator('.ordo-acc-inbox')).toHaveCount(0)
  await page.getByText('列表', { exact: true }).first().click()
  await page.locator('[data-ai-component="acceptance.acceptance-list.filter-menu"]').click()
  await page.getByRole('checkbox', { name: '草稿' }).click()
  await page.keyboard.press('Escape')
  await expect(page.locator('.ordo-acc-inbox [role=option]').first()).toContainText('草稿')
})

test('AC05 豁免保留拒绝原因与无权错误，授权写回后刷新仍显示凭证', async ({ page, api }) => {
  const p = await api.createProject({ name: uniq('验收豁免') })
  cleanupProjects.push(p.id)
  await api.ensureProjectModule(p.id)
  const task = await api.createTask({ title: uniq('豁免测试'), projectId: p.id, moduleCode: 'TASK' })
  cleanupTasks.push(task.id)
  const acc = await api.createAcceptance({ issueId: task.id, title: uniq('验收测试') })
  cleanupAcceptance.push(acc.id)
  await page.goto('/app/acceptance/' + acc.id)
  await page.getByRole('button', { name: '豁免', exact: true }).click()
  const dialog = modalDialog(page)
  const confirm = dialog.getByRole('button', { name: '确认豁免' })
  await expect(confirm).toBeDisabled()
  await dialog.getByRole('textbox').fill('临时隔离试验')
  await page.route(
    '**/acceptance/' + acc.id + '/waive*',
    (route) =>
      route.fulfill({ status: 403, json: { success: false, code: 'FORBIDDEN', description: '无权操作' } }),
    { times: 1 },
  )
  await confirm.click()
  await expect(dialog.getByRole('alert')).toContainText('无权')
  await expect(dialog.getByRole('textbox')).toHaveValue('临时隔离试验')
  expect((await api.listAcceptance()).find((a) => a.id === acc.id)?.status).toBe('draft')
  await confirm.click()
  await expect(page.locator('.ordo-acc-side')).toContainText('临时隔离试验')
  await page.reload()
  await expect(page.locator('.ordo-acc-title')).toContainText('已豁免')
  expect((await api.listAcceptance()).find((a) => a.id === acc.id)?.status).toBe('waived')
})

test('AC06 缺证据保留失败原因，标准更新后旧版证据需复核', async ({ page, api }) => {
  const p = await api.createProject({ name: uniq('证据时效') })
  cleanupProjects.push(p.id)
  await api.ensureProjectModule(p.id)
  const task = await api.createTask({ title: uniq('证据校验'), projectId: p.id, moduleCode: 'TASK' })
  cleanupTasks.push(task.id)
  const acc = await api.createAcceptance({ issueId: task.id, title: uniq('验收门禁') })
  cleanupAcceptance.push(acc.id)
  const path = '/acceptance/' + acc.id
  expect((await api.raw('PATCH', path, { status: 'in_review' })).status).toBe(200)
  const created = await api.raw('POST', path + '/criteria', {
    criteriaType: 'functional',
    content: '完成校验',
  })
  const criterion = (created.body as { data: { id: string } }).data
  await page.goto('/app' + path)
  const row = page.locator('.ordo-criterion').filter({ hasText: '完成校验' })
  await expect(row).toContainText('缺少证据')
  await page.getByRole('button', { name: '接收', exact: true }).click()
  await page
    .getByRole('button', { name: /^确认$|^确定$/ })
    .last()
    .click()
  await expect(page.locator('.ordo-acc-main [role=alert]')).toContainText('criteriaEvidence')
  await row.locator('[data-ai-action="acceptance.criterion.toggle"]').click()
  await expect(row).toHaveAttribute('data-status', 'passed')
  expect(
    (await api.raw('PATCH', '/acceptance/criteria/' + criterion.id, { content: '修订后完成校验' })).status,
  ).toBe(200)
  await page.reload()
  await expect(row).toContainText('待复核')
  await page.getByRole('button', { name: '接收', exact: true }).click()
  await page
    .getByRole('button', { name: /^确认$|^确定$/ })
    .last()
    .click()
  await expect(page.locator('.ordo-acc-main [role=alert]')).toContainText('原证据待复核')
  expect((await api.listAcceptance()).find((a) => a.id === acc.id)?.status).toBe('in_review')
})
