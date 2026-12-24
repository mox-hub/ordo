import { describe, expect, it, vi, beforeEach } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { DOCK_ITEM_IDS, useAppStore, type DockItemId } from '@/infrastructure/store/app-store';
import { BottomDock } from './bottom-dock';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

// jsdom 无真实帧回调：AnimatePresence mode="wait" 的 exit 永不完成。测试关注状态语义，
// 让 motion 退化为直渲染。
vi.mock('motion/react', () => ({
  AnimatePresence: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  motion: new Proxy(
    {},
    {
      get: (_target, name: string) => (props: Record<string, unknown>) => {
        const {
          whileHover: _wh,
          whileTap: _wt,
          transition: _tr,
          layout: _layout,
          initial: _initial,
          animate: _animate,
          exit: _exit,
          ...rest
        } = props;
        return React.createElement(name, rest);
      },
    },
  ),
}));

// useTheme 需 ThemeProvider；本测试只关心 Dock 行为，直接注入固定主题（意图与生效同档）
vi.mock('@/shared/theme/theme-context', () => ({
  useTheme: () => ({ mode: 'light', resolvedMode: 'light', toggleTheme: vi.fn() }),
}));

// Dock 现在只用到 useNavigate（路由由测试直接断言其未被调用）
const { navigateMock } = vi.hoisted(() => ({ navigateMock: vi.fn() }));
vi.mock('react-router-dom', () => ({ useNavigate: () => navigateMock }));

vi.mock('@/modules/notification/hooks/use-notifications', () => ({
  useUnreadNotificationsCount: () => ({ data: 0 }),
}));

// 身份 Popover 各自有独立数据源，本测试不涉及
vi.mock('./dock-user-popover', () => ({ DockUserPopover: () => <div /> }));

const DEFAULT_STORE = {
  dockItems: [...DOCK_ITEM_IDS],
  dockAlwaysVisible: false,
};

function renderDock(options?: { preview?: boolean }) {
  return render(<BottomDock preview={options?.preview} />);
}

/** Dock 当前是否浮出（根节点上的状态属性） */
function dockVisibleAttr(): string | null {
  return document.querySelector('[data-dock-root]')?.getAttribute('data-dock-visible') ?? null;
}

/**
 * 靠近区域按 Dock 的包围盒算，而 jsdom 的 getBoundingClientRect 被全局 stub 成 800×400，
 * 故这里按「视口底部居中」的真实位置改写根节点包围盒（jsdom 视口高 768）。
 */
function stubDockRect({ top = 700, left = 300, width = 200 } = {}) {
  const root = document.querySelector('[data-dock-root]') as HTMLElement;
  // 原型上的 getBoundingClientRect 是不可写数据属性，只能另定义自有属性覆盖它
  Object.defineProperty(root, 'getBoundingClientRect', {
    configurable: true,
    value: () =>
      ({
        top,
        bottom: top + 48,
        left,
        right: left + width,
        width,
        height: 48,
        x: left,
        y: top,
        toJSON: () => ({}),
      }) as DOMRect,
  });
}

function moveMouseTo(x: number, y: number) {
  fireEvent.mouseMove(document, { clientX: x, clientY: y });
}

function renderedDockItemIds(): string[] {
  return screen
    .queryAllByTestId(/^dock-item-/)
    .map((el) => el.getAttribute('data-testid') ?? '');
}

beforeEach(() => {
  useAppStore.setState({ ...DEFAULT_STORE, createDialog: { open: false, type: 'task' } });
  navigateMock.mockClear();
});

describe('BottomDock —— 新建入口（回归 CAP-A-13）', () => {
  it('点击「新建」唤起全局统一创建面板（默认 task 类型），且不再跳转工单列表页', () => {
    renderDock();
    expect(useAppStore.getState().createDialog.open).toBe(false);

    fireEvent.click(screen.getByTestId('dock-item-create'));

    expect(useAppStore.getState().createDialog).toMatchObject({ open: true, type: 'task' });
    expect(navigateMock).not.toHaveBeenCalled();
  });
});

