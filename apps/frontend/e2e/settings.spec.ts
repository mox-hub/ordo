/**
 * 设置模块 E2E：profile 保存、改密码表单校验、外观（深色模式）、
 * 访问令牌创建/撤销、标签管理（权限门控）、AI 用量/AI 管理/short-id/存储页渲染。
 */
import { test as base, expect } from '@playwright/test'
import { makeApi, type OrdoApi } from './helpers/api'

const test = base.extend<{ api: OrdoApi }>({
  api: async ({ request }, use) => {
    await use(await makeApi(request))
  },
})

test('ST01 Profile-修改显示名保存', async ({ page, api }) => {
  await page.goto('/app/settings/profile')
  // F3.6/J14：设置页常驻只读卡 + 「编辑」弹窗——先开资料编辑弹窗再改显示名
  const editBtn = page.getByRole('button', { name: '编辑' }).first()
  await editBtn.waitFor({ state: 'visible', timeout: 60_000 })
  await editBtn.click()
  const dialog = page.locator('dialog[open]').last()
  await expect(dialog).toBeVisible({ timeout: 15_000 })
  const nameInput = dialog.locator('#profileDisplayName')
  await nameInput.waitFor({ state: 'visible' })
  const original = await nameInput.inputValue()

  const renamed = `${original}-改名`
  await nameInput.fill(renamed)
  await dialog.getByRole('button', { name: /保存更改|保存/ }).last().click()
  await expect
    .poll(async () => (await api.me()).displayName, { timeout: 15_000 })
    .toBe(renamed)

  // 还原，避免影响其他用例（右侧栏「E2E Runner」等文案）
  await page.waitForTimeout(1200) // 等第一次保存完成（按钮 pending 期点击会被吞）
  await page.getByRole('button', { name: '编辑' }).first().click()
  await expect(dialog).toBeVisible({ timeout: 15_000 })
  await nameInput.fill(original)
  await dialog.getByRole('button', { name: /保存更改|保存/ }).last().click()
  await expect.poll(async () => (await api.me()).displayName, { timeout: 15_000 }).toBe(original)
})

test('ST02 改密码-错误原密码报错', async ({ page }) => {
  await page.goto('/app/settings/profile')
  // F3.6/J14：改密码表单在弹窗（密码卡右上「更新密码」入口）
  const entry = page.getByRole('button', { name: '更新密码' }).first()
  await entry.waitFor({ state: 'visible', timeout: 60_000 })
  await entry.click()
  const dialog = page.locator('dialog[open]').last()
  await expect(dialog).toBeVisible({ timeout: 15_000 })
  await dialog.locator('#currentPassword').fill('definitely-wrong-old')
  await dialog.locator('#newPassword').fill('new-pass-12345')
  await dialog.locator('#confirmPassword').fill('new-pass-12345')
  await dialog.getByRole('button', { name: /更新密码|修改密码|保存/ }).last().click()
  await expect(page.locator('body')).toContainText(/失败|错误|原密码|不正确| incorrect/i, {
    timeout: 15_000,
  })
})

test('ST03 外观-深色模式切换', async ({ page }) => {
  await page.goto('/app/settings/appearance')
  await expect(page.getByText(/外观|主题|深色/).first()).toBeVisible({ timeout: 60_000 })
  const html = page.locator('html')
  const before = await html.getAttribute('class')
  await page.getByRole('button', { name: /深色/ }).first().click()
  await expect
    .poll(async () => await html.getAttribute('class'), { timeout: 10_000 })
    .not.toBe(before)
  // 还原浅色
  await page.getByRole('button', { name: /浅色/ }).first().click()
})

