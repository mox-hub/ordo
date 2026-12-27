/** 缺陷工作区 · screens/kanban 的列表和看板，写入仍走 Ordo。 */
import { conditionsToParams, paramsToConditions, CONDITION_PARAM_PREFIX } from '../hooks/issue-view-params';
import { useEffect, useState, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  Bug,
  AlertTriangle,
  List,
  Kanban,
  CalendarRange,
  TableProperties,
  Bot,
  Trash2,
  CircleDashed,
} from 'lucide-react';
import { IssueBoard } from '../components/issue-board';
import { KanbanToolbar } from '../components/kanban-toolbar';
import { viewFrom, groupingFrom } from '../components/kanban-model';
import { usePersistentToggle } from '@/shared/hooks/use-persistent-toggle';
import { StatsCard } from '@/shared/components/stats-card';
import { OIssueViews } from '@/components/aui/o-issue-views';
import { OIssueDisplayPopover } from '@/components/aui/o-issue-display';
import {
  OFilterCascadeButton,
  OFilterChipsRow,
  filterConditionSets,
  matchesConditionSets,
  countBy,
  normalizeFilterSelection,
  type FilterCondition,
  type FilterFieldDef,
} from '@/components/aui/o-issue-filter';
import { useIssueViews } from '../hooks/use-issue-views';
import { TASK_STATUS_VISUALS, TONE_TEXT_CLASS } from '@/shared/status/status-visuals';
import { useAllBugs, useDeleteTask, useUpdateTask } from '../hooks/use-project-tasks';
import { useProjectList } from '@/modules/project/hooks/use-project-list';
import type { Task } from '../api/issue-api';
import { useCreateDialogDeepLink } from '@/shared/components/create-dialog';
import { useAppStore } from '@/infrastructure/store/app-store';
import { ListActionButton } from '@/shared/components/data-list';
import { BugSimpleList } from '../components/bug-simple-list';
import { TaskTableView } from '../components/task-table-view';
import { TaskGantt } from '../components/task-gantt';
import { useActiveExecutionsMap } from '@/modules/execution/hooks/use-active-executions-map';
import { cn } from '@/lib/utils';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { useConfirm } from '@/shared/confirm/use-confirm';
import { EmptyState } from '@/shared/components/empty-state';
import { Button } from '@/components/aui/button';

type ViewMode = 'list' | 'board' | 'gantt' | 'table';
type GroupBy = 'none' | 'status' | 'severity' | 'project';
type Severity = 'critical' | 'high' | 'medium' | 'low';

const SEVERITY_DOT: Record<Severity, string> = {
  critical: 'bg-destructive',
  high: 'bg-accent-orange',
  medium: 'bg-accent-yellow',
  low: 'bg-muted-foreground/40',
};

/** severity 缺失时从 priority 推导（Bug 页统一口径） */
const severityOf = (bug: Task): Severity =>
  bug.severity ||
  (bug.priority === 'critical'
    ? 'critical'
    : bug.priority === 'high'
      ? 'high'
      : bug.priority === 'medium'
        ? 'medium'
        : 'low');

const AI_PAGE = 'bugs.bugs-list';

