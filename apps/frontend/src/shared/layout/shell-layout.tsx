import { useAppCommands } from '@/shared/command-palette/use-app-commands';
import './delivery.css';
import { Link, Outlet, useNavigate, useSearchParams, useLocation, useMatches } from 'react-router-dom';
import { lazy, Suspense, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/modules/auth/hooks/use-auth';
import { useAppStore } from '@/infrastructure/store/app-store';
import { eventClient } from '@/infrastructure/event-client';
import { useEventSubscription } from '@/infrastructure/hooks/use-event-subscription';
import { useUnreadNotificationsCount } from '@/modules/notification/hooks/use-notifications';
import { CommandPaletteProvider } from '@/shared/command-palette/command-palette-provider';
import { BottomDock } from '@/shared/components/bottom-dock';
import { GlobalCreateDialog } from '@/shared/components/global-create-dialog';
import { FavoriteToggle } from '@/shared/components/favorite-toggle';
import { SegmentedControl } from '@/components/aui/segmented-control';
import { ScrollArea } from '@/components/aui/scroll-area';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  ArrowDown01Icon, DashboardSquare01Icon, InboxIcon, Folder01Icon, CheckListIcon,
  Bug01Icon, PlayCircleIcon, CheckmarkCircle02Icon, PackageIcon, GitBranchIcon,
  Rocket01Icon, UserMultipleIcon, UserGroupIcon, Settings02Icon, UserShield01Icon,
  HelpCircleIcon, StarIcon, ArrowUpRight01Icon,
} from '@hugeicons/core-free-icons';
import { AppShell } from './app-shell';
import { PAGE_REGISTRY } from '@/shared/layout/page-registry';
import { RoutePreviewTrigger } from '@/shared/route-preview/route-preview-trigger';
import {
  PROJECT_DETAIL_BASE_SEGMENT,
  PROJECT_DETAIL_TABS,
} from '@/shared/layout/project-detail-tabs';
import { TabsProvider } from '@/shared/tabs/tabs-context';
import {
  ProjectSidebarProvider,
  useProjectSidebar,
  PROJECT_SIDEBAR_DEFAULT_WIDTH,
} from '@/modules/project/components/dashboard/project-sidebar-context';
import { useProjectDetail } from '@/modules/project/hooks/use-project-detail';
import { ErrorBoundary, PageErrorFallback } from '@/shared/layout/error-boundary';
import { ArrowLeft, ChevronRight, PanelRight, PanelRightClose } from 'lucide-react';
import { ConnectionBanner } from '@/shared/components/connection-banner';
import { useTranslation } from '@/hooks/useTranslation';

const IssueWorkArea = lazy(() => import('@/modules/issue/components/issue-work-area'));

