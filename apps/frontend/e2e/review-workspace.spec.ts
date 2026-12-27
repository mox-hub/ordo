import { expect, test } from '@playwright/test'
import { makeApi, uniq } from './helpers/api'

test('RV01 真实澄清先模拟指纹冲突，刷新并复核后提交一次，记录凭证', async ({ page, request }) => {
  const api = await makeApi(request)
  const project = await api.createProject({ name: uniq('决策阅读区') })
  let issueId: string | undefined
  try {
    await api.ensureProjectModule(project.id)
    const issue = await api.createTask({ title: uniq('澄清问题'), projectId: project.id, moduleCode: 'TASK' })
    issueId = issue.id
    const question = uniq('选择校验方式')
    const response = await api.raw('POST', '/decisions/proposals', {
      kind: 'clarify',
      projectId: project.id,
      issueId,
      title: question,
      proposerType: 'human',
      proposerId: (await api.me()).id,
      payload: {
        question,
        choices: [
          { key: 'a', label: '分步校验' },
          { key: 'b', label: '合并校验' },
        ],
      },
    })
    expect(response.status).toBe(201)
    const id = (response.body as { data: { id: string } }).data.id
    const path = '/app/notifications?decision=clarify:' + id
    const payloads: Array<{ answer: string; expectedFingerprint: string }> = []
    await page.route('**/decisions/proposals/' + id + '/resolve', async (route) => {
      payloads.push(route.request().postDataJSON())
      if (payloads.length === 1)
        return route.fulfill({
          status: 409,
          json: { success: false, code: 'FINGERPRINT_CHANGED', description: '测试冲突' },
        })
      return route.continue()
    })
    await page.goto(path)
    const reader = page.locator('.ordo-reader')
    await expect(reader.getByRole('heading')).toHaveText(question)
    const submit = reader.locator('[data-ai-action="decision.answer"]')
    await expect(submit).toBeDisabled()
    await reader.getByRole('radio').nth(1).click()
    await submit.click()
    await expect(reader.getByRole('alert')).toContainText('内容已变更')
    await expect(page.locator('[data-decision-receipt]')).toHaveCount(0)
    await expect(reader.getByRole('radio').nth(1)).toHaveAttribute('aria-checked', 'true')
    await page.reload()
    await reader.getByRole('radio').nth(1).click()
    await submit.click()
    await expect(page.locator('[data-decision-receipt]')).toBeVisible()
    expect(payloads).toHaveLength(2)
    expect(payloads[1]).toMatchObject({ answer: 'b', expectedFingerprint: expect.any(String) })
    await page.goto(path)
    await expect(page.getByText('这条决策已不在待办列表中')).toBeVisible()
    await expect(submit).toHaveCount(0)
  } finally {
    if (issueId) await api.deleteTask(issueId)
    await api.archiveProject(project.id)
  }
})

test('RV02 高危审阅、稍后与恢复不触发真实审批，移动端先显示列表', async ({ page }) => {
  const d = {
    id: 'approval:review-test',
    kind: 'approval',
    sourceId: 'review-test',
    title: '确认测试环境',
    riskLevel: 'high_risk',
    status: 'pending',
    urgency: 'blocking',
    proposer: { type: 'system' },
    detail: '仅检查隔离环境',
    createdAt: new Date().toISOString(),
    payload: { actionType: 'terminal_exec', executionRun: { goal: '回归测试' } },
  }
  let resolutions = 0
  await page.route('**/decisions/pending*', (route) =>
    route.fulfill({
      json: { success: true, status: 200, data: { items: [d], total: 1, blocking: 1, advisory: 0 } },
    }),
  )
  await page.route('**/execution/approvals/*/resolve', (route) => {
    resolutions++
    return route.abort()
  })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/app/notifications')
  const option = page.getByRole('option', { name: /确认测试环境/ })
  await expect(option).toBeVisible()
  await expect(page.locator('.ordo-reader')).toHaveCount(0)
  await option.click()
  const approve = page.locator('[data-ai-action="decision.accept"]')
  await expect(approve).toBeDisabled()
  await page.keyboard.press('1')
  await page.getByRole('button', { name: '查看证据' }).click()
  await expect(approve).toBeDisabled()
  await expect(approve).toBeEnabled({ timeout: 6000 })
  await page.getByRole('button', { name: '稍后提醒' }).click()
  await page.getByText('1 小时后', { exact: true }).click()
  await expect(option).toHaveCount(0)
  await page.reload()
  await page.locator('.ui-ib-seg').getByRole('button', { name: /稍后/ }).click()
  await option.click()
  await page.getByRole('button', { name: '恢复到收件箱' }).click()
  await page.locator('.ui-ib-seg').getByRole('button', { name: /重要/ }).click()
  await expect(option).toBeVisible()
  expect(resolutions).toBe(0)
})

test('RV03 执行记录以真实时间窗定位，失败与重试可互查，缺费用不补零', async ({ page }) => {
  const first = {
    id: 'run-a',
    goal: '验证导出',
    status: 'failed',
    subjectId: 'agent',
    projectId: 'project',
    startedAt: '2026-12-26T10:00:00Z',
    completedAt: '2026-12-26T10:05:00Z',
    totalTokens: null,
    totalCost: null,
    errorDetail: { message: '校验异常' },
  }
  const second = {
    ...first,
    id: 'run-b',
    goal: '重试导出',
    status: 'completed',
    retryOfId: first.id,
    startedAt: '2026-12-26T10:10:00Z',
    completedAt: '2026-12-26T10:14:00Z',
    totalTokens: 48,
    totalCost: 0,
    errorDetail: null,
  }
  const runs = [second, first]
  await page.route('**/execution/runs**', async (route) => {
    const id = new URL(route.request().url()).pathname.split('/').at(-1)
    const row = runs.find((r) => r.id === id)
    const data = row
      ? {
          ...row,
          steps: [
            {
              id: 'step',
              stepType: 'result',
              sequence: 1,
              status: row.status,
              name: '检查结果',
              startedAt: row.startedAt,
              completedAt: row.completedAt,
            },
          ],
          artifacts: [],
        }
      : { runs, total: 2 }
    return route.fulfill({ json: { success: true, status: 200, data } })
  })
  await page.goto('/app/executions')
  const rows = page.locator('.ui-aex-row__main')
  await expect(rows).toHaveCount(2)
  const a = await rows.first().boundingBox(),
    b = await rows.last().boundingBox()
  expect(a!.y + a!.height).toBeLessThanOrEqual(b!.y)
  await expect(rows.first()).toContainText('$0.00')
  await expect(rows.last().locator('.ordo-run-numbers')).toHaveText('——')
  await rows.last().click()
  await expect(page.locator('.ordo-trace')).toContainText('校验异常')
  await page.getByRole('button', { name: /查看重试记录/ }).click()
  await page.getByRole('button', { name: '查看原执行' }).click()
  await expect(page.locator('[data-step]')).toContainText('检查结果')
  await page.reload()
  await expect(page.locator('.ordo-trace')).toContainText('校验异常')
})