export function BugsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [viewMode, setViewMode] = useState<ViewMode>(() => viewFrom(params.get('view')));
  const [groupBy, setGroupBy] = useState<GroupBy>(() => groupingFrom(params.get('group'), 'severity'));
  const [tools, setTools] = useState(false);
  const [search, setSearch] = useState(() => params.get('q') ?? '');
  const [conditions, setConditions] = useState<FilterCondition[]>(() => paramsToConditions(params));
  const changeView = (next: ViewMode) => {
    setViewMode(next);
    if (next === 'board' && groupBy === 'none') setGroupBy('severity');
  };
  const statsCards = usePersistentToggle('bugs-page.stats');

  // Linear 风格 Display 选项
  const [orderBy, setOrderBy] = useState<string>('severity');
  const [orderDirection, setOrderDirection] = useState<'asc' | 'desc'>('desc');
  const [completedFilter, setCompletedFilter] = useState<'all' | 'active' | 'completed'>(() => {
    const state = params.get('completed');
    return state === 'active' || state === 'completed' ? state : 'all';
  });
  const [showSubIssues, setShowSubIssues] = useState(true);
  const [showEmptyGroups, setShowEmptyGroups] = useState(true);
  const [displayProperties, setDisplayProperties] = useState<Record<string, boolean>>({
    id: true,
    severity: true,
    status: true,
    assignee: true,
    priority: true,
    project: true,
    dueDate: true,
    labels: true,
    created: true,
    aiExecution: true,
  });

  const isAiFiltering = useMemo(() => {
    return conditions.some((c) => c.fieldId === 'aiExecution' && c.values.includes('active'));
  }, [conditions]);

  const toggleAiFilter = () => {
    if (isAiFiltering) {
      setConditions((prev) => prev.filter((c) => c.fieldId !== 'aiExecution'));
    } else {
      setConditions((prev) => [
        ...prev.filter((c) => c.fieldId !== 'aiExecution'),
        { id: 'cond-ai', fieldId: 'aiExecution', operator: 'is', values: ['active'] },
      ]);
    }
  };

  // 已保存视图：快照记忆当前页全部筛选 + 显示样式 + 分组（useIssueViews = 旧 useToolbarViews 移植）
  const toolbar = useIssueViews({
    key: 'bugs-page',
    defaults: [
      {
        id: 'all',
        name: t('common.all', '全部'),
        icon: 'bug',
        builtIn: true,
        snapshot: { search: '', conditions: [], viewMode: 'list', groupBy: 'severity' },
      },
    ],
    onApply: (snapshot) => {
      const snap = (snapshot ?? {}) as Partial<{
        search: string;
        conditions: FilterCondition[];
        status: string | string[];
        severity: string | string[];
        project: string | string[];
        viewMode: ViewMode;
        groupBy: GroupBy;
      }>;
      setSearch(snap.search ?? '');
      // 新快照直接恢复条件条；旧版快照（status/severity/project 数组）合成 is 条件兜底
      setConditions(
        Array.isArray(snap.conditions)
          ? snap.conditions
          : (
              [
                ['status', normalizeFilterSelection(snap.status)],
                ['severity', normalizeFilterSelection(snap.severity)],
                ['project', normalizeFilterSelection(snap.project)],
              ] as const
            ).flatMap(([fieldId, values]) =>
              values.length > 0
                ? [{ id: `legacy-${fieldId}`, fieldId, operator: 'is' as const, values }]
                : [],
            ),
      );
      const nextView = snap.viewMode ?? 'list';
      setViewMode(nextView);
      setGroupBy(
        nextView === 'board' && (snap.groupBy ?? 'none') === 'none' ? 'status' : (snap.groupBy ?? 'none'),
      );
    },
  });
  const { updateActiveSnapshot } = toolbar;

  useEffect(() => {
    updateActiveSnapshot({ search, conditions, viewMode, groupBy });
  }, [updateActiveSnapshot, search, conditions, viewMode, groupBy]);

  useEffect(() => {
    const next = new URLSearchParams(params);
    for (const key of Array.from(next.keys())) if (key.startsWith(CONDITION_PARAM_PREFIX)) next.delete(key);
    for (const [key, value] of conditionsToParams(conditions)) next.set(key, value);
    for (const [key, value] of [
      ['view', viewMode === 'list' ? '' : viewMode],
      ['group', groupBy === 'severity' ? '' : groupBy],
      ['q', search.trim()],
      ['completed', completedFilter === 'all' ? '' : completedFilter],
    ]) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    next.sort();
    if (next.toString() !== params.toString()) setParams(next, { replace: true, preventScrollReset: true });
  }, [params, setParams, conditions, viewMode, groupBy, search, completedFilter]);

  // 使用真实 API 获取所有 Bug
  const {
    data: bugsData,
    isLoading,
    isError,
    error,
    refetch,
  } = useAllBugs({
    pageSize: 1000,
  });

  // AI 执行活跃状态
  const { getIssueExecution, activeCount } = useActiveExecutionsMap();

  // 获取项目列表用于过滤
  const { data: projectsResponse } = useProjectList();
  const projects = useMemo(() => projectsResponse?.items ?? [], [projectsResponse]);
  const deleteTask = useDeleteTask();
  const queryClient = useQueryClient();
  const confirmAction = useConfirm();

  const allBugs = useMemo(() => bugsData?.data ?? [], [bugsData]);

  // 筛选字段定义（值选取面板与条件条共用；hint 为各值计数）
  const filterFields = useMemo<FilterFieldDef[]>(() => {
    const statusCounts = countBy(allBugs, (bug) => bug.status);
    const severityCounts = countBy(allBugs, severityOf);
    const projectCounts = countBy(allBugs, (bug) => bug.projectId);
    const aiActiveCounts = allBugs.filter((b) => getIssueExecution(b)?.isExecuting).length;
    return [
      {
        id: 'status',
        label: t('flat.status'),
        icon: <CircleDashed className="size-3.5" />,
        operators: ['is', 'isNot'],
        options: (['todo', 'in_progress', 'in_review', 'done', 'canceled'] as const).map((value) => {
          const visual = TASK_STATUS_VISUALS[value];
          const Icon = visual?.icon;
          return {
            value,
            label: t(`task.status.${value}`),
            icon: Icon ? <Icon className={`size-3.5 ${TONE_TEXT_CLASS[visual.tone]}`} /> : undefined,
            hint: statusCounts.get(value)?.toString(),
          };
        }),
      },
      {
        id: 'aiExecution',
        label: t('task.filter.aiExecutionGroup', 'AI 执行态'),
        icon: <Bot className="size-3.5" />,
        operators: ['is'],
        options: [
          {
            value: 'active',
            label: t('task.filter.aiActive', 'AI 接管执行中'),
            hint: aiActiveCounts.toString(),
          },
        ],
      },
      {
        id: 'severity',
        label: t('bugDetail.severityLabel'),
        icon: <AlertTriangle className="size-3.5" />,
        operators: ['is', 'isNot'],
        options: (['critical', 'high', 'medium', 'low'] as const).map((value) => ({
          value,
          label: t(`task.bug.severity.${value}`),
          icon: <span className={`size-2.5 shrink-0 rounded-full ${SEVERITY_DOT[value]}`} />,
          hint: severityCounts.get(value)?.toString(),
        })),
      },
      {
        id: 'project',
        label: t('task.filter.projectGroup', 'Project'),
        icon: <Bug className="size-3.5" />,
        operators: ['is', 'isNot'],
        searchable: true,
        options: projects.map((p) => ({
          value: p.id,
          label: p.name,
          hint: projectCounts.get(p.id)?.toString(),
        })),
      },
    ];
  }, [t, projects, allBugs, getIssueExecution]);

  const updateTask = useUpdateTask();

  const getProjectName = (projectId: string | null | undefined) => {
    if (!projectId) return t('common.noProject');
    return projects.find((p) => p.id === projectId)?.name || projectId;
  };

  // Filter bugs based on filters
  const matchedBugs = useMemo(() => {
    const statusSets = filterConditionSets(conditions, 'status');
    const severitySets = filterConditionSets(conditions, 'severity');
    const projectSets = filterConditionSets(conditions, 'project');
    const aiSets = filterConditionSets(conditions, 'aiExecution');

    const list = allBugs.filter((bug) => {
      if (!showSubIssues && bug.parentIssueId) return false;
      if (
        search &&
        !bug.title.toLowerCase().includes(search.toLowerCase()) &&
        !bug.id.toLowerCase().includes(search.toLowerCase()) &&
        !bug.shortId?.toLowerCase().includes(search.toLowerCase())
      ) {
        return false;
      }
      if (!matchesConditionSets(bug.status, statusSets)) {
        return false;
      }
      // AI 执行状态筛选
      if (aiSets.include.includes('active') && !getIssueExecution(bug)?.isExecuting) {
        return false;
      }
      // severity 缺失时从 priority 推导（severityOf 统一口径）
      if (!matchesConditionSets(severityOf(bug), severitySets)) {
        return false;
      }
      if (!matchesConditionSets(bug.projectId, projectSets)) {
        return false;
      }
      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      let res = 0;
      if (orderBy === 'priority' || orderBy === 'severity') {
        const sOrder: Record<string, number> = { critical: 4, high: 3, medium: 2, low: 1 };
        const key = (item: Task) => orderBy === 'severity' ? severityOf(item) : (item.priority ?? 'medium');
        res = (sOrder[key(a)] ?? 0) - (sOrder[key(b)] ?? 0);
      } else if (orderBy === 'dueDate') {
        const da = a.dueDate ? new Date(a.dueDate).getTime() : 0;
        const db = b.dueDate ? new Date(b.dueDate).getTime() : 0;
        res = da - db;
      } else if (orderBy === 'created') {
        const ca = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const cb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        res = ca - cb;
      } else if (orderBy === 'title') {
        res = a.title.localeCompare(b.title);
      }
      return orderDirection === 'desc' ? -res : res;
    });
    return sorted;
  }, [allBugs, search, conditions, getIssueExecution, showSubIssues, orderBy, orderDirection]);

  const filteredBugs = useMemo(
    () =>
      matchedBugs.filter((bug) => {
        const done = bug.status === 'done' || bug.status === 'canceled';
        return completedFilter === 'all' || (completedFilter === 'completed') === done;
      }),
    [matchedBugs, completedFilter],
  );

  // Statistics
  const stats = useMemo(() => {
    const critical = filteredBugs.filter((b) => b.severity === 'critical').length;
    const open = filteredBugs.filter((b) => b.status !== 'done' && b.status !== 'canceled').length;
    const resolved = filteredBugs.filter((b) => b.status === 'done').length;
    const aiExecuting = filteredBugs.filter((b) => getIssueExecution(b)?.isExecuting).length;
    return { critical, open, resolved, aiExecuting };
  }, [filteredBugs, getIssueExecution]);

  const handleBugClick = (bug: Task) => {
    navigate(`/app/bugs/${bug.id}`);
  };

  const openCreateDialog = useAppStore((s) => s.openCreateDialog);
  useCreateDialogDeepLink({ type: 'bug' });

  const deleteSelection = async (selected: Task[], close: () => void) => {
    const ok = await confirmAction({
      title: t('task.selection.confirmTitle', { count: selected.length }),
      description: t('task.bug.selection.confirmDescription'),
      confirmText: t('task.selection.confirmText'),
      cancelText: t('task.selection.cancelText'),
      variant: 'destructive',
    });
    if (!ok) return;
    await Promise.allSettled(selected.map((bug) => deleteTask.mutateAsync(bug.id)));
    close();
    queryClient.invalidateQueries({ queryKey: ['bugs'] });
    refetch();
  };

  return (
    <div
      className="ui-kbn ordo-kanban-screen"
      data-ai-page={AI_PAGE}
      data-ai-component={`${AI_PAGE}.shell`}
      data-ai-role="page"
    >
      <KanbanToolbar
        bugs
        aiId={AI_PAGE}
        view={viewMode}
        tasks={matchedBugs}
        change={changeView}
        scope={completedFilter}
        setScope={setCompletedFilter}
        toolsOpen={tools}
        toggleTools={() => setTools((v) => !v)}
        statsVisible={statsCards.visible}
        toggleStats={statsCards.toggle}
        onCreate={() => openCreateDialog({ type: 'bug' })}
      >
        <OFilterCascadeButton
          aiId="task.bugs-list"
          fields={filterFields}
          conditions={conditions}
          onChange={setConditions}
          badge={conditions.filter((c) => c.values.length > 0).length}
          search={{
            value: search,
            onChange: setSearch,
            placeholder: t('task.bug.filter.searchPlaceholder'),
          }}
          label={t('common.filters', 'Filter')}
        />
        <OIssueDisplayPopover
          aiId="task.bugs-list"
          title={t('viewDisplay.display', 'Display')}
          label={t('viewDisplay.display', 'Display')}
          viewMode={viewMode}
          onViewModeChange={(v) => {
            setViewMode(v as ViewMode);
            if (v === 'board' && groupBy === 'none') setGroupBy('severity');
          }}
          viewOptions={[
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
              value: 'gantt',
              label: t('viewDisplay.views.gantt', 'Gantt'),
              icon: <CalendarRange className="size-3.5" />,
            },
            {
              value: 'table',
              label: t('viewDisplay.views.table', 'Table'),
              icon: <TableProperties className="size-3.5" />,
            },
          ]}
          groupBy={groupBy}
          onGroupByChange={(g) => setGroupBy(g as GroupBy)}
          groupByOptions={[
            ...(viewMode !== 'board'
              ? [{ value: 'none', label: t('viewDisplay.groupOptions.none', 'No grouping') }]
              : []),
            { value: 'status', label: t('viewDisplay.groupOptions.status', 'Status') },
            { value: 'severity', label: t('viewDisplay.groupOptions.severity', 'Severity') },
            { value: 'project', label: t('viewDisplay.groupOptions.project', 'Project') },
          ]}
          orderBy={orderBy}
          onOrderByChange={setOrderBy}
          orderByOptions={[
            { value: 'severity', label: t('tablePilot.severity') },
            { value: 'priority', label: t('viewDisplay.orderOptions.priority', 'Priority') },
            { value: 'dueDate', label: t('viewDisplay.orderOptions.dueDate', 'Due date') },
            { value: 'created', label: t('viewDisplay.orderOptions.created', 'Created') },
            { value: 'title', label: t('viewDisplay.orderOptions.title', 'Title') },
          ]}
          orderDirection={orderDirection}
          onOrderDirectionToggle={() => setOrderDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'))}
          completedFilter={completedFilter}
          onCompletedFilterChange={setCompletedFilter}
          showSubIssues={showSubIssues}
          onShowSubIssuesChange={setShowSubIssues}
          showEmptyGroups={showEmptyGroups}
          onShowEmptyGroupsChange={setShowEmptyGroups}
          displayProperties={displayProperties}
          onToggleDisplayProperty={(key) =>
            setDisplayProperties((prev) => ({ ...prev, [key]: !prev[key] }))
          }
          availableProperties={Object.keys(displayProperties).map((key) => ({ key, label: key==='aiExecution'?t('task.filter.aiExecutionGroup'):t('tablePilot.'+key, key) }))}
        />
      </KanbanToolbar>
      {/* Stats Cards（默认隐藏，header 幽灵按钮切换） */}
      {statsCards.visible ? (
        <div className="shrink-0 border-b border-border/60 bg-background px-5 py-4">
          <StatsCard
            items={[
              {
                key: 'critical',
                value: stats.critical,
                label: t('task.bug.severity.critical'),
                icon: AlertTriangle,
                tone: 'red',
              },
              {
                key: 'open',
                value: stats.open,
                label: t('task.bug.status.open'),
                icon: Bug,
                tone: 'blue',
              },
              {
                key: 'resolved',
                value: stats.resolved,
                label: t('task.bug.resolved'),
                icon: CheckCircle2,
                tone: 'green',
              },
            ]}
            columns={3}
          />
        </div>
      ) : null}

      {tools && (
        <div className="ordo-view-tools" data-ai-component={AI_PAGE + '.context-bar'} data-ai-role="filter">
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
          <button
            type="button"
            data-ai-action="bugs.bugs-list.active-executions.toggle"
            onClick={toggleAiFilter}
            aria-pressed={isAiFiltering}
            className={cn(
              'inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium transition-all select-none shadow-xs',
              isAiFiltering
                ? 'border border-accent-purple bg-accent-purple text-white shadow-xs font-semibold'
                : activeCount > 0
                  ? 'border border-accent-purple/40 bg-accent-purple/10 text-accent-purple hover:bg-accent-purple/20'
                  : 'border border-border/60 bg-card text-muted-foreground hover:border-accent-purple/30 hover:text-foreground',
            )}
            title={
              isAiFiltering
                ? t('viewDisplay.aiFilter.cancelFilterTooltipBug', '点击取消筛选 AI 执行 Bug')
                : t('viewDisplay.aiFilter.filterTooltipBug', '点击一键筛选正在 AI 执行的 Bug')
            }
          >
            <Bot className={cn('size-3.5', activeCount > 0 && !isAiFiltering && 'animate-pulse')} />
            <span>
              {activeCount > 0
                ? t('viewDisplay.aiFilter.executingCount', { count: activeCount })
                : t('viewDisplay.aiFilter.executing', 'AI 执行中')}
              {isAiFiltering ? ` (${t('viewDisplay.aiFilter.filtered', '已筛选')})` : ''}
            </span>
          </button>
        </div>
      )}

      {/* 筛选条件条（Linear 形态，单开一行；有条件才占行） */}
      {conditions.length > 0 ? (
        <OFilterChipsRow
          aiId="task.bugs-list.filter-chips"
          className="mx-5 mb-2 mt-2"
          fields={filterFields}
          conditions={conditions}
          onChange={setConditions}
          onSaveToView={() => updateActiveSnapshot({ search, conditions, viewMode, groupBy })}
          onSaveAsNewView={(name) => toolbar.createView(name)}
        />
      ) : null}

      {/* Content（错误态优先于一切空态：请求失败不得渲染「暂无 Bug」误导用户） */}
      {bugsData && bugsData.meta?.total > allBugs.length && (
        <p role="status" className="px-4 text-xs">
          {t('flat.partial', { loaded: allBugs.length, total: bugsData.meta.total })}
        </p>
      )}
      <div
        className={
          viewMode === 'board'
            ? 'min-h-0 flex-1'
            : viewMode === 'list'
              ? 'ui-kbn__list'
              : 'min-h-0 flex-1 overflow-auto px-4'
        }
      >
        <div className={viewMode === 'board' ? 'h-full w-full' : 'w-full'}>
          {isError ? (
            <EmptyState
              title={t('common.loadFailed', '加载失败')}
              description={error instanceof Error ? error.message : String(error)}
              action={
                <Button size="sm" variant="secondary" onClick={() => refetch()}>
                  {t('common.retry', '重试')}
                </Button>
              }
            />
          ) : !isLoading && !filteredBugs.length ? (
            <EmptyState
              title={allBugs.length ? t('flat.noMatch') : t('flat.noBugs')}
              description={allBugs.length ? undefined : t('flat.reportFirst')}
              action={
                allBugs.length ? (
                  <Button
                    onClick={() => {
                      setSearch('');
                      setConditions([]);
                      setCompletedFilter('all');
                      setShowSubIssues(true);
                    }}
                  >
                    {t('common.clearFilters')}
                  </Button>
                ) : undefined
              }
            />
          ) : viewMode === 'list' ? (
            <BugSimpleList
              bugs={filteredBugs}
              loading={isLoading}
              onBugClick={handleBugClick}
              groupBy={groupBy}
              getProjectName={getProjectName}
              getAiExecution={getIssueExecution}
              onGroupCreate={(key) =>
                openCreateDialog({
                  type: 'bug',
                  projectId: groupBy === 'project' && key !== 'none' ? key : undefined,
                })
              }
              selectionActions={(selected, close) => (
                <ListActionButton
                  onClick={() => void deleteSelection(selected, close)}
                  title={t('common.delete')}
                  className="text-destructive"
                >
                  <Trash2 className="size-4" /> {t('common.delete')}
                </ListActionButton>
              )}
            />
          ) : viewMode === 'board' ? (
            <IssueBoard
              bugs
              tasks={filteredBugs}
              loading={isLoading}
              projects={projects}
              groupBy={groupBy === 'none' ? 'severity' : groupBy}
              onTaskClick={handleBugClick}
              getAiExecution={getIssueExecution}
              showEmpty={showEmptyGroups}
              orderKey={orderBy + orderDirection}
            />
          ) : viewMode === 'gantt' ? (
            <TaskGantt
              tasks={filteredBugs}
              onTaskClick={handleBugClick}
              getAiExecution={getIssueExecution}
              onDateRangeChange={(issueId, range) =>
                updateTask
                  .mutateAsync({
                    issueId,
                    data: {
                      startDate: range.startDate,
                      dueDate: range.dueDate,
                    },
                  })
                  .then(() => undefined)
              }
            />
          ) : (
            <TaskTableView
              selectionScope={JSON.stringify([search, conditions, showSubIssues, completedFilter])}
              sorting={{orderBy,orderDirection}}
              onSortChange={(by,direction)=>{setOrderBy(by);setOrderDirection(direction)}}
              tasks={filteredBugs}
              loading={isLoading}
              onTaskClick={handleBugClick}
              contextMenuKind="bug"
              displayProperties={displayProperties}
              getAiExecution={getIssueExecution}
              getProjectName={getProjectName}
              selectionActions={(selected, close) => (
                <ListActionButton
                  onClick={() => void deleteSelection(selected, close)}
                  title={t('common.delete')}
                  className="text-destructive"
                >
                  <Trash2 className="size-4" /> {t('common.delete')}
                </ListActionButton>
              )}
            />
          )}
        </div>
      </div>
    </div>
  );
}
