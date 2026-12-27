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
import { useEffect, useState } from 'react';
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
import { projectApi, type Project } from '../api/project-api';
import { usePagedTable } from '@/shared/components/use-paged-table';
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
  Search,
  Columns3,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ListActionButton } from '@/shared/components/data-list';
import { useConfirm } from '@/shared/confirm/use-confirm';
import { getEntityIcon } from '@/shared/entity-icons/entity-icons';
import { toast } from '@/components/aui/toaster';
import { FolderHeading } from '@/shared/layout/affectui/collection';
import '@/shared/layout/delivery.css';
import { CORE_AI_PAGE_IDS } from '@/shared/layout/ai-identifiers';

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
  { key: 'icon', label: t('project.columns.icon') },
  { key: 'name', label: t('project.columns.name') },
  { key: 'health', label: t('project.columns.health') },
  { key: 'priority', label: t('project.columns.priority') },
  { key: 'owner', label: t('project.columns.owner') },
  { key: 'members', label: t('project.columns.members') },
  { key: 'start', label: t('project.columns.start') },
  { key: 'target', label: t('project.columns.target') },
  { key: 'progress', label: t('project.columns.progress') },
  { key: 'updated', label: t('project.columns.updated') },
  { key: 'status', label: t('project.columns.status') },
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
    defaults: [
      {
        id: 'active',
        name: t('project.status.active', 'Active'),
        icon: 'folder',
        builtIn: true,
        snapshot: {
          q: '',
          filterState: { status: ['active'] } as FilterState,
          viewStyle: 'list',
        },
      },
    ],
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
  const [archiving,setArchiving]=useState(false);
  const tableState=usePagedTable(projects,JSON.stringify([viewMode,filters.q,filters.filters]));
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
    setVisibleColumns(
      getColumnOptions(t)
        .map((option) => option.key)
        .filter((column) => next.includes(column)),
    );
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

  const activeFilterCount = Object.values(currentFilterState).reduce(
    (count, values) => count + (values?.length ?? 0),
    0,
  );

  return (
    <div
      className="ui-as-page p4-main p4-projects"
      data-ai-page={AI_PAGE}
      data-ai-component={`${AI_PAGE}.shell`}
      data-ai-role="page"
    >
      <FolderHeading
        title={t('project.title')}
        actions={
          <>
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
          </>
        }
      />
      <p className="ui-as-page-sub">
        {t('task.pagination.total', { total })} · {t('flat.p4Introduce')}
      </p>
      <div className="p4-bar" data-ai-component={AI_PAGE + '.context-bar'} data-ai-role="filter">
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
            {
              value: 'list',
              label: t('viewDisplay.views.list', 'List'),
              icon: <List className="size-3.5" />,
            },
            {
              value: 'board',
              label: t('viewDisplay.views.board', 'Board'),
              icon: <Kanban className="size-3.5" />,
            },
            {
              value: 'table',
              label: t('viewDisplay.views.table', 'Table'),
              icon: <TableProperties className="size-3.5" />,
            },
            {
              value: 'gantt',
              label: t('viewDisplay.views.gantt', 'Gantt'),
              icon: <CalendarRange className="size-3.5" />,
            },
          ]}
          aria-label={t('viewDisplay.display', 'Display')}
        />
        <div className="p4-filters">
          {activeCount > 0 ? (
            <span
              className="inline-flex h-7 items-center gap-1.5 rounded-md bg-accent-purple/10 px-2 text-xs font-medium text-accent-purple"
              title={t('project.messages.aiExecutingTooltip')}
            >
              <Bot className="size-3.5" />
              <span>{t('project.messages.aiExecutingCount', { count: activeCount })}</span>
            </span>
          ) : null}
          <TextField
            size="sm"
            className="p4-search"
            prefix={<Search size={14} />}
            placeholder={t('flat.p4ProjectName')}
            value={filters.q ?? ''}
            onChange={(e) => applyFilterState(currentFilterState, e.target.value)}
          />
          {/* 筛选（旧 ContextMenu 等价：搜索 + 分组 checkbox，keepOpen 多选） */}
          <DropdownMenu
            align="end"
            aria-label={t('common.filters', 'Filters')}
            header={
              <div className="px-2 pb-1 pt-1">
                <TextField
                  value={filterSearch}
                  onChange={(e) => setFilterSearch(e.target.value)}
                  placeholder={t('flat.p4FilterCandidates')}
                  size="sm"
                  prefix={<Search className="size-3.5 text-muted-foreground" />}
                  aria-label={t('flat.p4FilterCandidates')}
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
              checked: (viewMode==='table' && column.key==='name') || visibleColumns.includes(column.key),
              disabled: viewMode==='table' && column.key==='name',
              onSelect: () => toggleColumn(column.key),
            }))}
          />
        </div>
      </div>

      {/* Content：主区自滚动（PageShell flex 链灭后等价结构）；空态由页面统一接管 */}
      <div className="p4-content">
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
              <AlertDescription>{error?.message ?? t('project.messages.loadError')}</AlertDescription>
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
                pagination={{ page: currentPage, pageSize, total, onPageChange: handlePageChange }}
                tableState={tableState}
                onUpdate={updateProject.mutate}
                owners={membersData?.items}
                projects={projects}
                loading={isLoading}
                visibleColumns={visibleColumns}
                onProjectClick={(project) => navigate(`/app/projects/${project.id}`)}
                onRowContextMenu={handleTableRowContextMenu}
                selectionActions={(selected, close) => (
                  <ListActionButton disabled={archiving}
                    onClick={async () => {
                      const ok = await confirmAction({
                        title: t('project.archive.confirmTitle', { count: selected.length }),
                        description: t('project.archive.confirmDescription'),
                        confirmText: t('project.archive.label'),
                        cancelText: t('common.cancel'),
                      });
                      if (!ok) return;
                      setArchiving(true);
                      try {
                        const outside = selected.filter(item => !projects.some(current=>current.id===item.id));
                        const checks = await Promise.allSettled(outside.map(item => projectApi.getDetail(item.id)));
                        if (checks.some((result, index) => result.status==='rejected' ||
                          result.value.id !== outside[index].id || result.value.status!==outside[index].status ||
                          result.value.updatedAt!==outside[index].updatedAt)) {
                          toast.error(t('tablePilot.archiveBlocked'));
                          close();
                          return;
                        }
                        const results = await Promise.allSettled(
                          selected.map((project) =>
                            updateProject.mutateAsync({
                              projectId: project.id,
                              data: { status: 'archived' as const },
                            }),
                          ),
                        );
                        if (results.some((r) => r.status === 'rejected')) toast.error(t('flat.p4ArchiveFail'));
                        close();
                        void refetch();
                      } finally {
                        setArchiving(false);
                      }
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
                className="p4-project-list"
                visibleColumns={visibleColumns}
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
                      const results = await Promise.allSettled(
                        selected.map((project) =>
                          updateProject.mutateAsync({
                            projectId: project.id,
                            data: { status: 'archived' as const },
                          }),
                        ),
                      );
                      if (results.some((r) => r.status === 'rejected')) toast.error(t('flat.p4ArchiveFail'));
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
        {total > 0 && viewMode!=='table' && (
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
