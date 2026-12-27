/**
 * 统一创建面板回归测试（CAP-A-18 / GAP-T-32）
 *
 * ADR-023 定位重审：内置 AI 族退役，统一创建面板收窄为纯手动表单流——
 * AI 双界面 / 草稿流 / 静默建议 / 模式穿梭钮 / 项目 grill 三分流用例已随退役删除。
 * 现覆盖：手动四类型切换／Esc 脏保护／最大化宽高同步／里程碑绑定表单项目／
 * 验收标准并入 todoItems／缺陷与项目提交／死装饰不渲染。
 * i18n t() 直通返回 key，断言走 unifiedCreate.* 键名。
 */
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { beforeAll, describe, it, expect, vi, beforeEach } from 'vitest';

// aui text-area（pointer: coarse 探测）在 jsdom 下需要 matchMedia stub
beforeAll(() => {
  if (!window.matchMedia) {
    window.matchMedia = ((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    })) as unknown as typeof window.matchMedia;
  }
});
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { UnifiedCreateDialog } from '../unified-create-dialog';

// vitest 环境无 i18next 实例：t() 直通返回 key
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
  // 面板渲染链会加载 @/i18n 实例（useTranslation → i18n.init），i18next 需要 initReactI18next
  initReactI18next: { type: '3rdParty', init: () => {} },
}));

const {
  mockNavigate,
  createTaskMutate,
  createProjectMutate,
  createMilestoneMutate,
  milestoneCtor,
} = vi.hoisted(() => ({
  mockNavigate: vi.fn(),
  createTaskMutate: vi.fn(),
  createProjectMutate: vi.fn(),
  createMilestoneMutate: vi.fn(),
  milestoneCtor: vi.fn(),
}));

vi.mock('react-router-dom', () => ({ useNavigate: () => mockNavigate }));

vi.mock('@/components/aui/toaster', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('@/modules/project/hooks/use-project-list', () => ({
  useProjectList: () => ({
    data: { items: [{ id: 'p1', name: '项目一' }, { id: 'p2', name: '项目二' }] },
  }),
}));
vi.mock('@/modules/team-member/api/team-member-api', () => ({
  listProjectMembers: vi.fn().mockResolvedValue([]),
}));
vi.mock('@/modules/issue/hooks/use-project-tasks', () => ({
  useCreateTask: () => ({ mutateAsync: createTaskMutate, isPending: false }),
}));
vi.mock('@/modules/project/hooks/use-project-mutations', () => ({
  useCreateProject: () => ({ mutateAsync: createProjectMutate, isPending: false }),
}));
vi.mock('@/modules/project/hooks/use-project-dashboard-summary', () => ({
  // 捕获 hook 绑定的 projectId——里程碑 P0 修复（绑定表单所选项目）的断言面
  useCreateProjectMilestone: (pid?: string) => {
    milestoneCtor(pid);
    return { mutateAsync: createMilestoneMutate, isPending: false };
  },
}));

function setup(props?: Partial<Parameters<typeof UnifiedCreateDialog>[0]>) {
  const onOpenChange = vi.fn();
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <UnifiedCreateDialog
        open
        onOpenChange={onOpenChange}
        {...props}
      />
    </QueryClientProvider>,
  );
  return { onOpenChange };
}

beforeEach(() => {
  vi.clearAllMocks();
  createTaskMutate.mockResolvedValue({ id: 't1' });
  createProjectMutate.mockResolvedValue({ id: 'pr1' });
  createMilestoneMutate.mockResolvedValue({ id: 'm1' });
});

