import { test, expect, type Page, type Route } from '@playwright/test';

import { makeApi, uniq } from './helpers/api';

const dialog = (page: Page) => page.locator('dialog[open]').last();
const success = (route: Route, data: unknown) =>
  route.fulfill({ json: { success: true, status: 200, data } });
const records = Array.from({ length: 62 }, (_, index) => ({
  id: 'pilot-' + index,
  shortId: 'DES-' + (index + 1),
  title: '核对工单 ' + (index + 1),
  type: 'task',
  status: 'todo',
  priority: 'medium',
  createdAt: '2026-12-27T08:00:00Z',
  updatedAt: '2026-12-27T08:00:00Z',
}));
async function openTable(page: Page) {
  await page.route('**/_api/issues/all?*', (route) =>
    success(route, {
      data: records,
      meta: { page: 1, total: records.length, pageSize: 1000, totalPages: 1 },
    }),
  );
  await page.goto('/app/issues');
  const small = (page.viewportSize()?.width ?? 1200) < 465;
  const toggle = page.getByRole('button', { name: '视图与筛选' });
  if (small) await toggle.click();
  await page.getByRole('radio', { name: '表格' }).first().click();
  if (small) await toggle.click();
  await expect(page.locator('tbody tr')).toHaveCount(50);
}
const check = (page: Page, n: number) => page.locator('tbody input[type=checkbox]').nth(n);
const next = async (page: Page) => {
  await page.getByRole('button', { name: '下一页' }).click();
  await expect(page.locator('tbody tr')).toHaveCount(12);
};
test('CT01 跨页 2+1 选择、半选、本页全选与确认写入使用相同 ID，重试只发失败项', async ({ page }) => {
  const writes: string[] = [];
  await page.route('**/_api/issues/pilot-*', (route) => {
    const req = route.request();
    if (req.method() !== 'PATCH') return route.fallback();
    const id = new URL(req.url()).pathname.split('/').pop()!;
    expect(req.postDataJSON()).toEqual({ priority: 'high' });
    writes.push(id);
    if (id === 'pilot-1' && writes.filter((v) => v === id).length === 1)
      return route.fulfill({
        status: 409,
        json: { success: false, status: 409, error: { code: 'CONFLICT', message: '记录已更新' } },
      });
    return success(route, { id });
  });
  await openTable(page);
  const header = page.getByRole('checkbox', { name: '全选本页' });
  await check(page, 0).press('Space');
  await check(page, 1).press('Space');
  await expect(header).toHaveJSProperty('indeterminate', true);
  await next(page);
  await header.press('Space');
  await expect(page.getByText('已选 14 项')).toBeVisible();
  await header.press('Space');
  await check(page, 0).press('Space');
  await expect(page.getByText('已选 3 项')).toBeVisible();
  await expect(page.getByText('本页 1 项')).toBeVisible();
  await page.getByRole('button', { name: '批量修改', exact: true }).click();
  const d = dialog(page);
  await expect(d).toContainText('批量修改 3 条工单');
  await d.locator('summary').click();
  for (const n of [1, 2, 51])
    await expect(d.locator('li').filter({ hasText: 'DES-' + n + ' ' })).toBeVisible();
  await d.getByRole('combobox', { name: /优先级/ }).click();
  await page.getByRole('option', { name: '高', exact: true }).click();
  await d.getByRole('button', { name: '应用到 3 条' }).click();
  const retry = d.getByRole('button', { name: '重试 1 条' });
  await expect(retry).toBeVisible();
  expect([...writes].sort()).toEqual(['pilot-0', 'pilot-1', 'pilot-50']);
  await expect(d).toContainText('DES-2');
  await expect(d).toContainText('记录已更新');
  await retry.click();
  await expect(d).toBeHidden();
  expect(writes).toHaveLength(4);
  expect(writes.at(-1)).toBe('pilot-1');
});
test('CT02 方向键、行内菜单和筛选范围互不抢占', async ({ page }) => {
  await openTable(page);
  const rows = page.locator('tbody tr');
  await rows.first().focus();
  await page.keyboard.press('End');
  await expect(rows.last()).toBeFocused();
  await page.keyboard.press('Home');
  await page.keyboard.press('ArrowDown');
  await expect(rows.nth(1)).toBeFocused();
  await page.keyboard.press('Space');
  await expect(check(page, 1)).toBeChecked();
  const status = rows.nth(1).getByRole('button', { name: /^状态/ }).first();
  await status.press('Enter');
  await expect(page.getByRole('menu').first()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(status).toBeFocused();
  await expect(page).toHaveURL(/\/app\/issues(?:\?|$)/);
  await page.getByRole('tab', { name: '未完成', exact: true }).click();
  await expect(page.locator('.o-dtc__capsule')).toHaveCount(0);
  await expect(check(page, 1)).not.toBeChecked();
  const title = page.getByRole('columnheader', { name: '标题' });
  await title.getByRole('button').click();
  await expect(title).toHaveAttribute('aria-sort', 'ascending');
});
test('CT03 手机精简列、全部列及长名单候选层', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 840 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  const people = Array.from({ length: 200 }, (_, n) => ({
    id: 'm' + n,
    handle: 'agent' + n,
    displayName: '成员' + n,
    type: 'human',
  }));
  await page.route('**/_api/members?*', (route) =>
    success(route, { items: people, data: people, total: people.length }),
  );
  await openTable(page);
  await expect(page.getByRole('columnheader', { name: '标题' })).toBeVisible();
  await expect(page.locator('thead th:visible')).toHaveCount(4);
  await page.getByRole('button', { name: '全部列' }).click();
  await expect(page.locator('thead th:visible')).toHaveCount(13);
  await page.getByRole('button', { name: '精简列' }).click();
  await check(page, 0).press('Space');
  await page.getByRole('button', { name: '批量修改', exact: true }).click();
  const d = dialog(page);
  const owner = d.getByRole('combobox', { name: '负责人' });
  await owner.fill('成员');
  await expect(d.getByRole('option')).toHaveCount(200);
  await owner.press('Escape');
  await expect(d).toBeVisible();
  await expect(owner).toHaveAttribute('aria-expanded', 'false');
  await owner.fill('成员199');
  const option = d.getByRole('option').first();
  await expect(option).toHaveText(/成员199/);
  await option.click();
  await expect(d.getByRole('button', { name: '应用到 1 条' })).toBeEnabled();
  await d.getByRole('button', { name: '取消' }).click();
  await expect(d).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
});
test('CT04 新建的要点、标签和四类草稿，提交内容完整', async ({ page }) => {
  const payloads: Record<string, unknown>[] = [];
  await page.route('**/_api/issues', (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    payloads.push(route.request().postDataJSON());
    return success(route, { ...records[0], id: 'pilot-created' });
  });
  await page.goto('/app/issues');
  await expect(page.getByRole('radio', { name: '列表' })).toBeVisible();
  await page.keyboard.press('n');
  const d = dialog(page);
  await d.getByPlaceholder('任务标题').fill('检查退款后的账单');
  await d.getByRole('button', { name: '添加', exact: true }).click();
  const input = d.getByRole('textbox', { name: '验收要点 1' });
  await input.fill('原路退回');
  await input.dispatchEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true });
  await expect(d.getByRole('textbox', { name: '验收要点 2' })).toHaveCount(0);
  await input.press('Enter');
  await d.getByRole('textbox', { name: '验收要点 2' }).press('Backspace');
  await expect(input).toBeFocused();
  await d.getByRole('checkbox', { name: '标记第 1 条要点完成' }).press('Space');
  const field = d.getByRole('textbox', { name: '标签', exact: true });
  await field.fill('退款，回归，退款，');
  await expect(d.getByRole('button', { name: '移除 退款' })).toHaveCount(1);
  await page.keyboard.press('Control+2');
  await expect(input).toHaveCount(0);
  await expect(d.getByRole('button', { name: '移除 退款' })).toHaveCount(0);
  const bug = d.getByRole('textbox', { name: /Bug 标题/ });
  const project = d.getByRole('textbox', { name: /项目名称/ });
  const milestone = d.getByRole('textbox', { name: /里程碑名称/ });
  await bug.fill('账单显示错误');
  await field.fill('缺陷专属');
  await page.keyboard.press('Control+3');
  await project.fill('支付改版');
  await page.keyboard.press('Control+4');
  await milestone.fill('灰度验收');
  await page.keyboard.press('Control+2');
  await expect(bug).toHaveValue('账单显示错误');
  await expect(d.getByRole('button', { name: '移除 缺陷专属' })).toHaveCount(1);
  await page.keyboard.press('Control+3');
  await expect(project).toHaveValue('支付改版');
  await page.keyboard.press('Control+4');
  await expect(milestone).toHaveValue('灰度验收');
  await page.keyboard.press('Control+1');
  await expect(d.getByRole('button', { name: '移除 缺陷专属' })).toHaveCount(0);
  await expect(input).toHaveValue('原路退回');
  await expect(d.getByRole('button', { name: '移除 回归' })).toHaveCount(1);
  await field.fill('移动端');
  await field.press('Control+Enter');
  await expect.poll(() => payloads.length).toBe(1);
  expect(payloads[0]).toMatchObject({
    title: '检查退款后的账单',
    tags: ['退款', '回归', '移动端'],
    todoItems: [{ content: '原路退回', completed: true }],
  });
});
test('CT05 成员创建两处下拉在失焦后仍保持，验证受控提交值', async ({ page }) => {
  await page.route('**/_api/auth/me', async (r) => {
    const response = await r.fetch(),
      json = await response.json();
    const me = json.data ?? json;
    me.roles = [{ id: 'role-test', scopeType: 'global', role: 'admin' }];
    await r.fulfill({ response, json });
  });
  await page.route('**/_api/admin/**', (r) => success(r, []));
  await page.route('**/_api/users', (r) =>
    success(r, [{ id: 'account-1', username: 'design', displayName: '设计组' }]),
  );
  let submitted: Record<string, unknown> | undefined;
  await page.route('**/_api/members', (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    submitted = route.request().postDataJSON();
    return success(route, { id: 'fixture-member', ...submitted });
  });
  await page.goto('/app/admin');
  await page.getByRole('radio', { name: '成员管理' }).click();
  await page.locator('[data-ai-action="admin.admin.header.create-member.click"]').click();
  const d = dialog(page);
  await d.getByPlaceholder('如: 张开发').fill('回归成员');
  await d.getByPlaceholder('如: zhang-dev').fill('pilot-user');
  await d.getByRole('combobox', { name: /信任等级/ }).click();
  await page.getByRole('option', { name: '观察者' }).click();
  await d.getByRole('combobox', { name: /关联账号/ }).click();
  await page.getByRole('option', { name: /设计组/ }).click();
  const rate = d.getByRole('spinbutton', { name: /日费率/ });
  await rate.fill('1500.25');
  await rate.press('Tab');
  await d.getByRole('textbox', { name: '标签', exact: true }).fill('设计，开发，设计，');
  await d.getByPlaceholder('如: 张开发').focus();
  await expect(d.getByRole('combobox', { name: /信任等级/ })).toContainText('观察者');
  await expect(d.getByRole('combobox', { name: /关联账号/ })).toContainText('设计组');
  await d.getByRole('button', { name: '创建成员', exact: true }).click();
  await expect
    .poll(() => submitted)
    .toMatchObject({ trustLevel: 1, userId: 'account-1', costRatePerDay: 150025, tags: ['设计', '开发'] });
});

