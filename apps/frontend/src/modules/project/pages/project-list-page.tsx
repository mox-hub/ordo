/**
 * ProjectListPage - 项目列表页（批 10 affectui screens 化重写）
 *
 * 版式参考：D:/workspace/affectui/screens/crm.tsx（中贴合：安静头部 + 已保存视图 pills
 * + 工具行 + 表格区）；数据层 hooks/api 零改动复用。
 * 骨架清偿：PageShell / PageHeader / HeaderActionButton / ToolbarRow 全部退役，
 * 布局 = screens 版式 flex 链自绘（h-12 安静头部 + h-10 工具行 + 主区自滚动，
 * 批 7 tasks-page 母版）；筛选/显示/下载菜单 = aui DropdownMenu（role=menu，
 * checkbox 组与搜索行为与旧 ContextMenu 等价）；已保存视图 = OIssueViews +
 * use-issue-views（持久化键 `toolbar-views:project-list-page` 与旧 useToolbarViews
 * 完全一致，快照形状 {q, filterState, viewStyle} 不变——既有用户已存视图无缝延续）。
 * data-ai 协议：aiPage / header.new-project 值逐字保留。
 */
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useProjectList } from '../hooks/use-project-list';
import { useUpdateProject } from '../hooks/use-project-mutations';
import { useProjectFilterOptions } from '../hooks/use-project-filter-options';
import { ProjectSimpleList } from '../components/project-simple-list';
import { ProjectBoard } from '../components/project-board';
import { ProjectGantt } from '../components/project-gantt';
import { ProjectTableView } from '../components/project-table-view';
import type { ProjectListParams, ProjectWorkflowStatus } from '../api/project-api';
import { useAppStore } from '@/infrastructure/store/app-store';
import { Button } from '@/components/aui/button';
import { EmptyState } from '@/shared/components/empty-state';
import { Skeleton } from '@/components/aui/skeleton';
import { Alert, AlertDescription } from '@/components/aui/o-alert';
import { FavoriteToggle } from '@/shared/components/favorite-toggle';
import { Pagination } from '@/components/aui/pagination';
import { buildFilterStateFromQuery, buildQueryFromFilterState } from '@/shared/filters/adapters';
import type { FilterState } from '@/shared/filters/types';
import type { ContextMenuItem as MenuItem } from '@/components/aui/context-menu';
import { buildProjectRowMenu } from '@/shared/context-menu/row-context-menu';
import { useMembers } from '@/modules/team-member/hooks';
import type { Project } from '../api/project-api';
import { OIssueViews } from '@/components/aui/o-issue-views';
import { DropdownMenu } from '@/components/aui/dropdown-menu';
import { SegmentedControl } from '@/components/aui/segmented-control';
import { TextField } from '@/components/aui/text-field';
import { useIssueViews } from '@/modules/issue/hooks/use-issue-views';
import { useCreateDialogDeepLink } from '@/shared/components/create-dialog';
import { useActiveExecutionsMap } from '@/modules/execution/hooks/use-active-executions-map';
import {
  Plus,
  AlertTriangle,
  List,
  Kanban,
  CalendarRange,
  Archive,
  Bot,
  TableProperties,
  SlidersHorizontal,
  Download,
  Search,
  Columns3,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ListActionButton } from '@/shared/components/data-list';
import { useConfirm } from '@/shared/confirm/use-confirm';
import { getEntityIcon } from '@/shared/entity-icons/entity-icons';
import { TONE_TEXT_CLASS } from '@/shared/status/status-visuals';
import { CORE_AI_PAGE_IDS } from '@/shared/layout/ai-identifiers';
import { cn } from '@/lib/utils';

/** 页头/空态实体图标：统一从 entity-icons 注册表取（规范 v0） */
const PROJECT_ENTITY = getEntityIcon('project');
const AI_PAGE = CORE_AI_PAGE_IDS.projectList;

const PROJECT_FILTER_KEYS = [
  'status',
  'type',
  'memberId',
  'priority',
  'workflowStatus',
  'riskLevel',
  'ownerId',
] as const;

/** 项目列表可显示列（原 ProjectList 列口径；列可见性经 app-store 持久化） */
type ProjectListColumnKey =
  | 'icon'
  | 'name'
  | 'health'
  | 'priority'
  | 'owner'
  | 'members'
  | 'start'
  | 'target'
  | 'progress'
  | 'updated'
  | 'status';

/** 视图形态词表（与旧页 ViewMode 同构；grid 档去留待后续裁决，暂不提供） */
type ViewMode = 'list' | 'board' | 'gantt' | 'table';