export function ShellLayout() {
  const { t } = useTranslation();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const selected = location.pathname === '/app/issues' ? params.get('preview') : null;
  const panel = selected && /^[a-z0-9_-]+$/i.test(selected) ? {
    id: selected,
    title: (
      <Link className="ui-at-btn" to={'/app/issues/' + selected} aria-label={t('flat.open')}>
        <HugeiconsIcon icon={ArrowUpRight01Icon} size={14} />{t('flat.open')}
      </Link>
    ),
    content: (
      <ErrorBoundary key={selected} fallback={<PageErrorFallback />}>
        <Suspense fallback={<div role="status">{t('common.loading')}</div>}>
          <IssueWorkArea id={selected} />
        </Suspense>
      </ErrorBoundary>
    ),
    close: () => {
      const next = new URLSearchParams(params);
      next.delete('preview');
      setParams(next, {replace:true, preventScrollReset:true});
    },
  } : undefined;
  const { roles } = useAuth();
  const {
    sidebarCollapsed,
    toggleSidebar,
    navGroupsCollapsed,
    toggleNavGroupCollapsed,
  } = useAppStore();
  const favoritePages = useAppStore((s) => s.favoritePages);
  // 管理后台入口仅对全局 admin 角色可见
  const isAdminRole = roles.some(
    (r) => r.scopeType === 'global' && r.role === 'admin',
  );

  // 侧栏红点数量角标数据源：通知=未读数（决策收件箱页面已取消，2026-09-25）
  const { data: unreadCount = 0 } = useUnreadNotificationsCount();
  // 通知未读数实时刷新：新增/已读事件都失效 notifications 前缀（含 unread count）
  const queryClient = useQueryClient();
  useEventSubscription('notification.created', () => {
    queryClient.invalidateQueries({ queryKey: ['notifications'] });
  });
  useEventSubscription('notification.read', () => {
    queryClient.invalidateQueries({ queryKey: ['notifications'] });
  });
  // 兜底改造批 4：提案创建实时失效——此前靠用户恰好在收件箱页/助手面板
  useEventSubscription('decision.proposal.created', () => {
    queryClient.invalidateQueries({ queryKey: ['decisions'] });
  });

  const groups = [
    { id: 'workbench', label: t('shell.workbench'), items: [
      { to: '/app/projects/dashboard', label: t('nav.dashboard'), icon: DashboardSquare01Icon },
      { to: '/app/notifications', label: t('flat.inbox'), icon: InboxIcon, count: unreadCount },
      { to: '/app/projects', label: t('nav.projects'), icon: Folder01Icon },
      { to: '/app/issues', label: t('flat.issues'), icon: CheckListIcon },
      { to: '/app/bugs', label: t('flat.bugs'), icon: Bug01Icon },
    ] },
    { id: 'pipeline', label: t('flat.delivery'), items: [
      { to: '/app/executions', label: t('nav.executions'), icon: PlayCircleIcon },
      { to: '/app/acceptance', label: t('nav.acceptance'), icon: CheckmarkCircle02Icon },
      { to: '/app/artifacts', label: t('artifact.title'), icon: PackageIcon },
      { to: '/app/repositories', label: t('git.title'), icon: GitBranchIcon },
      { to: '/app/releases', label: t('nav.releases'), icon: Rocket01Icon },
    ] },
    { id: 'favorites', label: t('shell.favorites'), items: favoritePages.map(fav => {
      const entry = PAGE_REGISTRY[fav.path];
      return { to: fav.path, label: entry?.labelKey ? t(entry.labelKey) : entry?.label ?? fav.label, icon: StarIcon };
    }) },
    { id: 'collaboration', label: t('flat.workspace'), items: [
      { to: '/app/members', label: t('nav.members'), icon: UserMultipleIcon },
      { to: '/app/teams', label: t('nav.teams'), icon: UserGroupIcon },
      { to: '/app/settings', label: t('nav.settings'), icon: Settings02Icon },
      ...(isAdminRole ? [{ to: '/app/admin', label: t('nav.admin'), icon: UserShield01Icon }] : []),
      { to: '/app/help', label: t('nav.help'), icon: HelpCircleIcon },
    ] },
  ];

  const navigation = (rail: boolean, dismiss: () => void) => groups.map(group => {
    if (!group.items.length) return null;
    const collapsible = group.id !== 'workbench' && !rail;
    const folded = collapsible && navGroupsCollapsed[group.id];
    return (
      <div key={group.id} className="ui-as-side__group">
        {collapsible && (
          <button type="button" className="ui-as-side__label" aria-expanded={!folded}
            onClick={() => toggleNavGroupCollapsed(group.id)}>
            {group.label}<HugeiconsIcon icon={ArrowDown01Icon} size={12} />
          </button>
        )}
        {!folded && group.items.map(item => {
          const { to, label, icon } = item;
          const active = to === '/app/projects'
            ? location.pathname === '/app' || (location.pathname.startsWith('/app/projects') && location.pathname !== '/app/projects/dashboard')
            : location.pathname === to || location.pathname.startsWith(to + '/') || location.pathname + location.search === to;
          const link = (
            <Link key={to} to={to} className="ui-as-side__item" aria-current={active ? 'page' : undefined}
              title={label} aria-label={rail ? label : undefined} onClick={dismiss}>
              <HugeiconsIcon icon={icon} size={16} strokeWidth={1.8} />
              <span className="ui-as-side__text">{label}</span>
              {'count' in item && !!item.count && <span className="ui-as-side__count">{item.count}</span>}
            </Link>
          );
          return group.id === 'favorites' ? (
            <RoutePreviewTrigger key={to} path={to} title={label} side="right">{link}</RoutePreviewTrigger>
          ) : link;
        })}
      </div>
    );
  });

  useEffect(() => {
    if (!eventClient.isConnected()) {
      eventClient.connect(import.meta.env.VITE_WS_URL || undefined);
    }
  }, []);

  // isProjectDetailRoute matches /app/projects/:projectId/* routes EXCEPT /app/projects/dashboard
  // issues/playbook 为现役路由；board/tasks/roles 为历次改名遗留，兜底重定向过渡态
  const isProjectDetailRoute = /^\/app\/projects\/(?!dashboard$)[^/]+(\/(issues|board|tasks|milestones|profile|playbook|team|settings|roles|init))?$/.test(
    location.pathname,
  );

  // 详情类路由经 router handle 声明自管滚动：页面高度锁死视口，toolbar 固定、
  // 主区/侧栏各自独立滚动，不参与 shell 层滚动（避免标题栏跟着内容滚走）
  const routeSelfScroll = useMatches().some(
    (m) => (m.handle as { selfScroll?: boolean } | null)?.selfScroll === true,
  );

  // Get current projectId from URL for ProjectDetailNav
  const currentProjectId = (() => {
    const match = location.pathname.match(/^\/app\/projects\/(?!dashboard$)([^/]+)/);
    return match ? match[1] : null;
  })();

  // Fetch real project data
  const { data: currentProject } = useProjectDetail(currentProjectId || undefined);

  const commandItems = useAppCommands();

  return (
    <CommandPaletteProvider initialCommands={commandItems}>
      <ShellSidebarProvider>
        <TabsProvider>
          <ConnectionBanner />
          <AppShell collapsed={sidebarCollapsed} onToggle={toggleSidebar} navigation={navigation} panel={panel}>
            {isProjectDetailRoute && currentProjectId && (
              <ProjectContextBar projectId={currentProjectId} project={currentProject} />
            )}
            {isProjectDetailRoute || routeSelfScroll ? (
              <div className="flex min-h-0 w-full flex-1 flex-col overflow-hidden">
                <ErrorBoundary fallback={<PageErrorFallback />}><Outlet /></ErrorBoundary>
              </div>
            ) : (
              <ScrollArea className="h-full w-full">
                <div className="flex min-h-full w-full flex-col">
                  <ErrorBoundary fallback={<PageErrorFallback />}><Outlet /></ErrorBoundary>
                </div>
              </ScrollArea>
            )}
          </AppShell>
          <BottomDock />
          <GlobalCreateDialog />
        </TabsProvider>
      </ShellSidebarProvider>
    </CommandPaletteProvider>
  );
}