describe('BottomDock —— 配置驱动渲染（CAP-A-13 Dock 自定义）', () => {
  it('默认渲染全部功能按钮，且顺序为 新建→搜索→通知→主题', () => {
    renderDock();
    expect(renderedDockItemIds()).toEqual(
      DOCK_ITEM_IDS.map((id: DockItemId) => `dock-item-${id}`),
    );
  });

  it('隐藏的功能按钮不渲染', () => {
    renderDock();
    act(() => {
      useAppStore.getState().setDockItemVisible('notifications', false);
    });
    expect(screen.queryByTestId('dock-item-notifications')).toBeNull();
    expect(screen.getByTestId('dock-item-create')).toBeTruthy();
  });

  it('自定义顺序按 store 中的数组顺序渲染', () => {
    useAppStore.setState({ dockItems: ['theme', 'create'] });
    renderDock();
    expect(renderedDockItemIds()).toEqual(['dock-item-theme', 'dock-item-create']);
  });
});

describe('BottomDock —— 自动隐藏与鼠标靠近浮出', () => {
  it('默认收起：胶囊淡出且不可点（但仍留在 DOM 便于键盘可达）', () => {
    renderDock();

    expect(dockVisibleAttr()).toBe('false');
    const capsule = screen.getByTestId('dock-capsule');
    expect(capsule.className).toContain('opacity-0');
    expect(capsule.className).toContain('pointer-events-none');
  });

  it('收起态根节点整体退出命中测试——透明占位条带不得拦截下方元素的首次点击', () => {
    renderDock();

    expect(dockVisibleAttr()).toBe('false');
    const root = document.querySelector('[data-dock-root]') as HTMLElement;
    expect(root.className).toContain('pointer-events-none');
  });

  it('浮出后根节点恢复可命中，Dock 按钮 hover/点击不受影响', () => {
    renderDock();
    stubDockRect();

    moveMouseTo(400, 760);
    expect(dockVisibleAttr()).toBe('true');

    const root = document.querySelector('[data-dock-root]') as HTMLElement;
    expect(root.className).not.toContain('pointer-events-none');
    expect(screen.getByTestId('dock-capsule').className).not.toContain('pointer-events-none');
  });

  it('鼠标靠近底部区域即浮出，离开后收起', () => {
    renderDock();
    stubDockRect();
    expect(dockVisibleAttr()).toBe('false');

    moveMouseTo(400, 760); // 区域内（y ∈ [668, 768]）
    expect(dockVisibleAttr()).toBe('true');

    moveMouseTo(400, 300); // 区域外（远在 Dock 上方）
    expect(dockVisibleAttr()).toBe('false');
  });

  it('鼠标停留在区域内时一直保持显示', () => {
    renderDock();
    stubDockRect();

    moveMouseTo(400, 760);
    expect(dockVisibleAttr()).toBe('true');

    // 在区域内继续移动（横向微移、纵向贴近 Dock）不收起
    moveMouseTo(340, 730);
    expect(dockVisibleAttr()).toBe('true');
    moveMouseTo(460, 712);
    expect(dockVisibleAttr()).toBe('true');
  });

  it('横向离开区域同样收起', () => {
    renderDock();
    stubDockRect();

    moveMouseTo(400, 760);
    expect(dockVisibleAttr()).toBe('true');

    moveMouseTo(900, 760); // 横向超出 Dock ± 32px 的判定范围
    expect(dockVisibleAttr()).toBe('false');
  });

  it('指针移出窗口后收起', () => {
    renderDock();
    stubDockRect();

    moveMouseTo(400, 760);
    expect(dockVisibleAttr()).toBe('true');

    fireEvent.mouseLeave(document);
    expect(dockVisibleAttr()).toBe('false');
  });

  it('开启「常驻显示」后始终可见，且不再监听靠近区域', () => {
    useAppStore.setState({ dockAlwaysVisible: true });
    renderDock();
    stubDockRect();

    expect(dockVisibleAttr()).toBe('true');
    moveMouseTo(400, 300); // 区域外移动也不影响
    expect(dockVisibleAttr()).toBe('true');
    expect(screen.getByTestId('dock-capsule').className).not.toContain('opacity-0');
  });

  it('设置页预览态始终展示完整 Dock（否则预览失去意义）', () => {
    renderDock({ preview: true });
    stubDockRect();

    expect(dockVisibleAttr()).toBe('true');
    moveMouseTo(400, 300);
    expect(dockVisibleAttr()).toBe('true');
  });
});