const getColumnOptions = (t: (key: string) => string): { key: ProjectListColumnKey; label: string }[] => [
  { key: 'icon', label: t("project.columns.icon") },
  { key: 'name', label: t("project.columns.name") },
  { key: 'health', label: t("project.columns.health") },
  { key: 'priority', label: t("project.columns.priority") },
  { key: 'owner', label: t("project.columns.owner") },
  { key: 'members', label: t("project.columns.members") },
  { key: 'start', label: t("project.columns.start") },
  { key: 'target', label: t("project.columns.target") },
  { key: 'progress', label: t("project.columns.progress") },
  { key: 'updated', label: t("project.columns.updated") },
  { key: 'status', label: t("project.columns.status") },
];

export function ProjectListPage() {
  const openCreateDialog = useAppStore((s) => s.openCreateDialog);
  useCreateDialogDeepLink({ type: 'project' });
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [filters, setFilters] = useState<ProjectListParams>({
    filters: {
      status: ['active'],
    },
    page: 1,
    pageSize: 20,
  });
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  // 筛选菜单内搜索（旧 ToolbarRow filterMenu.search 等价；仅过滤候选项显示，不改筛选值）
  const [filterSearch, setFilterSearch] = useState('');
  const visibleColumns = useAppStore((state) => state.projectListVisibleColumns as ProjectListColumnKey[]);
  const setVisibleColumns = useAppStore((state) => state.setProjectListVisibleColumns);

  // 已保存视图：快照记忆搜索 + 全部筛选 + 显示样式（useIssueViews = 旧 useToolbarViews 移植）
  const toolbar = useIssueViews({
    key: 'project-list-page',
    defaults: [{
      id: 'active',
      name: t('project.status.active', 'Active'),
      icon: 'folder',
      builtIn: true,
      snapshot: {
        q: '',
        filterState: { status: ['active'] } as FilterState,
        viewStyle: 'list',
      },
    }],
    onApply: (snapshot) => {
      const snap = (snapshot ?? {}) as Partial<{ q: string; filterState: FilterState; viewStyle: ViewMode }>;
      setFilters(
        buildQueryFromFilterState<NonNullable<ProjectListParams['filters']>>(
          { q: snap.q || undefined, page: 1, pageSize: filters.pageSize },
          snap.filterState ?? {},
          PROJECT_FILTER_KEYS,
        ),
      );
      setViewMode(snap.viewStyle ?? 'list');
    },
  });
  const { updateActiveSnapshot } = toolbar;

  const { data, isLoading, isError, error, refetch } = useProjectList(filters);
  const updateProject = useUpdateProject();
  const confirmAction = useConfirm();
  const { getProjectExecutionCount, activeCount } = useActiveExecutionsMap();
  const { data: membersData } = useMembers({ limit: 200 });

  // 表格视图行右键菜单（与列表视图同源：buildProjectRowMenu 枚举直改）
  const handleTableRowContextMenu = (project: Project): MenuItem[] =>
    buildProjectRowMenu({
      linkPath: `/app/projects/${project.id}`,
      project,
      t,
      owners: membersData?.items ?? [],
      onUpdate: (menuData) => updateProject.mutate({ projectId: project.id, data: menuData }),
    });

  const projects = data?.items ?? [];
  const projectFilterGroups = useProjectFilterOptions({ projects });

  const currentFilterState = buildFilterStateFromQuery(filters.filters, PROJECT_FILTER_KEYS);

  const applyFilterState = (next: FilterState, q = filters.q) => {
    setFilters(
      buildQueryFromFilterState<NonNullable<ProjectListParams['filters']>>(
        { q: q || undefined, page: 1, pageSize: filters.pageSize },
        next,
        PROJECT_FILTER_KEYS,
      ),
    );
  };

  const toggleFilter = (groupId: string, optionId: string) => {
    const current = currentFilterState[groupId] ?? [];
    const next = current.includes(optionId)
      ? current.filter((value) => value !== optionId)
      : [...current, optionId];
    applyFilterState({ ...currentFilterState, [groupId]: next });
  };

  const toggleColumn = (key: ProjectListColumnKey) => {
    if (visibleColumns.includes(key)) {
      if (visibleColumns.length <= 1) return;
      setVisibleColumns(visibleColumns.filter((column) => column !== key));
      return;
    }
    const next = [...visibleColumns, key];
    setVisibleColumns(getColumnOptions(t).map((option) => option.key).filter((column) => next.includes(column)));
  };

  useEffect(() => {
    updateActiveSnapshot({
      q: filters.q ?? '',
      filterState: buildFilterStateFromQuery(filters.filters, PROJECT_FILTER_KEYS),
      viewStyle: viewMode,
    });
  }, [updateActiveSnapshot, filters.q, filters.filters, viewMode]);
  const currentPage = data?.page ?? filters.page ?? 1;
  const totalPages = data?.totalPages ?? 1;
  const total = data?.total ?? projects.length;
  const pageSize = data?.pageSize ?? filters.pageSize ?? 20;
  const from = total === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const to = Math.min(currentPage * pageSize, total);

  const handlePageChange = (nextPage: number) => {
    if (nextPage < 1 || nextPage === currentPage) return;
    setFilters((prev) => ({
      ...prev,
      page: nextPage,
    }));
  };

  useEffect(() => {
    if (visibleColumns.includes('icon')) return;
    setVisibleColumns(
      getColumnOptions(t)
        .map((option) => option.key)
        .filter((key) => key === 'icon' || visibleColumns.includes(key)),
    );
  }, [setVisibleColumns, visibleColumns, t]);

  // 筛选菜单候选（旧 filterMenu.items 等价：分组 label + checkbox 项；搜索过滤候选项）
  const filterMenuItems = (() => {
    const query = filterSearch.trim().toLowerCase();
    return projectFilterGroups.flatMap((group) => {
      const options = group.options.filter((option) => !query || option.label.toLowerCase().includes(query));
      if (options.length === 0) return [];
      return [
        {
          label: group.label,
          disabled: true,
          divider: true,
          type: 'checkbox' as const,
        },
        ...options.map((option) => ({
          label: option.label,
          type: 'checkbox' as const,
          checked: (currentFilterState[group.id] ?? []).includes(option.id),
          onSelect: () => toggleFilter(group.id, option.id),
        })),
      ];
    });
  })();

  const activeFilterCount = Object.values(currentFilterState).reduce((count, values) => count + (values?.length ?? 0), 0);

  return (
    <div
      className="flex min-h-0 flex-1 flex-col overflow-hidden bg-content-bg text-content-text"
      data-ai-page={AI_PAGE}
      data-ai-component={`${AI_PAGE}.shell`}
      data-ai-role="page"
    >
      {/* Header（screens 安静头部：实体图标 + 标题 + 计数 + 动作） */}
      <header className="flex h-12 shrink-0 items-center gap-3 px-5 [box-shadow:inset_0_-0.5px_0_var(--border)]">
        <span className={cn('flex size-6 shrink-0 items-center justify-center rounded-md', TONE_TEXT_CLASS[PROJECT_ENTITY.tone])}>
          <PROJECT_ENTITY.icon className="size-4" />
        </span>
        <h1 className="truncate text-[13px] font-medium leading-normal text-foreground">
          {t('project.title')}
        </h1>
        <span className="text-xs font-normal tabular-nums text-muted-foreground/70">
          {/* 计数文案复用 task.pagination.total（zh/en 双语已有，批 7 tasks-page 母版同款） */}
          {t('task.pagination.total', '共 {{total}} 条', { total })}
        </span>
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          <FavoriteToggle label={t('project.title').toString().trim()} aiId={AI_PAGE} />
          <Button
            size="sm"
            icon={<Plus className="size-3.5" />}
            onClick={() => openCreateDialog({ type: 'project' })}
            data-ai-component="project.project-list.header.new-project"
            data-ai-action="project.project-list.header.new-project.click"
            data-ai-role="submit"
          >
            {t('project.create')}
          </Button>
        </div>
      </header>

      {/* Toolbar（screens 安静工具行：视图 pills | 视图样式 | AI 徽标 + 筛选/显示/下载） */}
      <header
        className="flex h-10 w-full shrink-0 items-center gap-3 border-b border-border/60 bg-background px-5"
        data-ai-component={`${AI_PAGE}.context-bar`}
        data-ai-role="filter"
      >
        <OIssueViews
          aiId={AI_PAGE}
          views={toolbar.views}
          activeViewId={toolbar.activeViewId}
          onSelectView={toolbar.selectView}
          onCreateView={toolbar.createView}
          onUpdateView={toolbar.updateView}
          onDeleteView={toolbar.deleteView}
          isDirty={toolbar.isDirty}
          onSaveCurrentView={toolbar.saveCurrentToActive}
        />
        <SegmentedControl<string>
          size="sm"
          variant="buttons"
          value={viewMode}
          onChange={(v) => setViewMode(v as ViewMode)}
          options={[
            { value: 'list', label: t('viewDisplay.views.list', 'List'), icon: <List className="size-3.5" /> },
            { value: 'board', label: t('viewDisplay.views.board', 'Board'), icon: <Kanban className="size-3.5" /> },
            { value: 'table', label: t('viewDisplay.views.table', 'Table'), icon: <TableProperties className="size-3.5" /> },
            { value: 'gantt', label: t('viewDisplay.views.gantt', 'Gantt'), icon: <CalendarRange className="size-3.5" /> },
          ]}
          aria-label={t('viewDisplay.display', 'Display')}
        />
        <div className="ml-auto flex shrink-0 items-center gap-2">
          {activeCount > 0 ? (
            <span
              className="inline-flex h-7 items-center gap-1.5 rounded-md bg-accent-purple/10 px-2 text-xs font-medium text-accent-purple"
              title={t('project.messages.aiExecutingTooltip')}
            >
              <Bot className="size-3.5" />
              <span>{t('project.messages.aiExecutingCount', { count: activeCount })}</span>
            </span>
          ) : null}
          {/* 筛选（旧 ContextMenu 等价：搜索 + 分组 checkbox，keepOpen 多选） */}
          <DropdownMenu
            align="end"
            aria-label={t('common.filters', 'Filters')}
            header={
              <div className="px-2 pb-1 pt-1">
                <TextField
                  value={filterSearch}
                  onChange={(e) => setFilterSearch(e.target.value)}
                  placeholder={t('project.messages.searchPlaceholder')}
                  size="sm"
                  prefix={<Search className="size-3.5 text-muted-foreground" />}
                  aria-label={t('project.messages.searchPlaceholder')}
                />
              </div>
            }
            trigger={({ open: menuOpen, toggle }) => (
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                onClick={toggle}
                className="flex h-7 items-center gap-1.5 rounded-full border border-border/60 bg-card px-2.5 text-xs font-medium text-muted-foreground transition-colors select-none hover:border-border hover:text-foreground"
              >
                <SlidersHorizontal className="size-3.5" />
                {t('common.filters', 'Filters')}
                {activeFilterCount > 0 ? (
                  <span className="flex size-4 items-center justify-center rounded-full bg-primary text-3xs font-semibold text-primary-foreground">
                    {activeFilterCount}
                  </span>
                ) : null}
              </button>
            )}
            items={filterMenuItems}
            empty={t('common.none', '无')}
          />
          {/* 显示（列可见性；keepOpen 多选） */}
          <DropdownMenu
            align="end"
            title={t('project.messages.columns.display')}
            aria-label={t('project.messages.columns.display')}
            trigger={({ open: menuOpen, toggle }) => (
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                onClick={toggle}
                className="flex h-7 items-center gap-1.5 rounded-full border border-border/60 bg-card px-2.5 text-xs font-medium text-muted-foreground transition-colors select-none hover:border-border hover:text-foreground"
              >
                <Columns3 className="size-3.5" />
                {t('viewDisplay.display', 'Display')}
              </button>
            )}
            items={getColumnOptions(t).map((column) => ({
              label: column.label,
              type: 'checkbox' as const,
              checked: visibleColumns.includes(column.key),
              onSelect: () => toggleColumn(column.key),
            }))}
          />
          {/* 下载（导出端点未就绪：项保持禁用，与旧 downloadMenu 一致） */}
          <DropdownMenu
            align="end"
            aria-label={t('common.download', 'Download')}
            trigger={({ open: menuOpen, toggle }) => (
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                onClick={toggle}
                className="flex h-7 items-center gap-1.5 rounded-full border border-border/60 bg-card px-2.5 text-xs font-medium text-muted-foreground transition-colors select-none hover:border-border hover:text-foreground"
              >
                <Download className="size-3.5" />
                {t('common.download', 'Download')}
              </button>
            )}
            items={[
              { label: 'CSV', disabled: true },
              { label: 'Excel', disabled: true },
            ]}
          />
        </div>
      </header>

      {/* Content：主区自滚动（PageShell flex 链灭后等价结构）；空态由页面统一接管 */}
      <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-4 pt-4">
        {isLoading ? (
          <div className="flex flex-col gap-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton width={40} height={40} radius="50%" className="shrink-0" />
                <div className="flex-1 space-y-2">
                  <Skeleton height={16} width="33.333%" />
                  <Skeleton height={12} width="50%" />
                  <Skeleton height={12} />
                  <Skeleton height={12} width="66.666%" />
                </div>
              </div>
            ))}
          </div>
        ) : isError ? (
          <div className="flex flex-1 items-center justify-center">
            <Alert variant="destructive" className="max-w-md">
              <AlertTriangle className="size-4" />
              <AlertDescription>
                {error?.message ?? t('project.messages.loadError')}
              </AlertDescription>
              <div className="mt-3">
                <Button size="sm" variant="destructive" onClick={() => refetch()}>
                  {t('common.retry')}
                </Button>
              </div>
            </Alert>
          </div>
        ) : projects.length === 0 ? (
          <div className="flex flex-1 items-center justify-center">
            <EmptyState
              variant="card"
              icon={PROJECT_ENTITY.icon}
              title={t('project.messages.noProjects')}
              action={
                <Button size="sm" onClick={() => openCreateDialog({ type: 'project' })}>
                  <Plus size={14} />
                  {t('project.create')}
                </Button>
              }
            />
          </div>
        ) : (
          <>
            {viewMode === 'board' ? (
              <ProjectBoard
                projects={projects}
                getProjectExecutionCount={getProjectExecutionCount}
                onProjectClick={(project) => {
                  navigate(`/app/projects/${project.id}`);
                }}
                onProjectMove={(projectId, newWorkflowStatus) => {
                  updateProject.mutate({
                    projectId,
                    data: { workflowStatus: newWorkflowStatus as ProjectWorkflowStatus },
                  });
                }}
              />
            ) : viewMode === 'gantt' ? (
              <ProjectGantt
                projects={projects}
                getProjectExecutionCount={getProjectExecutionCount}
                onProjectClick={(project) => {
                  navigate(`/app/projects/${project.id}`);
                }}
                onDateRangeChange={(projectId, range) =>
                  updateProject
                    .mutateAsync({
                      projectId,
                      data: {
                        startDate: range.startDate,
                        targetDate: range.targetDate,
                      },
                    })
                    .then(() => undefined)
                }
              />
            ) : viewMode === 'table' ? (
              <ProjectTableView
                projects={projects}
                loading={isLoading}
                visibleColumns={visibleColumns}
                onProjectClick={(project) => navigate(`/app/projects/${project.id}`)}
                onRowContextMenu={handleTableRowContextMenu}
                selectionActions={(selected, close) => (
                  <ListActionButton
                    onClick={async () => {
                      const ok = await confirmAction({
                        title: t('project.archive.confirmTitle', { count: selected.length }),
                        description: t('project.archive.confirmDescription'),
                        confirmText: t('project.archive.label'),
                        cancelText: t('common.cancel'),
                      });
                      if (!ok) return;
                      await Promise.allSettled(
                        selected.map((project) =>
                          updateProject.mutateAsync({
                            projectId: project.id,
                            data: { status: 'archived' as const },
                          }),
                        ),
                      );
                      close();
                      refetch();
                    }}
                    title={t('project.archive.label')}
                    className="text-muted-foreground"
                  >
                    <Archive className="size-4" /> {t('project.archive.label')}
                  </ListActionButton>
                )}
              />
            ) : (
              <ProjectSimpleList
                projects={projects}
                loading={isLoading}
                getProjectExecutionCount={getProjectExecutionCount}
                onProjectClick={(project) => navigate(`/app/projects/${project.id}`)}
                selectionActions={(selected, close) => (
                  <ListActionButton
                    onClick={async () => {
                      const ok = await confirmAction({
                        title: t('project.archive.confirmTitle', { count: selected.length }),
                        description: t('project.archive.confirmDescription'),
                        confirmText: t('project.archive.label'),
                        cancelText: t('common.cancel'),
                      });
                      if (!ok) return;
                      await Promise.allSettled(
                        selected.map((project) =>
                          updateProject.mutateAsync({
                            projectId: project.id,
                            data: { status: 'archived' as const },
                          }),
                        ),
                      );
                      close();
                      refetch();
                    }}
                    title={t('project.archive.label')}
                    className="text-muted-foreground"
                  >
                    <Archive className="size-4" /> {t('project.archive.label')}
                  </ListActionButton>
                )}
              />
            )}
          </>
        )}

        {/* Pagination */}
        {total > 0 && (
          <div className="flex shrink-0 items-center justify-between gap-4 border-t border-border pt-2.5">
            <p className="text-2xs text-muted-foreground">
              {t('project.messages.pageShowing', { from, to, total })}
            </p>
            {totalPages > 1 && (
              <Pagination
                page={currentPage}
                onPageChange={handlePageChange}
                pageCount={totalPages}
                className="justify-end"
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