test('CT06 从详情返回原行，真实批量写入优先级和成员，再从接口回读', async ({ page, request }) => {
  const api = await makeApi(request);
  const project = await api.createProject({ name: uniq('控件试点') });
  const ids: string[] = [];
  try {
    const [owner] = await api.listProjectMembers(project.id);
    expect(owner?.userId).toBeTruthy();
    const prefix = uniq('批量回读');
    for (const suffix of ['甲', '乙']) {
      const issue = await api.createTask({
        projectId: project.id,
        title: prefix + suffix,
        priority: 'low',
      });
      ids.push(issue.id);
    }
    await page.goto('/app/issues?view=table&q=' + encodeURIComponent(prefix));
    const table = page.locator('.issue-grid');
    const rows = table.locator('tbody tr');
    await expect(rows).toHaveCount(2);
    const target = table.locator('[data-o-dtc-row="' + ids[1] + '"]');
    await target.press('Enter');
    await expect(page).toHaveURL(new RegExp('/app/issues/' + ids[1]));
    await page.goBack();
    await expect(target).toBeFocused();
    await page.getByRole('button', { name: '视图与筛选' }).click();
    await page.getByRole('main').getByRole('button', { name: '显示', exact: true }).click();
    await page.getByRole('combobox', { name: '排序字段' }).click();
    await page.getByRole('option', { name: '标题', exact: true }).click();
    await expect(table.getByRole('columnheader', { name: '标题' })).toHaveAttribute(
      'aria-sort',
      /ascending|descending/,
    );
    await page.keyboard.press('Escape');
    await page.getByRole('checkbox', { name: '全选本页' }).press('Space');
    await page.getByRole('button', { name: '批量修改', exact: true }).click();
    const d = dialog(page);
    await d.getByRole('combobox', { name: '负责人' }).fill(owner.displayName);
    await d.getByRole('option').filter({ hasText: owner.displayName }).first().click();
    await d.getByRole('combobox', { name: '优先级' }).click();
    await page.getByRole('option', { name: '高', exact: true }).click();
    await d.getByRole('button', { name: '应用到 2 条' }).click();
    await expect(d).toBeHidden();
    for (const id of ids) {
      expect(await api.getTask(id)).toMatchObject({ priority: 'high', assigneeId: owner.userId });
    }
  } finally {
    for (const id of ids) await api.deleteTask(id);
    await api.archiveProject(project.id);
  }
});

