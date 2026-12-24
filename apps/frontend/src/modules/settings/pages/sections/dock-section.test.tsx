import { describe, expect, it, vi, beforeEach, beforeAll } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { DOCK_ITEM_IDS, useAppStore } from '@/infrastructure/store/app-store';
import { DockSettingsSection } from './dock-section';

// base-ui Switch 点击路径依赖 window.PointerEvent（jsdom 缺失）
beforeAll(() => {
  if (typeof (window as { PointerEvent?: unknown }).PointerEvent === 'undefined') {
    (window as unknown as { PointerEvent: unknown }).PointerEvent = class PointerEvent extends MouseEvent {
      pointerId: number;
      constructor(type: string, params: PointerEventInit = {}) {
        super(type, params);
        this.pointerId = params.pointerId ?? 0;
      }
    };
  }
});

// i18n mock 仅透传键名，断言直接对着键写
vi.mock('@/shared/components/favorite-toggle', () => ({
  FavoriteToggle: () => null,
}));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

// PageShell 内嵌 PageHeader（依赖收藏/标签页上下文），本测试只关注设置卡片内容
vi.mock('@/components/semantic/page-shell', () => ({
  PageShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

// 预览卡片内嵌的是真实 Dock（自带通知/身份 Popover/主题等数据源），
// 其行为由 bottom-dock.test 覆盖，这里只验证预览卡片把它以 preview 态挂上
vi.mock('@/shared/components/bottom-dock', () => ({
  BottomDock: ({ preview }: { preview?: boolean }) => (
    <div data-testid="dock-preview" data-preview={String(Boolean(preview))} />
  ),
}));

// 面板本体（统一创建对话框）依赖大量表单与查询，本测试不涉及
vi.mock('@/shared/components/global-create-dialog', () => ({
  GlobalCreateDialog: () => <div data-testid="global-create-dialog" />,
}));

beforeEach(() => {
  useAppStore.setState({
    dockItems: [...DOCK_ITEM_IDS],
    dockAlwaysVisible: false,
  });
});

describe('DockSettingsSection —— 顶部实时预览', () => {
  it('置顶渲染完整 Dock 栏预览卡片（以 preview 态挂载真实 Dock）', () => {
    render(<DockSettingsSection />);

    const preview = screen.getByTestId('dock-preview');
    expect(preview.getAttribute('data-preview')).toBe('true');
    // 标题文本在 scrubber chip 与卡片头各出现一次，取卡片头（排除 scrubber）
    expect(
      screen
        .getAllByText('settings.dockPreviewTitle')
        .some((el) => !el.closest('[data-slot="section-scrubber"]')),
    ).toBe(true);
  });

  it('预览卡片位于配置卡片之前（DOM 顺序）', () => {
    render(<DockSettingsSection />);

    const preview = screen.getByTestId('dock-preview');
    // 取卡片头内的标题节点（scrubber chip 同文，须消歧）
    const actionsTitle = screen
      .getAllByText('settings.dockActionsTitle')
      .find((el) => !el.closest('[data-slot="section-scrubber"]'));

    // actionsTitle 在 preview 之后
    expect(
      preview.compareDocumentPosition(actionsTitle!) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });
});

describe('DockSettingsSection —— 显示方式（常驻开关）', () => {
  it('默认关闭常驻（Dock 自动隐藏）', () => {
    render(<DockSettingsSection />);
    expect(useAppStore.getState().dockAlwaysVisible).toBe(false);
  });

  it('切换开关写入常驻状态', () => {
    render(<DockSettingsSection />);

    fireEvent.click(screen.getByTestId('dock-always-visible'));
    expect(useAppStore.getState().dockAlwaysVisible).toBe(true);

    fireEvent.click(screen.getByTestId('dock-always-visible'));
    expect(useAppStore.getState().dockAlwaysVisible).toBe(false);
  });

  it('「恢复默认」把常驻开关一并还原为关闭', () => {
    useAppStore.setState({ dockAlwaysVisible: true });
    render(<DockSettingsSection />);

    fireEvent.click(screen.getByTestId('dock-reset'));

    expect(useAppStore.getState().dockAlwaysVisible).toBe(false);
  });
});

describe('DockSettingsSection —— 功能按钮显隐与排序', () => {
  it('渲染全部可选功能项，默认全部开启', () => {
    render(<DockSettingsSection />);

    for (const id of DOCK_ITEM_IDS) {
      expect(screen.getByTestId(`dock-visible-${id}`)).toBeTruthy();
    }
    expect(useAppStore.getState().dockItems).toEqual([...DOCK_ITEM_IDS]);
  });

  it('关闭开关后该功能从 Dock 配置中移除', () => {
    render(<DockSettingsSection />);

    fireEvent.click(screen.getByTestId('dock-visible-notifications'));

    expect(useAppStore.getState().dockItems).not.toContain('notifications');
    expect(useAppStore.getState().dockItems).toContain('create');
  });

  it('重新开启后该功能追加回列表末尾', () => {
    render(<DockSettingsSection />);

    fireEvent.click(screen.getByTestId('dock-visible-notifications'));
    expect(useAppStore.getState().dockItems).not.toContain('notifications');
    fireEvent.click(screen.getByTestId('dock-visible-notifications'));

    expect(useAppStore.getState().dockItems).toEqual([
      'create',
      'search',
      'theme',
      'notifications',
    ]);
  });

  it('上移/下移在可见列表内交换位置', () => {
    render(<DockSettingsSection />);

    fireEvent.click(screen.getByTestId('dock-move-down-create'));

    expect(useAppStore.getState().dockItems).toEqual([
      'search',
      'create',
      'notifications',
      'theme',
    ]);
  });

  it('首个项的上移按钮禁用（不能越界）', () => {
    render(<DockSettingsSection />);
    const upFirst = screen.getByTestId('dock-move-up-create') as HTMLButtonElement;
    expect(upFirst.disabled).toBe(true);
  });

  it('「恢复默认」还原功能项配置', () => {
    useAppStore.setState({ dockItems: ['theme'] });
    render(<DockSettingsSection />);

    fireEvent.click(screen.getByTestId('dock-reset'));

    expect(useAppStore.getState().dockItems).toEqual([...DOCK_ITEM_IDS]);
  });
});
