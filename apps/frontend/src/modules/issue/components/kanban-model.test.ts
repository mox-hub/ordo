import { describe, expect, it } from 'vitest';
import { boardFields, buildColumns, groupKey, groupingFrom, viewFrom } from './kanban-model';
import type { Task } from '../api/issue-api';

const label = (key: string) => key;
const issue = (status: string, id = 'sample') =>
  ({ id, title: '长标题'.repeat(70), status, priority: 'high' }) as Task;

describe('工单看板的列与写回', () => {
  it('保留实际出现的非标准状态、阻塞与待规划，600+ 张不截断', () => {
    const items = Array.from({ length: 609 }, (_, i) =>
      issue(['backlog', 'todo', 'blocked', 'custom', 'done'][i % 5], String(i)),
    );
    const columns = buildColumns(
      items,
      'status',
      [],
      [{ key: 'custom', name: '待复测', order: 55 }],
      label,
      false,
    );
    expect(columns).toHaveLength(5);
    expect(columns.find((c) => c.id === 'custom')?.title).toBe('待复测');
    const ids = new Set(columns.map((c) => c.id));
    expect(items.filter((i) => ids.has(groupKey(i, 'status')))).toHaveLength(609);
  });
  it('无项目和项目名称未加载时仍显示工单，按项目分组不伪造迁移', () => {
    const rows = [issue('todo'), { ...issue('todo', 'second'), projectId: 'unloaded' }];
    expect(buildColumns(rows, 'project', [], [], label, true).map((c) => c.id)).toEqual([
      'none',
      'unloaded',
    ]);
    expect(boardFields('project', 'other')).toBeUndefined();
  });
  it('落列字段独立，缺少严重度和筛选采用相同回退', () => {
    expect(groupKey(issue('todo'), 'severity')).toBe('high');
    expect(boardFields('severity', 'critical')).toEqual({ severity: 'critical' });
    expect(boardFields('severity', 'unknown')).toBeUndefined();
    expect(boardFields('status', 'in_progress')).toEqual({ status: 'in_progress' });
  });
  it('支持直接打开看板和恢复分组，拒绝非法参数', () => {
    expect(viewFrom('board')).toBe('board');
    expect(viewFrom('x')).toBe('list');
    expect(groupingFrom('severity', 'status')).toBe('severity');
    expect(groupingFrom('x', 'project')).toBe('project');
  });
});
