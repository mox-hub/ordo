import { test, expect } from '@playwright/test';
import { makeApi, uniq } from './helpers/api';
import { rowByTitle } from './helpers/ui';

/** 真实项目与工单，只有拒绝路径拦截单个详情请求。 */
test.describe('GAP-T-77 平铺工作区', () => {
  test('FL01 单层导航、选中项、深链、详情返回与焦点', async ({ page, request }) => {
    const api = await makeApi(request);
    const p = await api.createProject({ name: uniq('预览项目') });
    const marker = uniq('验收资料');
    const item = await api.createTask({
      projectId: p.id,
      title: marker,
      description: '检查真实工单预览',
      status: 'todo',
    });
    try {
      await page.goto('/app/issues?q=' + encodeURIComponent(marker));
      const row = rowByTitle(page, marker);
      const preview = page.getByRole('complementary', { name: '工单预览' });
      await expect(page.locator('.ui-as-app[data-layout=flat]')).toHaveCount(1);
      await expect(preview).toHaveCount(0);
      await row.getByText(marker, { exact: true }).click();
      await expect(preview.getByText('检查真实工单预览')).toBeVisible();
      await expect(page).toHaveURL(new RegExp('preview=' + item.id));
      await page.reload();
      await expect(preview.getByRole('heading', { name: marker })).toBeVisible();
      await preview.getByRole('link', { name: '打开完整详情' }).click();
      await expect(page).toHaveURL(new RegExp('/app/issues/' + item.id + '$'));
      await expect(page.locator('textarea').first()).toBeVisible();
      await page.goBack();
      await expect(preview.getByText('检查真实工单预览')).toBeVisible();
      expect(new URL(page.url()).searchParams.get('q')).toBe(marker);
      await preview.getByRole('button', { name: '关闭工单预览' }).focus();
      await page.keyboard.press('Escape');
      await expect(preview).toHaveCount(0);
      await expect(row.locator('[data-row-trigger]')).toBeFocused();
    } finally {
      await api.deleteTask(item.id);
      await api.archiveProject(p.id);
    }
  });

  test('FL02 未授权详情不保留前一项，重试可恢复', async ({ page, request }) => {
    const api = await makeApi(request);
    const p = await api.createProject({ name: uniq('拒绝测试') });
    const first = await api.createTask({
      projectId: p.id,
      title: uniq('第一项'),
      description: '上一项的私有内容',
    });
    const second = await api.createTask({
      projectId: p.id,
      title: uniq('第二项'),
      description: '第二项的真实内容',
    });
    try {
      await page.goto('/app/issues?preview=' + first.id);
      const panel = page.getByRole('complementary', { name: '工单预览' });
      await expect(panel.getByText('上一项的私有内容')).toBeVisible();
      const route = '**/_api/issues/' + second.id;
      await page.route(route, (request) =>
        request.fulfill({
          status: 403,
          json: { status: 403, success: false, description: 'Forbidden' },
        }),
      );
      await rowByTitle(page, second.title).getByText(second.title, { exact: true }).click();
      await expect(panel.getByRole('alert')).toBeVisible();
      await expect(panel.getByText('上一项的私有内容')).toHaveCount(0);
      await page.unroute(route);
      await panel.getByRole('button', { name: '重试' }).click();
      await expect(panel.getByText('第二项的真实内容')).toBeVisible();
    } finally {
      await api.deleteTask(first.id);
      await api.deleteTask(second.id);
      await api.archiveProject(p.id);
    }
  });

  test('FL03 窄屏抽屉与多选，关闭后主区可用', async ({ page, request }) => {
    const api = await makeApi(request);
    const p = await api.createProject({ name: uniq('小屏测试') });
    const item = await api.createTask({ projectId: p.id, title: uniq('长标题工单').repeat(5) });
    try {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto('/app/issues');
      const row = rowByTitle(page, item.title);
      await row.getByRole('checkbox').click();
      await expect(row.getByRole('checkbox')).toBeChecked();
      await expect(page.locator('.ui-as-panel')).toHaveCount(0);
      await row.getByRole('checkbox').click();
      await row.getByText(item.title, { exact: true }).click();
      await expect(page.locator('main.ui-as-main')).toHaveAttribute('inert', '');
      await expect(page.getByRole('heading', { name: item.title })).toBeVisible();
      await page.getByRole('button', { name: '关闭工单预览' }).click();
      await expect(page.locator('main.ui-as-main')).not.toHaveAttribute('inert', '');
      await page.locator('.ui-as-side-open').click();
      await expect(page.getByRole('link', { name: '收件箱' })).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.locator('.ui-as-side-open')).toBeFocused();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    } finally {
      await api.deleteTask(item.id);
      await api.archiveProject(p.id);
    }
  });
});
