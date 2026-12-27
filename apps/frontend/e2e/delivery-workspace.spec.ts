import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { makeApi, uniq } from './helpers/api'

test('DL01 中文上传、新旧版本、实际下载与刷新', async ({ page, request }) => {
  const api = await makeApi(request)
  const project = await api.createProject({ name: uniq('版本校验') })
  const name = uniq('复测清单') + '.md'
  let id = ''
  try {
    await page.goto('/app/artifacts?projectId=' + project.id)
    await page.locator('[data-ai-action="artifact.artifact-list.upload.click"]').click()
    const dialog = page.getByRole('dialog').last()
    const response = page.waitForResponse(
      (r) => r.url().includes('/artifacts/upload') && r.request().method() === 'POST',
    )
    await dialog
      .locator('input[type=file]')
      .setInputFiles({ name, mimeType: 'text/markdown', buffer: Buffer.from('# 首版内容') })
    const result = await response
    expect(result.ok()).toBe(true)
    const payload = (await result.json()).data
    id = payload.id
    expect(payload.name).toBe(name)
    expect(payload.projectId).toBe(project.id)
    await dialog.getByRole('button', { name: '完成' }).click()
    await page.getByText(name, { exact: true }).click()
    const preview = page.locator('.p4-preview')
    await expect(preview).toContainText('首版内容')
    await page
      .locator('input[type=file]')
      .setInputFiles({ name, mimeType: 'text/markdown', buffer: Buffer.from('# 最新版本') })
    await expect(preview).toContainText('最新版本')
    await page.getByRole('button', { name: '查看版本 1', exact: true }).click()
    await expect(preview).toContainText('首版内容')
    await page.reload()
    await expect(preview).toContainText('首版内容')
    const dl = page.waitForEvent('download')
    await page.locator('[data-ai-action="artifact.artifact-detail.download.click"]').click()
    const downloaded = await dl
    expect(downloaded.suggestedFilename()).toBe(name)
    expect(await readFile(await downloaded.path(), 'utf8')).toBe('# 首版内容')
    await page.getByRole('button', { name: '查看版本 2' }).click()
    await expect(preview).toContainText('最新版本')
    await page.getByRole('main').getByRole('link', { name: '产物', exact: true }).click()
    await expect(page).toHaveURL(new RegExp('artifacts.*projectId=' + project.id))
    await page.goto('/app/artifacts/' + id + '?version=99')
    await expect(page.getByText('找不到该版本')).toBeVisible()
    await expect(page.locator('[data-ai-action="artifact.artifact-detail.download.click"]')).toBeDisabled()
  } finally {
    if (id) await api.raw('DELETE', '/artifacts/' + id)
    await api.archiveProject(project.id)
  }
})

test('DL02 项目筛选、来源与翻页保持服务端参数，窄屏布局可切换', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  const seen: string[] = []
  await page.route('**/_api/artifacts?*', (route) => {
    const url = new URL(route.request().url())
    const pageNumber = Number(url.searchParams.get('page'))
    seen.push(url.search)
    const data = Array.from({ length: pageNumber === 1 ? 20 : 1 }, (_, i) => ({
      id: 'test-' + i,
      kind: 'execution',
      name: '记录-' + pageNumber + '-' + i + '.txt',
      versionsCount: 1,
      updatedAt: '2026-01-01',
      projectId: 'p1',
    }))
    return route.fulfill({
      json: {
        success: true,
        status: 200,
        data: { data, meta: { page: pageNumber, pageSize: 20, total: 21, totalPages: 2 } },
      },
    })
  })
  await page.goto('/app/artifacts?projectId=p1')
  await page.getByRole('radio', { name: '执行产物' }).click()
  await page.getByRole('button', { name: '下一页' }).click()
  await expect(page.getByText('记录-2-0.txt', { exact: true })).toBeVisible()
  for (const piece of ['projectId=p1', 'page=2', 'kind=execution']) expect(seen.at(-1)).toContain(piece)
  await page.getByRole('radio', { name: '列表' }).click()
  await expect(page.locator('[data-row-id]')).toHaveCount(1)
  await page.getByRole('radio', { name: '表格' }).click()
  await expect(page.getByText('记录-2-0.txt', { exact: true }).first()).toBeVisible()
  await page.getByRole('radio', { name: '上传', exact: true }).click()
  await expect.poll(() => seen.at(-1)).toContain('page=1')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
})

test('DL03 仓库的详情与设置只读，提交和文件树可查', async ({ page }) => {
  const repo = {
    id: 'repo-read-only',
    projectId: 'p1',
    name: 'mobile-sandbox',
    localPath: 'sample/checkout',
    defaultBranch: 'main',
    provider: 'local',
    project: { id: 'p1', name: '支付' },
  }
  const writes: string[] = []
  const file = { path: 'src/pay.ts', additions: 4, deletions: 2, changes: 6, status: 'modified' }
  const commit = {
    id: 'a',
    hash: 'a'.repeat(40),
    authorName: '林安',
    authorDate: '2026-12-20T12:00:00Z',
    message: 'fix: 修复回调',
    files: [file],
  }
  let commits = 0
  await page.route('**/_api/git/repos**', (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    if (request.method() !== 'GET') {
      writes.push(request.method())
      return route.abort()
    }
    if (path.endsWith('/commits')) commits++
    const data = path.endsWith('/repos')
      ? [repo]
      : path.endsWith('/commits')
        ? { items: [commit], total: 1, page: 1, pageSize: 30 }
        : path.endsWith('/branches')
          ? { local: [{ name: 'main', current: true }], remote: [], current: 'main' }
          : path.includes('/diff/')
            ? { files: [file], totalChanges: 6, totalAdditions: 4, totalDeletions: 2 }
            : path.endsWith('/status')
              ? { clean: false, currentBranch: 'main', ahead: 0, behind: 0 }
              : repo
    return route.fulfill({ json: { status: 200, success: true, data } })
  })
  await page.goto('/app/repositories/' + repo.id)
  await expect(page.locator('.ui-cmtc')).toContainText('修复回调')
  await expect(page.getByRole('tree').first()).toContainText('pay.ts')
  expect(commits).toBe(1)
  await page.getByRole('radio', { name: /变更/ }).click()
  await expect(page.getByRole('tree')).toHaveCount(2)
  await page
    .getByRole('treeitem', { name: /pay.ts/ })
    .last()
    .click()
  await expect(page.getByText('src/pay.ts', { exact: true }).last()).toBeVisible()
  await page.getByRole('button', { name: '仓库设置' }).click()
  await expect(page.getByText('只读', { exact: true })).toBeVisible()
  await expect(page.getByText('sample/checkout')).toBeVisible()
  await expect(page.getByRole('button', { name: /保存|解除绑定/ })).toHaveCount(0)
  await expect(page.locator('main input,main textarea')).toHaveCount(0)
  expect(writes).toEqual([])
})
