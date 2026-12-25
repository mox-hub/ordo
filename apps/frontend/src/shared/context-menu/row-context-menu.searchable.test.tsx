/**
 * 行右键菜单子菜单测试（aui ContextMenu 模型，2026-12-26 批 4 重写）：
 * - 构建器层：标签/负责人 元数据项以 submenu 携带候选项，当前值映射为 checked（替代旧 searchable/searchText；
 *   aui 子菜单无内置搜索框为已登记能力缺口，键入字母 type-ahead 兜底）
 * - 渲染层：右键打开菜单，子菜单展开后候选渲染，点选候选项触发 onSelect 并收口
 */
import { describe, expect, it, vi, beforeAll } from 'vitest';
import { render, fireEvent, screen } from '@testing-library/react';
import { buildTaskRowMenu, type TaskRowMenuOptions } from './row-context-menu';
import { ContextMenu } from '@/components/aui/context-menu';
import type { Task } from '@/modules/issue/api/issue-api';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string, fallback?: unknown) => (typeof fallback === 'string' ? fallback : key) }),
}));

function makeTask(issueTagIds: string[] = []): Task {
  return {
    id: 't1',
    title: '示例任务',
    status: 'todo',
    priority: 'medium',
    type: 'task',
    issueTags: issueTagIds.map((id) => ({ tag: { id } })),
  } as unknown as Task;
}

function makeOpts(over: Partial<TaskRowMenuOptions> = {}): TaskRowMenuOptions {
  return {
    task: makeTask(),
    ...over,
  };
}

describe('buildTaskRowMenu 子菜单模型（aui ContextMenuItem）', () => {
  it('标签元数据项以 submenu 携带候选，选中项 checked=true', () => {
    const tags = [
      { id: 'g1', name: 'gui' },
      { id: 'g2', name: 'api' },
    ];
    const menu = buildTaskRowMenu(makeOpts({ task: makeTask(['g1']), tags }));
    const tagsMenu = menu.find((item) => item.label === '标签');
    expect(tagsMenu?.submenu).toBeTruthy();
    expect(tagsMenu?.submenu?.find((it) => it.label === 'gui')?.checked).toBe(true);
    expect(tagsMenu?.submenu?.find((it) => it.label === 'api')?.checked).toBe(false);
  });

  it('负责人候选全量进子菜单（旧 searchable 阈值语义已退役，候选不再被搜索框截断）', () => {
    const assignees = Array.from({ length: 9 }, (_, i) => ({
      id: `m${i}`,
      displayName: `成员${i}`,
      userId: `u${i}`,
    }));
    const menu = buildTaskRowMenu(makeOpts({ assignees }));
    const assigneeMenu = menu.find((item) => item.label === '负责人');
    // 9 候选 + 「未分配」
    expect(assigneeMenu?.submenu?.length).toBe(assignees.length + 1);
    expect(assigneeMenu?.submenu?.every((it) => typeof it.onSelect === 'function')).toBe(true);
  });

  it('分隔线语义平移：元数据组后与固定项后各一条（divider 挂在后一项上）', () => {
    const menu = buildTaskRowMenu(makeOpts({}));
    expect(menu.find((item) => item.label === '固定')?.divider).toBe(true);
    expect(menu.find((item) => item.label === '复制链接')?.divider).toBe(true);
    expect(menu.find((item) => item.label === '删除任务')?.danger).toBe(true);
  });
});

describe('ContextMenu 子菜单渲染与点选（aui）', () => {
  beforeAll(() => {
    if (!globalThis.PointerEvent) {
      // minimal PointerEvent polyfill：弹层指针事件依赖
      class PointerEventPolyfill extends MouseEvent {
        constructor(type: string, params: PointerEventInit = {}) {
          super(type, params);
        }
      }
      (globalThis as Record<string, unknown>).PointerEvent = PointerEventPolyfill;
    }
  });

  const tags = Array.from({ length: 10 }, (_, i) => ({ id: `g${i}`, name: `标签${i}` }));

  function renderMenu(onUpdate: TaskRowMenuOptions['onUpdate']) {
    const menu = buildTaskRowMenu(makeOpts({ tags, onUpdate }));
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return render(
      <QueryClientProvider client={queryClient}>
        <ContextMenu items={menu} aria-label="操作菜单">
          <div data-testid="row">行内容</div>
        </ContextMenu>
      </QueryClientProvider>,
    );
  }

  it('右键打开菜单，键盘展开标签子菜单后候选全量渲染，点选触发 onSelect', async () => {
    const onUpdate = vi.fn();
    renderMenu(onUpdate);
    fireEvent.contextMenu(screen.getByTestId('row'));
    // 一级菜单：标签子菜单触发项可见
    const tagsTrigger = await screen.findByText('标签');
    expect(tagsTrigger).toBeTruthy();
    // 键盘展开子菜单：焦点落到触发行（menuitem div）+ ArrowRight（aui MenuLevel 键盘语义）
    const triggerRow = tagsTrigger.closest('[role="menuitem"]') as HTMLElement;
    expect(triggerRow?.getAttribute('aria-haspopup')).toBe('menu');
    triggerRow.focus();
    fireEvent.keyDown(triggerRow, { key: 'ArrowRight' });
    // 全量候选渲染（10 个标签 + 触发项）
    await screen.findByText('标签0');
    expect(screen.getByText('标签9')).toBeTruthy();
    // 点选候选：onSelect → onUpdate 收到切换后的标签集合（当前无标签 → 只加 g3）
    fireEvent.click(screen.getByText('标签3'));
    expect(onUpdate).toHaveBeenCalledWith({ tags: ['g3'] });
  });
});
