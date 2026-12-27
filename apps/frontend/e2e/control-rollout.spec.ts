import { test, expect, type Page, type Route } from '@playwright/test';
import { makeApi, uniq } from './helpers/api';

const ok = (route: Route, data: unknown) => route.fulfill({ json: { status: 200, success: true, data } });
const failed = (route: Route) =>
  route.fulfill({
    status: 409,
    json: { success: false, status: 409, error: { code: 'CONFLICT', message: '记录已更新，请重新核对' } },
  });
const grid = (page: Page) => page.locator('.o-dtc').first();
const row = (page: Page, id: string) => grid(page).locator('tbody tr[data-o-dtc-row="' + id + '"]');
async function open(page: Page, path: string) {
  await page.goto('/app/' + path);
  await page.getByRole('main').getByRole('radio', { name: '表格', exact: true }).first().click();
  await expect(grid(page)).toBeVisible();
}
async function mobile(page: Page) {
  await page.setViewportSize({ width: 375, height: 840 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  const table = grid(page);
  const visible = table.locator('th:visible');
  const before = await visible.count();
  expect(before).toBeGreaterThan(1);
  await table.getByRole('button', { name: '全部列' }).click();
  expect(await visible.count()).toBeGreaterThan(before);
  await table.getByRole('button', { name: '精简列' }).click();
  await expect(visible).toHaveCount(before);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  await page.setViewportSize({ width: 1440, height: 940 });
}
test('CT09 缺陷严重度与项目里程碑分别写回，编辑不打开详情', async ({ page, request }) => {
  const api = await makeApi(request);
  const p = await api.createProject({ name: uniq('控件回归') });
  const ids: string[] = [];
  try {
    const bug = await api.createTask({
      title: uniq('连点退款'),
      type: 'bug',
      severity: 'low',
      priority: 'low',
      moduleCode: 'TASK',
      projectId: p.id,
    });
    ids.push(bug.id);
    const task = await api.createTask({ title: uniq('查账'), projectId: p.id });
    ids.push(task.id);
    const ms = await api.createMilestone(p.id, { name: uniq('验收批次') });
    await open(page, 'bugs');
    const target = row(page, bug.id);
    await target.getByRole('button', { name: /^严重度/ }).press('Enter');
    await page.getByRole('menu').getByText('高', { exact: true }).click();
    await expect.poll(() => api.getTask(bug.id)).toMatchObject({ severity: 'high', priority: 'low' });
    await expect(target.getByRole('button', { name: /^严重度/ })).toContainText('高');
    await expect(page).toHaveURL(/\/app\/bugs(?:\?|$)/);
    await mobile(page);
    await open(page, 'projects/' + p.id + '/issues');
    await row(page, task.id)
      .getByRole('button', { name: /^里程碑/ })
      .click();
    await page.getByRole('menu').getByText(ms.name, { exact: true }).click();
    await expect.poll(() => api.getTask(task.id)).toMatchObject({ milestoneId: ms.id });
    await expect(row(page, task.id)).toContainText(ms.name);
    await mobile(page);
  } finally {
    for (const id of ids) await api.deleteTask(id);
    await api.archiveProject(p.id);
  }
});
test('CT10 项目状态与负责人为就地菜单，写入后刷新仍显示新状态', async ({ page, request }) => {
  const api = await makeApi(request);
  const p = await api.createProject({ name: uniq('表格内编辑') });
  try {
    await open(page, 'projects');
    const r = row(page, p.id);
    await r.getByRole('button', { name: /^工作流状态/ }).click();
    await page.getByRole('menu').getByText('进行中', { exact: true }).click();
    await expect.poll(() => api.getProject(p.id)).toMatchObject({ workflowStatus: 'in_progress' });
    await expect(r).toContainText('进行中');
    const owner = r.getByRole('button', { name: /^负责人/ });
    await owner.press('Enter');
    await expect(page.getByRole('menu')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(owner).toBeFocused();
    await expect(page).toHaveURL(/\/app\/projects(?:\?|$)/);
    await expect(page.locator('nav[aria-label="表格分页"]')).toHaveCount(1);
    await mobile(page);
  } finally {
    await api.archiveProject(p.id);
  }
});
test('CT11 执行表按毫秒排序，行操作复用取消确认与终态限制', async ({ page }) => {
  const runs = [2, 11].map((n, i) => ({
    id: 'ct-run-' + i,
    goal: '回放 ' + n,
    status: 'completed',
    startedAt: '2026-12-01T03:00:00Z',
    completedAt: new Date(Date.parse('2026-12-01T03:00:00Z') + n * 60000).toISOString(),
    createdAt: '2026-12-01T03:00:00Z',
    totalTokens: 0,
    totalCost: 0,
  }));
  runs.push({ ...runs[0], id: 'ct-running', status: 'running', goal: '执行中', completedAt: '' });
  const writes: string[] = [];
  await page.route('**/_api/execution/runs**', (route) => {
    if (route.request().method() !== 'GET') {
      writes.push(route.request().method());
      return route.abort();
    }
    return ok(route, { runs, total: 3 });
  });
  await open(page, 'executions');
  const header = grid(page).getByRole('columnheader', { name: '时长' });
  await header.getByRole('button').click();
  if ((await header.getAttribute('aria-sort')) === 'descending') await header.getByRole('button').click();
  await expect(grid(page).locator('tbody tr').first()).toContainText('回放 2');
  const done = row(page, 'ct-run-0');
  await expect(done).toContainText('$0.00');
  await done.getByRole('button', { name: /操作/ }).click();
  await expect(page.getByRole('menu')).toBeVisible();
  await expect(page.getByRole('menu').getByText(/取消/)).toHaveCount(0);
  await page.keyboard.press('Escape');
  await row(page, 'ct-running').getByRole('button', { name: /操作/ }).click();
  await page.getByRole('menu').getByText(/取消/).click();
  await expect(page.locator('dialog[open]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  expect(writes).toEqual([]);
  await mobile(page);
});
test('CT12 发布只改草案，冲突保留输入，重试只写名称', async ({ page }) => {
  const draft = {
    id: 'ct-draft',
    projectId: 'sample',
    version: '3.0.0',
    status: 'draft',
    name: '发布草案',
    createdAt: '2026-12-15T00:00:00Z',
    updatedAt: '2026-12-15T00:00:00Z',
    scope: { issueIds: [] },
  };
  const calls: string[] = [];
  await page.route('**/_api/releases**', (route) => {
    const request = route.request();
    if (request.method() === 'GET')
      return ok(route, [
        draft,
        { ...draft, version: '2.0.0', id: 'locked', status: 'approved', name: '已审批' },
      ]);
    calls.push(request.method() + ' ' + new URL(request.url()).pathname);
    expect(request.postDataJSON()).toEqual({ name: '回归通过' });
    if (calls.length === 1) return failed(route);
    draft.name = '回归通过';
    return ok(route, draft);
  });
  await open(page, 'releases');
  await expect(row(page, 'locked').getByRole('button', { name: '编辑版本名称' })).toHaveCount(0);
  const r = row(page, draft.id),
    button = r.getByRole('button', { name: '编辑版本名称' });
  await button.press('Enter');
  await r.getByRole('textbox').fill('取消内容');
  await page.keyboard.press('Escape');
  await expect(button).toBeFocused();
  expect(calls).toHaveLength(0);
  await button.click();
  const input = r.getByRole('textbox');
  await input.fill('回归通过');
  await input.press('Enter');
  await expect(r).toContainText('记录已更新');
  await expect(input).toHaveValue('回归通过');
  await r.getByRole('button', { name: '保存版本名称' }).click();
  await expect(r).toContainText('回归通过');
  expect(calls).toEqual(['PATCH /_api/releases/ct-draft', 'PATCH /_api/releases/ct-draft']);
  await mobile(page);
});

test('CT13 验收草稿可改名，待接收行只读，状态没有直改入口', async ({ page }) => {
  const record = {
    id: 'contract-a',
    title: '验收草稿',
    issueId: 'a',
    status: 'draft',
    completionType: 'pr',
    criteria: [],
    createdAt: '2026-12-01',
    updatedAt: '2026-12-01',
  };
  const review = { ...record, id: 'contract-b', status: 'in_review', title: '待接收记录' };
  const writes: unknown[] = [];
  await page.route('**/_api/acceptance?*', (r) =>
    ok(r, { data: [record, review], meta: { page: 1, pageSize: 20, total: 2, totalPages: 1 } }),
  );
  await page.route('**/_api/acceptance/contract-*', (route) => {
    const request = route.request();
    if (request.method() !== 'GET') {
      writes.push([request.method(), request.postDataJSON()]);
      record.title = request.postDataJSON().title;
    }
    return ok(route, record);
  });
  await open(page, 'acceptance');
  await expect(grid(page).getByRole('button', { name: '编辑验收标题' })).toHaveCount(1);
  const r = row(page, record.id);
  await r.getByRole('button', { name: '编辑验收标题' }).click();
  await r.getByRole('textbox').fill('新的验收标准');
  await r.getByRole('textbox').press('Enter');
  await expect(r).toContainText('新的验收标准');
  expect(writes).toHaveLength(1);
  expect(writes[0]).toEqual(['PATCH', { title: record.title }]);
  await mobile(page);
});
test('CT14 产物按本页排序，翻页保留筛选和排序，上传件可改名', async ({ page }) => {
  const uploads = Array.from({ length: 22 }, (_, i) => ({
    id: 'file-' + i,
    kind: i === 20 ? 'execution' : 'upload',
    name: '记录' + i + '.md',
    projectId: 'p',
    sizeBytes: 22 - i,
    updatedAt: '2026-12-01T08:00:00Z',
  }));
  const writes: unknown[] = [];
  await page.route('**/_api/artifacts?*', (route) => {
    const url = new URL(route.request().url());
    const n = Number(url.searchParams.get('page') ?? 1);
    expect(url.searchParams.get('projectId')).toBe('p');
    return ok(route, {
      data: uploads.slice((n - 1) * 20, n * 20),
      meta: { page: n, total: 22, pageSize: 20, totalPages: 2 },
    });
  });
  await page.route('**/_api/artifacts/file-*', (route) => {
    const request = route.request();
    if (request.method() !== 'PUT') return route.abort();
    writes.push(request.postDataJSON());
    uploads[21].name = request.postDataJSON().name;
    return ok(route, uploads[21]);
  });
  await page.goto('/app/artifacts?view=table&projectId=p');
  const table = grid(page);
  await expect(table).toContainText('排序仅限本页');
  const header = table.getByRole('columnheader', { name: '大小' });
  await header.getByRole('button').click();
  if ((await header.getAttribute('aria-sort')) !== 'ascending') await header.getByRole('button').click();
  await table.getByRole('button', { name: '下一页' }).click();
  await expect(table.locator('tbody tr').first()).toContainText('记录21.md');
  await expect(header).toHaveAttribute('aria-sort', 'ascending');
  await expect(table.getByRole('button', { name: '编辑文件名' })).toHaveCount(1);
  await table.getByRole('button', { name: '编辑文件名' }).click();
  const input = table.getByRole('textbox');
  await input.fill('   ');
  await input.press('Enter');
  await expect(table).toContainText('请填写文件名');
  expect(writes).toHaveLength(0);
  await input.fill('校验报告.md');
  await input.press('Enter');
  await expect(table).toContainText('校验报告.md');
  expect(writes).toEqual([{ name: '校验报告.md' }]);
  await mobile(page);
});
test('CT15 发版草案关闭日历保留表单，切项目清依赖，失败保留内容且不重复写', async ({ page }) => {
  const projects = ['测试甲', '测试乙'].map((name, i) => ({ id: 'pr-' + i, name }));
  const writes: Array<Record<string, unknown>> = [];
  await page.route('**/_api/projects**', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/milestones'))
      return ok(route, [{ id: 'scheduled', name: '一月交付', targetDate: '2027-01-03T00:00:00.000Z' }]);
    return ok(route, { items: projects, total: 2, page: 1, totalPages: 1, pageSize: 20 });
  });
  await page.route('**/_api/releases**', async (route) => {
    if (route.request().method() === 'GET') return ok(route, []);
    writes.push(route.request().postDataJSON());
    await new Promise((resolve) => setTimeout(resolve, 120));
    return failed(route);
  });
  await page.goto('/app/releases');
  await page.locator('[data-ai-action="releases.list.header.create.click"]').click();
  const dialog = page.locator('dialog[open]').last();
  const select = dialog.getByRole('combobox').first();
  await select.click();
  await page.getByRole('option', { name: '测试甲' }).click();
  await dialog.getByPlaceholder('1.0.0').fill('3.2.1');
  await dialog.getByRole('combobox', { name: /所属里程碑/ }).click();
  await page.getByRole('option', { name: '一月交付' }).click();
  const day = dialog.locator('.ui-dpkc__trigger');
  await expect(day).toContainText('2027');
  await day.click();
  await expect(dialog.getByRole('grid')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('grid')).toHaveCount(0);
  await select.click();
  await page.getByRole('option', { name: '测试乙' }).click();
  await expect(day).not.toContainText('2027');
  await expect(dialog.getByRole('combobox', { name: /所属里程碑/ })).not.toContainText('一月交付');
  await dialog.getByRole('checkbox', { name: 'Android' }).press('Space');
  await dialog.locator('form').evaluate((f: HTMLFormElement) => {
    f.requestSubmit();
    f.requestSubmit();
  });
  await expect(dialog.getByRole('alert')).toContainText('未保存');
  await expect(dialog.getByPlaceholder('1.0.0')).toHaveValue('3.2.1');
  expect(writes).toHaveLength(1);
  expect(writes[0]).toMatchObject({
    projectId: 'pr-1',
    plannedAt: null,
    milestoneId: null,
    hotfixOfId: null,
    platforms: ['android'],
  });
  await dialog.getByRole('button', { name: '取消' }).click();
  await page.locator('[data-ai-action="releases.list.header.create.click"]').click();
  await expect(dialog.getByPlaceholder('1.0.0')).toHaveValue('');
  await expect(dialog.getByRole('checkbox', { name: 'Android' })).not.toBeChecked();
});
test('CT16 项目翻页后保留选择，归档前复核页外项目，有变更则拦截', async ({ page }) => {
  const projects = Array.from({ length: 21 }, (_, i) => ({
    id: 'snap-' + i,
    name: '跨页项目 ' + (i + 1),
    workflowStatus: 'planned',
    status: 'active',
    priority: 'medium',
    updatedAt: '2026-11-01',
  }));
  const actions: string[] = [];
  await page.route('**/_api/projects**', (route) => {
    const req = route.request(),
      url = new URL(req.url()),
      n = Number(url.searchParams.get('page') ?? 1);
    if (req.method() !== 'GET') {
      actions.push(req.method());
      return route.abort();
    }
    if (url.pathname.endsWith('/snap-0')) {
      actions.push('check');
      return ok(route, { ...projects[0], updatedAt: '2026-12-01' });
    }
    return ok(route, {
      items: projects.slice((n - 1) * 20, n * 20),
      page: n,
      pageSize: 20,
      total: 21,
      totalPages: 2,
    });
  });
  await open(page, 'projects');
  const table = grid(page);
  await row(page, 'snap-0').getByRole('checkbox').press('Space');
  await table.getByRole('button', { name: '下一页' }).click();
  await row(page, 'snap-20').getByRole('checkbox').press('Space');
  await expect(table).toContainText('已选 2 项');
  await table.getByRole('button', { name: '归档', exact: true }).click();
  await page.getByRole('button', { name: '归档', exact: true }).last().click();
  await expect(page.getByRole('alert')).toContainText('未执行归档');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await expect(table.locator('.o-dtc__capsule')).toHaveCount(0);
  await row(page, 'snap-20').getByRole('checkbox').press('Space');
  await expect(table).toContainText('已选 1 项');
  const q = page.getByPlaceholder('搜索项目名称', { exact: true });
  await q.fill('跨页项目');
  await expect(q).toHaveValue('跨页项目');
  await expect(row(page, 'snap-0').getByRole('checkbox')).not.toBeChecked();
  await expect(table.locator('.o-dtc__capsule')).toHaveCount(0);
  await expect(page.getByText('筛选范围已变化，已清除选择。', { exact: true }).first()).toBeAttached();
  expect(actions).toEqual(['check']);
});