test.describe('触摸输入', () => {
  test.use({ hasTouch: true, viewport: { width: 375, height: 840 } });
  test('CT07 触屏勾选与取消均不打开工单，也不发写请求', async ({ page }) => {
    const writes: string[] = [];
    page.on('request', (r) => {
      if (
        new URL(r.url()).pathname.startsWith('/_api/issues/') &&
        ['PATCH', 'POST', 'DELETE'].includes(r.method())
      )
        writes.push(r.method());
    });
    await openTable(page);
    await check(page, 0).locator('..').tap();
    await expect(check(page, 0)).toBeChecked();
    await page.getByRole('button', { name: '批量修改', exact: true }).tap();
    const d = dialog(page);
    await d.getByRole('combobox', { name: '状态' }).tap();
    await page.getByRole('option', { name: '进行中' }).tap();
    await d.getByRole('button', { name: '取消' }).tap();
    await expect(d).toBeHidden();
    await expect(check(page, 0)).not.toBeChecked();
    await expect(page).toHaveURL(/\/app\/issues(?:\?|$)/);
    expect(writes).toEqual([]);
  });
});

test('CT08 验收服务端分页跨页确认时重新核对，记录已变化则不删除', async ({ page }) => {
  const rows = records.slice(0, 21).map((r, index) => ({
    ...r,
    id: 'f102-' + index,
    title: '验收 ' + (index + 1),
    issueId: r.id,
    completionType: 'pr',
    completionEvidence: null,
    status: 'draft',
    criteria: [],
  }));
  let rechecking = false;
  const reads: string[] = [];
  const writes: string[] = [];
  await page.route('**/_api/acceptance?*', (route) => {
    const n = Number(new URL(route.request().url()).searchParams.get('page') ?? 1);
    return success(route, {
      data: rows.slice((n - 1) * 20, n * 20),
      meta: { page: n, pageSize: 20, total: 21, totalPages: 2 },
    });
  });
  await page.route('**/_api/acceptance/f102-*', (route) => {
    const request = route.request();
    const id = new URL(request.url()).pathname.split('/').pop()!;
    if (request.method() !== 'GET') {
      writes.push(id);
      return route.abort();
    }
    if (rechecking) reads.push(id);
    const row = rows.find((item) => item.id === id)!;
    return success(route, rechecking && id === 'f102-0' ? { ...row, status: 'in_review' } : row);
  });
  await page.goto('/app/acceptance');
  await page.getByText('表格', { exact: true }).first().click();
  const table = page.locator('.o-dtc');
  await table.getByRole('checkbox', { name: '选择 验收 1', exact: true }).press('Space');
  await table.getByRole('button', { name: '下一页' }).click();
  await table.getByRole('checkbox', { name: '选择 验收 21', exact: true }).press('Space');
  await expect(table.getByText('已选 2 项')).toBeVisible();
  rechecking = true;
  await table.getByRole('button', { name: '删除', exact: true }).click();
  await expect(page.getByText('确认删除选中的 2 条验收记录？')).toBeVisible();
  await page
    .getByRole('button', { name: /^(确认|确定|删除)$/ })
    .last()
    .click();
  await expect(page.getByRole('alert')).toContainText('记录已变化或无法核对，未执行删除，已清除选择。');
  expect(reads.sort()).toEqual(['f102-0', 'f102-20']);
  expect(writes).toEqual([]);
  await expect(table.getByRole('checkbox', { name: '选择 验收 21', exact: true })).not.toBeChecked();
  await expect(table.locator('.o-dtc__capsule')).toHaveCount(0);
});