describe('UnifiedCreateDialog 手动面板（CAP-A-18）', () => {
  it('手动面板默认渲染任务类型，类型切换器含四类型 i18n 键（doc 随文档模块退役）', () => {
    setup();
    expect(screen.getByPlaceholderText('unifiedCreate.placeholder.task')).toBeInTheDocument();
    // trigger 与隐藏 popover 菜单可能同时挂载，用 getAllByText 容错
    fireEvent.click(screen.getAllByText('unifiedCreate.labels.task')[0]);
    for (const ty of ['task', 'bug', 'project', 'milestone']) {
      expect(screen.getAllByText(`unifiedCreate.labels.${ty}`).length).toBeGreaterThan(0);
    }
  });

  it('Esc 脏保护：有未提交输入先弹确认，确认后才关闭', () => {
    const { onOpenChange } = setup();
    fireEvent.change(screen.getByPlaceholderText('unifiedCreate.placeholder.task'), {
      target: { value: '未保存的标题' },
    });
    // 浏览器在 Escape 时触发原生 dialog cancel，jsdom 不执行默认动作。
    fireEvent(screen.getByRole('dialog'), new Event('cancel', {cancelable:true}));
    expect(screen.getByText('unifiedCreate.discard.title')).toBeInTheDocument();
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
    fireEvent.click(screen.getByText('unifiedCreate.discard.discard'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('Esc 无输入时直接关闭，不弹确认', () => {
    const { onOpenChange } = setup();
    // 浏览器在 Escape 时触发原生 dialog cancel，jsdom 不执行默认动作。
    fireEvent(screen.getByRole('dialog'), new Event('cancel', {cancelable:true}));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(screen.queryByText('unifiedCreate.discard.title')).not.toBeInTheDocument();
  });

  it('适度放大宽高适配（批 4 aui Dialog：宽度档走 --ui-dlgc-w 变量 720→1040）', () => {
    setup();
    // aui Dialog：原生 <dialog> 挂 ui-dlgc，宽度档变量在内层面板 .ui-dlgc__panel 的 --ui-dlgc-w
    const dialog = document.querySelector('dialog[open] .ui-dlgc__panel') as HTMLElement;
    const w = () => dialog.style.getPropertyValue('--ui-dlgc-w');
    expect(w()).toBe('720px');
    fireEvent.click(screen.getByTitle('unifiedCreate.iconTips.maximize'));
    expect(w()).toBe('1040px');
    // 高度档由 aui size 档约束（拒绝 95vw/95vh 粗暴全屏，aui 面板无此类）
    expect(dialog.className).not.toContain('w-dialog');
    expect(dialog.className).not.toContain('h-dialog-screen');
  });

  it('验收标准（Acceptance Criteria）添加与作为 todoItems 提交', async () => {
    setup();
    fireEvent.change(screen.getByPlaceholderText('unifiedCreate.placeholder.task'), {
      target: { value: '带验收标准的工单' },
    });
    // 点击添加验收要点
    fireEvent.click(screen.getByText('flat.criteriaAdd'));
    const critInput = screen.getByPlaceholderText('unifiedCreate.criteriaPlaceholder');
    fireEvent.change(critInput, { target: { value: '核心功能通过验收并覆盖单测' } });

    fireEvent.click(screen.getByRole('button', { name: 'unifiedCreate.title.task' }));
    await waitFor(() => {
      expect(createTaskMutate).toHaveBeenCalledWith(
        expect.objectContaining({
          title: '带验收标准的工单',
          todoItems: expect.arrayContaining([
            expect.objectContaining({ content: '核心功能通过验收并覆盖单测', completed: false }),
          ]),
        }),
      );
    });
  });

  it('里程碑提交绑定表单所选项目（P0：原绑死 prop 全局入口必炸）', async () => {
    setup({ projectId: 'p1', defaultType: 'milestone' });
    expect(milestoneCtor).toHaveBeenCalledWith('p1');
    fireEvent.change(screen.getByPlaceholderText('unifiedCreate.placeholder.milestone'), {
      target: { value: 'v0.7 发布里程碑' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'unifiedCreate.title.milestone' }));
    await waitFor(() => {
      expect(createMilestoneMutate).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'v0.7 发布里程碑' }),
      );
    });
  });

  it('缺陷提交：severity/priority 缺省随 DEFAULT_BUG，type=bug 落库', async () => {
    setup({ defaultType: 'bug' });
    fireEvent.change(screen.getByPlaceholderText('unifiedCreate.placeholder.bug'), {
      target: { value: '登录页崩溃' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'unifiedCreate.title.bug' }));
    await waitFor(() => {
      expect(createTaskMutate).toHaveBeenCalledWith(
        expect.objectContaining({
          title: '登录页崩溃',
          type: 'bug',
          severity: 'medium',
          priority: 'high',
        }),
      );
    });
  });

  it('项目手动提交：落库后统一跳 init 页（绑定工作区目录 + 种生契约三件套）', async () => {
    setup({ defaultType: 'project' });
    fireEvent.change(screen.getByPlaceholderText('unifiedCreate.placeholder.project'), {
      target: { value: '新项目' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'unifiedCreate.title.project' }));
    await waitFor(() => {
      expect(createProjectMutate).toHaveBeenCalledWith(
        expect.objectContaining({ name: '新项目' }),
      );
      expect(mockNavigate).toHaveBeenCalledWith('/app/projects/pr1/init');
    });
  });

  it('死装饰不渲染：附件假按钮已随批二剔除；项目类型无 Template/Lead 死块', () => {
    setup({ defaultType: 'project' });
    expect(document.querySelector('[title="添加附件"]')).toBeNull();
    // 项目属性面板只剩优先级行（Lead/Target 死胶囊已移除）
    expect(screen.getByText('unifiedCreate.field.priority')).toBeInTheDocument();
    expect(screen.queryByText('unifiedCreate.field.author')).not.toBeInTheDocument();
  });

  it('底部布局：左侧连续创建开关；AI 穿梭钮已随内置 AI 族退役不渲染', () => {
    setup({ defaultType: 'task' });
    // 左侧附件假按钮已删（无后端支撑，真实附件能力另立项）
    expect(document.querySelector('[title="添加附件"]')).toBeNull();
    // 左侧连续创建
    expect(screen.getByText('unifiedCreate.createMore')).toBeInTheDocument();
    // ADR-023：模式穿梭按钮已退役
    expect(screen.queryByTestId('mode-shuttle-button')).not.toBeInTheDocument();
  });
});