function ShellSidebarProvider({ children }: { children: ReactNode }) {
  const [hidden, setHidden] = useState(true);
  return (
    <ProjectSidebarProvider
      value={{
        hidden,
        setHidden,
        toggle: () => setHidden((v) => !v),
        width: PROJECT_SIDEBAR_DEFAULT_WIDTH,
      }}
    >
      {children}
    </ProjectSidebarProvider>
  );
}

/** 项目子路由上下文栏：面包屑 + 居中子页签 + 收藏 + 侧栏开关（批 14 自绘三段栏，替代
 * semantic/sub-page-toolbar——OSubPageToolbar 无中段页签槽，左/右段形态与其逐字对齐）；
 * Linear 同步按钮已随 Linear 集成退役（2026-12） */
function ProjectContextBar({
  projectId,
  project,
}: {
  projectId: string;
  project:
    | {
        name?: string;
        healthScore?: number;
        healthStatus?: string;
      }
    | undefined;
}) {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const sidebar = useProjectSidebar();

  // 页签单一数据源：shared/layout/project-detail-tabs（与 ProjectDetailNav 共用）
  const tabs = useMemo(
    () =>
      PROJECT_DETAIL_TABS.map((tab) => ({
        value: (tab.segment || PROJECT_DETAIL_BASE_SEGMENT) as string,
        label: t(tab.labelKey),
        icon: tab.icon,
      })),
    [t],
  );

  const activeTab = useMemo(() => {
    const match = location.pathname.match(/^\/app\/projects\/[^/]+\/([^/]+)/);
    const sub = match?.[1];
    return sub === 'team' || sub === 'init' ? 'settings' : sub && tabs.some((tab) => tab.value === sub) ? sub : 'overview';
  }, [location.pathname, tabs]);

  return (
    <>
      {/* 头部工具栏属于内容卡而非恒暗 chrome：用内容表面色（日间浅色），
          而非 bg-sidebar（日间也深），避免白卡上顶一条深色带 */}
      <header
        className="p4-project-nav"
        data-ai-component="shell.project-context.sub-page-toolbar"
        data-ai-role="nav"
      >
        {/* 左段：返回 + 面包屑 */}
        <div className="flex min-w-0 items-center gap-1.5">
          <button
            type="button"
            aria-label={t('common.back', '返回')}
            title={t('common.back', '返回')}
            data-ai-component="shell.project-context.back-button"
            data-ai-action="shell.project-context.back-button.click"
            onClick={() => window.history.back()}
            className="flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
          >
            <ArrowLeft className="size-4 rtl:-scale-x-100" />
          </button>
          <nav className="flex min-w-0 items-center gap-1 text-xs" aria-label="面包屑">
            <Link to="/app/projects" className="truncate text-muted-foreground transition-colors hover:text-foreground">
              {t('nav.projects')}
            </Link>
            <ChevronRight className="size-3 shrink-0 text-muted-foreground/60 rtl:-scale-x-90" aria-hidden />
            <Link
              to={`/app/projects/${projectId}`}
              className="truncate text-muted-foreground transition-colors hover:text-foreground"
            >
              {project?.name || t('project.title')}
            </Link>
            <ChevronRight className="size-3 shrink-0 text-muted-foreground/60 rtl:-scale-x-90" aria-hidden />
            <span className="truncate font-medium text-foreground">
              {tabs.find((tab) => tab.value === activeTab)?.label ?? t('project.detail.overview')}
            </span>
          </nav>
        </div>
        {/* 中段：居中子页签（原 SubPageToolbar tabs 槽 → aui SegmentedControl；icon 组件实例化） */}
        <div className="p4-tabs"><SegmentedControl
          size="sm" variant="buttons" value={activeTab}
          onChange={value => navigate(value==='overview' ? '/app/projects/'+projectId : '/app/projects/'+projectId+'/'+value)}
          options={tabs.map(({ value, label, icon: Icon }) => ({ value,label, icon: Icon ? <Icon size={14} /> : undefined }))}
          aria-label={t('project.detail.overview')}
        /></div>
        {/* 右段：收藏 + 侧栏开关 */}
        <div className="flex items-center justify-end gap-2">
          {/* 项目详情五个子 tab 共用一个收藏：key 固定为项目基础路径 */}
          <FavoriteToggle
            favoriteId={`/app/projects/${projectId}`}
            label={project?.name ?? ''}
          />
          {sidebar ? (
            <button
              type="button"
              aria-label={!sidebar.hidden ? t('shell.hideSidebar', '隐藏侧栏') : t('shell.showSidebar', '显示侧栏')}
              aria-pressed={!sidebar.hidden}
              data-ai-component="shell.project-context.sidebar-toggle"
              data-ai-action="shell.project-context.sidebar-toggle.click"
              onClick={sidebar.toggle}
              className="flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
            >
              {!sidebar.hidden ? <PanelRightClose className="size-4" /> : <PanelRight className="size-4" />}
            </button>
          ) : null}
        </div>
      </header>
    </>
  );
}