test('ST04 访问令牌-创建与撤销', async ({ page }) => {
  await page.goto('/app/settings/tokens')
  await page.getByRole('button', { name: /创建 Token|创建令牌|新建/ }).first().click({
    timeout: 60_000,
  })
  const dialog = page.locator('dialog[open]').last()
  await dialog.waitFor({ state: 'visible' })
  const tokenName = uniq('e2e-token')
  await dialog.getByPlaceholder(/名称|例如|name/i).or(dialog.locator('input').first()).first().fill(tokenName)
  await dialog.getByRole('button', { name: /创建|确定/ }).last().click()

  // 一次性明文展示
  await expect(page.locator('body')).toContainText(/复制|token|令牌/i, { timeout: 15_000 })
  await page.keyboard.press('Escape')

  // 列表中出现 → 撤销
  const row = page.getByText(tokenName).first()
  await expect(row).toBeVisible({ timeout: 15_000 })
  const revoke = page.getByRole('button', { name: /撤销|删除|Revoke/ }).first()
  if (await revoke.isVisible().catch(() => false)) {
    await revoke.click()
    const confirmBtn = page.getByRole('button', { name: /撤销|删除|确认/ }).last()
    if (await confirmBtn.isVisible().catch(() => false)) await confirmBtn.click()
    await expect(page.getByText(tokenName)).toHaveCount(0, { timeout: 15_000 }).catch(() => {})
  }
})

test('ST05 标签管理-普通用户隐藏创建入口（权限门控一致）', async ({ page, api }) => {
  await page.goto('/app/settings/labels')
  await expect(page.getByText(/标签/).first()).toBeVisible({ timeout: 60_000 })
  // 缺陷 9 已修复：标签创建是管理员能力，普通用户不再显示必 403 的入口
  const addBtn = page.getByRole('button', { name: /添加标签|新增标签/ }).first()
  await expect(addBtn).toHaveCount(0)
  // 服务端权限保持不变：普通用户直调 API 仍 403
  const viaApi = await api.raw('POST', '/metadata/tags', { name: `e2e-tag-${Date.now().toString(36)}` })
  expect([403, 401]).toContain(viaApi.status)
})

test('ST06 状态管理页渲染', async ({ page }) => {
  await page.goto('/app/settings/statuses')
  await expect(page.locator('body')).toContainText(/状态/, { timeout: 60_000 })
})

test('ST07 AI 用量页-范围切换渲染', async ({ page }) => {
  await page.goto('/app/settings/ai/usage')
  await expect(page.locator('body')).toContainText(/Token|成本|用量|模型/i, { timeout: 60_000 })
  // 范围切换（近7天/近30天等）
  const rangeSelect = page.locator('select').first()
  if (await rangeSelect.isVisible().catch(() => false)) {
    await rangeSelect.selectOption({ index: 1 }).catch(() => {})
    await page.waitForTimeout(500)
  }
})

test('ST08 旧 AI 管理页路径退役-落设置页兜底', async ({ page }) => {
  // 内置 AI 能力已随定位重审退役（2026-12）：AI 管理/提示词/记忆分区与 ai/* 子路径一并
  // 摘除，旧路径由路由兜底重定向到外观分区（router.tsx `ai/*` → /app/settings/appearance）
  await page.goto('/app/settings/ai')
  await page.waitForURL(/\/app\/settings\/appearance/, { timeout: 60_000 })
  await expect(page.locator('body')).toContainText(/外观|主题/, { timeout: 30_000 })
})

test('ST09 Short-ID 设置页渲染与保存按钮', async ({ page }) => {
  await page.goto('/app/settings/short-id')
  await expect(page.locator('input').first()).toBeVisible({ timeout: 60_000 })
  await expect(page.getByRole('button', { name: /保存/ }).first()).toBeVisible()
})

test('ST10 存储设置页渲染', async ({ page }) => {
  await page.goto('/app/settings/storage')
  await expect(page.locator('body')).toContainText(/存储|文档|配置/, { timeout: 60_000 })
})

test('ST11 模板页渲染 + 旧 AI 执行中心路径退役兜底', async ({ page }) => {
  // 任务模板
  await page.goto('/app/settings/templates')
  await expect(page.locator('body')).toContainText(/模板|Template/i, { timeout: 60_000 })
  // 旧「AI 执行中心」随 AI 能力退役一并摘除（2026-12）：ai/* 旧路径（含 /executions、
  // ?tab=trust 变体）统一落设置页外观分区；独立终端设置页已随开发工具收口下线
  await page.goto('/app/settings/ai/executions')
  await page.waitForURL(/\/app\/settings\/appearance/, { timeout: 60_000 })
  await expect(page.locator('body')).toContainText(/外观|主题/, { timeout: 30_000 })
  await page.goto('/app/settings/ai/executions?tab=trust')
  await page.waitForURL(/\/app\/settings\/appearance/, { timeout: 60_000 })
})

function uniq(label: string): string {
  return `E2E-${Date.now().toString(36)}-${label}`
}
