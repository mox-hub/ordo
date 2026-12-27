import { test, expect } from '@playwright/test';
import { makeApi, uniq } from './helpers/api';

test('KB01 真实跨列拖动、刷新、拒绝回退、键盘打开详情', async ({ page, request }) => {
  const api = await makeApi(request);
  const project = await api.createProject({ name: uniq('看板写入') });
  const item = await api.createTask({ projectId: project.id, title: uniq('移动卡片'), status: 'todo' });
  const anchor = await api.createTask({
    projectId: project.id,
    title: uniq('活动卡片'),
    status: 'in_progress',
  });
  try {
    await page.goto('/app/issues?view=board');
    const card = page.locator('[data-card="' + item.id + '"]');
    const target = page.locator('[data-card="' + anchor.id + '"]');
    const inColumn = (id: string) =>
      page.locator('[data-board-column-id="' + id + '"] [data-card="' + item.id + '"]');
    await expect(inColumn('todo')).toBeVisible();
    async function drag() {
      await card.scrollIntoViewIfNeeded();
      const a = await card.boundingBox(),
        b = await target.boundingBox();
      if (!a || !b) throw new Error('缺少看板卡片');
      await page.mouse.move(a.x + a.width / 2, a.y + 34);
      await page.mouse.down();
      await page.mouse.move(a.x + a.width / 2 + 10, a.y + 34, { steps: 4 });
      await page.mouse.move(b.x + b.width / 2, b.y + 34, { steps: 18 });
      await page.mouse.up();
    }
    const url = '**/_api/issues/' + item.id;
    await page.route(url, (r) =>
      r.request().method() === 'PATCH'
        ? r.fulfill({
            status: 409,
            json: { status: 409, success: false, description: '当前状态不允许变更' },
          })
        : r.continue(),
    );
    const refused = page.waitForResponse(
      (r) => r.url().endsWith('/issues/' + item.id) && r.status() === 409,
    );
    await drag();
    await refused;
    await expect(inColumn('todo')).toBeVisible();
    expect((await api.getTask(item.id)).status).toBe('todo');
    await page.unroute(url);
    await drag();
    await expect(inColumn('in_progress')).toBeVisible();
    await page.reload();
    await expect(inColumn('in_progress')).toBeVisible();
    expect((await api.getTask(item.id)).status).toBe('in_progress');
    await card.locator('xpath=ancestor::*[@role="button"][1]').press('Enter');
    await expect(page).toHaveURL(new RegExp('/app/issues/' + item.id + '$'));
    await page.goBack();
    await expect(inColumn('in_progress')).toBeVisible();
  } finally {
    await api.deleteTask(item.id);
    await api.deleteTask(anchor.id);
    await api.archiveProject(project.id);
  }
});

test('KB02 缺陷详情显示复现信息，切换前未到期的修改保存到原工单', async ({ page, request }) => {
  const api = await makeApi(request);
  const p = await api.createProject({ name: uniq('复现项目') });
  const title = uniq('复现缺陷');
  const sample = {
    title,
    type: 'bug' as const,
    projectId: p.id,
    description: '付款返回时没有更新状态',
    severity: 'critical',
    bugStepsToReproduce: '打开订单后提交支付',
    bugActualResult: '仍为待付款',
    bugExpectedResult: '显示已付款',
    bugEnvironment: '移动浏览器',
  };
  const item = await api.createTask(sample);
  try {
    await page.goto('/app/bugs?view=board&group=severity');
    await page.locator('[data-card="' + item.id + '"]').click();
    await expect(page.getByText(sample.bugStepsToReproduce, { exact: true })).toBeVisible();
    await expect(page.getByText(sample.bugExpectedResult, { exact: true })).toBeVisible();
    await expect(page.getByText(sample.bugActualResult, { exact: true })).toBeVisible();
    const edited = uniq('修订标题');
    await page.locator('textarea.ui-kbn-issue__title').fill(edited);
    await page.goBack();
    await expect.poll(async () => (await api.getTask(item.id)).title).toBe(edited);
    await expect(page.locator('[data-card="' + item.id + '"]')).toContainText(edited);
    expect(new URL(page.url()).searchParams.get('view')).toBe('board');
  } finally {
    await api.deleteTask(item.id);
    await api.archiveProject(p.id);
  }
});

test('KB03 609 行保留可见性和键盘流，已保存视图可切换', async ({ page }) => {
  const names = Array.from({ length: 609 }, (_, i) => ({
    id: 'demo-' + i,
    title: '验收项 ' + (i + 1),
    description: '列表性能回归',
    status: 'todo',
    priority: 'medium',
    createdAt: '2026-12-01T08:00:00Z',
    updatedAt: '2026-12-01T08:00:00Z',
  }));
  await page.route('**/_api/issues/all?*', (route) =>
    route.fulfill({
      json: {
        status: 200,
        success: true,
        data: { data: names, meta: { page: 1, pageSize: 1000, total: 609, totalPages: 1 } },
      },
    }),
  );
  await page.addInitScript(() => {
    localStorage.setItem(
      'toolbar-views:tasks-page',
      JSON.stringify([
        { id: 'all', name: '全部', builtIn: true, snapshot: { viewMode: 'list', groupBy: 'project' } },
        {
          id: 'saved',
          name: '回归筛选',
          snapshot: { viewMode: 'list', groupBy: 'status', search: '验收项 609' },
        },
      ]),
    );
  });
  await page.goto('/app/issues');
  await expect(page.locator('[data-row-id]')).toHaveCount(609);
  const first = page.locator('[data-row-trigger]').first();
  await first.focus();
  await first.press('ArrowDown');
  await expect(page.locator('[data-row-trigger]').nth(1)).toBeFocused();
  await page.getByRole('button', { name: '视图与筛选' }).click();
  await page.getByText('回归筛选', { exact: true }).click();
  await expect(page.locator('[data-row-id]')).toHaveCount(1);
  await expect(page.locator('[data-row-id]')).toContainText('验收项 609');
});

test('KB04 列底的鼠标操作不被自动 Dock 截获', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const data = Array.from({ length: 18 }, (_, i) => ({
    id: 'edge-' + i,
    title: '拖拽命中 ' + i,
    status: 'in_progress',
    priority: 'medium',
    createdAt: '2026-12-01T08:00:00Z',
    updatedAt: '2026-12-01T08:00:00Z',
  }));
  await page.route('**/_api/issues/all?*', (route) =>
    route.fulfill({
      json: {
        status: 200,
        success: true,
        data: { data, meta: { page: 1, pageSize: 1000, total: data.length, totalPages: 1 } },
      },
    }),
  );
  await page.goto('/app/issues?view=board');
  await page.locator('[data-card]').first().waitFor();
  const dock = page.locator('[data-dock-visible]').first();
  await page.mouse.move(640, 685);
  await expect(page.locator('[data-board-column-body]:hover')).toHaveCount(1);
  await expect(dock).toHaveAttribute('data-dock-visible', 'false');
  await page.mouse.move(640, 718);
  await expect(dock).toHaveAttribute('data-dock-visible', 'true');
});
