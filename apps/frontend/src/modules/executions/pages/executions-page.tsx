import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  Activity,
  Ban,
  Bot,
  CheckCircle2,
  XCircle,
  Clock,
  DollarSign,
  ExternalLink,
  FileText,
  List,
  SearchX,
  TableProperties,
  Target,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/aui/button';
import { SegmentedControl } from '@/components/aui/segmented-control';
import type { ContextMenuItem as MenuItem } from '@/components/aui/context-menu';
import { EmptyState } from '@/shared/components/empty-state';
import { FavoriteToggle } from '@/shared/components/favorite-toggle';
import { StatsCard, type StatsCardItem } from '@/shared/components/stats-card';
import { OIssueViews } from '@/components/aui/o-issue-views';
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
import {
  isTerminalRunStatus,
  executionApi,
  useExecutionRuns,
  type ExecutionRunRecord,
  type ExecutionRunStatus,
} from '../api/execution-api';
import { useExecutionViews } from '../hooks/use-execution-views';
import { RunDetailsDialog } from '../components/run-details-dialog';
import { RunOverviewCard } from '../components/run-overview-card';
import { RunWaterfall } from '../components/run-waterfall';
import { ExecutionTableView } from '../components/execution-table-view';
import { RUN_STATUS_CONFIG } from '../components/run-status';
import { projectApi } from '@/modules/project/api/project-api';
import { api } from '@/infrastructure/api-client';
import { AlertDialog } from '@/components/aui/dialog';
import { useNarrowPane } from '@/shared/layout/use-narrow-pane';
import { RunTrace } from '../components/run-trace';
import { toast } from '@/components/aui/toaster';
import '@/shared/layout/affectui/agent-executions.css';
import './executions-page.css';
import { usePersistentToggle } from '@/shared/hooks/use-persistent-toggle';

const STATUS_KEYS = Object.keys(RUN_STATUS_CONFIG) as ExecutionRunStatus[];

/** 视图形态词表（CAP-A-29 扩展切片：执行记录 waterfall(列表)/table 双档；快照键沿用 'list'） */
type ViewMode = 'list' | 'table';

const AI_PAGE = 'executions.list';

/**
 * 状态视觉映射见 components/run-status.tsx（执行 run 状态 ≠ 任务状态，独立口径）。
 */

// 主页面组件
export function ExecutionsPage() {
  const navigate = useNavigate();
  const { t } = useTranslation();

  // 筛选状态（批 9：条件条口径，旧单选 status/agent/project 快照经 normalize 兜底迁移）
  const [search, setSearch] = useState('');
  const [conditions, setConditions] = useState<FilterCondition[]>([]);
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [detailRunId, setDetailRunId] = useState<string | null>(null);
  const [overviewRun, setOverviewRun] = useState<ExecutionRunRecord | null>(null);

  // 快捷统计卡显隐（持久化）
  const stats = usePersistentToggle('executions-page.stats');

  // 筛选集合派生（include/exclude 双向）
  const statusSets = useMemo(() => filterConditionSets(conditions, 'status'), [conditions]);
  const agentSets = useMemo(() => filterConditionSets(conditions, 'agent'), [conditions]);
  const projectSets = useMemo(() => filterConditionSets(conditions, 'project'), [conditions]);

  // 数据查询（服务端单值契约：status/projectId 仅在单选时直传，多值由客户端过滤兜底）
  const { data, isLoading, isError, refetch } = useExecutionRuns({
    projectId: projectSets.include.length === 1 ? projectSets.include[0] : undefined,
    status: statusSets.include.length === 1 ? statusSets.include[0] : undefined,
    limit: 100,
  });

  // 获取项目列表
  const { data: projectsData } = useQuery({
    queryKey: ['project-list'],
    queryFn: () => projectApi.getList({ pageSize: 100 }),
  });
  const projects = useMemo(() => projectsData?.items ?? [], [projectsData]);

  // 获取 AI 成员列表（V3：subjectId 即 Member.id，客户端按此过滤）
  const { data: agentsData } = useQuery({
    queryKey: ['ai-members', 'filter'],
    queryFn: () =>
      api.get<{ data: { id: string; displayName: string }[]; total: number }>('/members', {
        type: 'ai_agent',
        limit: 100,
      }),
  });
  const agents = useMemo(() => agentsData?.data ?? [], [agentsData]);

  const runs = useMemo(() => data?.runs ?? [], [data]);

  // 客户端补充过滤（多值条件 / 排除算子 / 搜索；服务端单值参数之外的兜底口径）
  const filteredRuns = useMemo(
    () =>
      runs.filter((r) => {
        if (!matchesConditionSets(r.status, statusSets)) return false;
        if (!matchesConditionSets(r.subjectId, agentSets)) return false;
        if (!matchesConditionSets(r.project?.id, projectSets)) return false;
        if (search) {
          const keyword = search.toLowerCase();
          if (!r.goal.toLowerCase().includes(keyword) && !r.issue?.title?.toLowerCase().includes(keyword)) {
            return false;
          }
        }
        return true;
      }),
    [runs, statusSets, agentSets, projectSets, search],
  );

  // 快捷统计卡（KPI 派生自当前项目/状态口径下的 runs）
  const statsItems = useMemo<StatsCardItem[]>(() => {
    const runningCount = runs.filter((r) => r.status === 'in_progress').length;
    const completedCount = runs.filter((r) => r.status === 'completed').length;
    const failedCount = runs.filter((r) => r.status === 'failed' || r.status === 'blocked').length;
    const totalCost = runs.some((r) => r.totalCost == null)
      ? null
      : runs.reduce((sum, r) => sum + (r.totalCost ?? 0), 0);
    const successRate =
      runs.length > 0 ? Math.round((completedCount / (completedCount + failedCount || 1)) * 100) : 0;
    return [
      { key: 'total', value: runs.length, label: t('execution.kpi.total'), icon: Activity },
      { key: 'running', value: runningCount, label: t('execution.kpi.running'), icon: Clock, tone: 'blue' },
      {
        key: 'completed',
        value: completedCount,
        label: t('execution.kpi.completed'),
        icon: CheckCircle2,
        tone: 'green',
      },
      { key: 'failed', value: failedCount, label: t('execution.kpi.failed'), icon: XCircle, tone: 'red' },
      {
        key: 'successRate',
        value: completedCount + failedCount ? `${successRate}%` : '—',
        label: t('execution.kpi.successRate'),
        icon: Target,
        tone: 'yellow',
      },
      {
        key: 'cost',
        value: totalCost == null ? '—' : '$' + totalCost.toFixed(2),
        label: t('execution.kpi.cost'),
        icon: DollarSign,
        tone: 'purple',
      },
    ];
  }, [runs, t]);

  // 筛选字段定义（值面板与条件条共用；hint 为各值计数）
  const filterFields = useMemo<FilterFieldDef[]>(() => {
    const statusCounts = countBy(runs, (r) => r.status);
    const agentCounts = countBy(runs, (r) => r.subjectId);
    const projectCounts = countBy(runs, (r) => r.project?.id);
    return [
      {
        id: 'status',
        label: t('execution.filter.statusGroup'),
        icon: <Activity className="size-3.5" />,
        operators: ['is', 'isNot'],
        options: STATUS_KEYS.map((status) => {
          const cfg = RUN_STATUS_CONFIG[status];
          const Icon = cfg.icon;
          return {
            value: status,
            label: t(`runDetails.status.${status}`),
            icon: <Icon className={cn('size-3.5', cfg.color)} />,
            hint: statusCounts.get(status)?.toString(),
          };
        }),
      },
      {
        id: 'agent',
        label: t('execution.filter.agentGroup'),
        icon: <Bot className="size-3.5" />,
        operators: ['is', 'isNot'],
        searchable: true,
        options: [
          ...agents.map((a) => ({
            value: a.id,
            label: a.displayName,
            hint: agentCounts.get(a.id)?.toString(),
          })),
        ],
      },
      {
        id: 'project',
        label: t('execution.filter.projectGroup'),
        icon: <Target className="size-3.5 text-accent-blue" />,
        operators: ['is', 'isNot'],
        searchable: true,
        options: projects.map((p) => ({
          value: p.id,
          label: p.name,
          hint: projectCounts.get(p.id)?.toString(),
        })),
      },
    ];
  }, [t, runs, agents, projects]);

  // 已保存视图：快照记忆当前页全部筛选 + 视图形态（useExecutionViews = 批 7 use-issue-views 同源移植）
  const toolbar = useExecutionViews({
    key: 'executions-page',
    defaults: [
      {
        id: 'all',
        name: t('common.all'),
        icon: 'list',
        builtIn: true,
        snapshot: { search: '', conditions: [], viewMode: 'list' },
      },
    ],
    onApply: (snapshot) => {
      const snap = (snapshot ?? {}) as Partial<{
        search: string;
        conditions: FilterCondition[];
        status: ExecutionRunStatus | 'all';
        agent: string;
        project: string;
        viewMode: ViewMode;
      }>;
      setSearch(snap.search ?? '');
      // 新快照直接恢复条件条；旧版单选快照（status/agent/project 单值）合成 is 条件兜底
      setConditions(
        Array.isArray(snap.conditions)
          ? snap.conditions
          : (
              [
                ['status', normalizeFilterSelection(snap.status)],
                ['agent', normalizeFilterSelection(snap.agent)],
                ['project', normalizeFilterSelection(snap.project)],
              ] as const
            ).flatMap(([fieldId, values]) =>
              values.length > 0
                ? [{ id: `legacy-${fieldId}`, fieldId, operator: 'is' as const, values }]
                : [],
            ),
      );
      setViewMode(snap.viewMode ?? 'list');
    },
  });
  const { updateActiveSnapshot } = toolbar;

  useEffect(() => {
    updateActiveSnapshot({ search, conditions, viewMode });
  }, [updateActiveSnapshot, search, conditions, viewMode]);

  const [params, setParams] = useSearchParams();
  const selected = params.get('run');
  const { ref, narrow } = useNarrowPane(990);
  const selectRun = (id?: string) =>
    setParams(
      (prev) => {
        if (id) prev.set('run', id);
        else prev.delete('run');
        return prev;
      },
      { replace: !!selected },
    );
  const [cancel, setCancel] = useState<ExecutionRunRecord>();
  const client = useQueryClient();

  const rowMenuItems = useCallback((run: ExecutionRunRecord): MenuItem[] => {
    const items: MenuItem[] = [
      {
        label: t('runDetails.viewDetail'),
        icon: <FileText className="size-3.5" />,
        onSelect: () => setDetailRunId(run.id),
      },
      {
        label: t('runDetails.card.title'),
        icon: <ExternalLink className="size-3.5" />,
        onSelect: () => setOverviewRun(run),
      },
    ];
    if (run.acceptanceId) {
      items.push({
        label: t('execution.row.viewAcceptance'),
        icon: <Target className="size-3.5" />,
        onSelect: () => navigate(`/app/acceptance/${run.acceptanceId}`),
      });
    }
    if (!isTerminalRunStatus(run.status)) {
      items.push({
        label: t('execution.row.cancel'),
        icon: <Ban className="size-3.5" />,
        danger: true,
        divider: true,
        onSelect: () => setCancel(run),
      });
    }
    return items;
  }, [navigate,t]);

  const clearFilters = () => {
    setSearch('');
    setConditions([]);
  };

  const hasActiveFilters = search.trim() !== '' || conditions.some((c) => c.values.length > 0);

  return (
    <div
      ref={ref}
      className="ordo-executions"
      data-inspect={!!selected || undefined}
      data-narrow={narrow || undefined}
      data-ai-page={AI_PAGE}
      data-ai-component={`${AI_PAGE}.shell`}
      data-ai-role="page"
    >
      {(!selected || !narrow) && (
        <div className="ui-aex">
          <header className="ui-aex-head">
            <div className="flex min-w-0 items-center gap-2">
              <h1 className="ui-aex-head__title">{t('flat.runLedger')}</h1>
              <span className="ui-aex-num text-xs text-muted-foreground">{filteredRuns.length}</span>
            </div>
            <div className="ui-aex-head__acts">
              <FavoriteToggle label={t('nav.executions').toString().trim()} aiId={AI_PAGE} />
              <Button
                variant="ghost"
                size="sm"
                icon={<Activity className="size-3.5" />}
                title={t('execution.stats.toggle', '快捷统计')}
                onClick={stats.toggle}
                className="text-muted-foreground"
                data-ai-component={`${AI_PAGE}.stats-toggle`}
                data-ai-action={`${AI_PAGE}.stats-toggle.click`}
              >
                {t('execution.stats.toggle', '快捷统计')}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                icon={<Bot className="size-3.5" />}
                onClick={() => navigate('/app/settings/mcp')}
                data-ai-component={`${AI_PAGE}.agent-console`}
                data-ai-action={`${AI_PAGE}.agent-console.click`}
              >
                {t('execution.agentConsole', 'Agent 接入')}
              </Button>
            </div>
          </header>

          {/* 统计卡区（默认隐藏，页头幽灵按钮切换） */}
          {stats.visible ? (
            <div className="shrink-0 border-b border-border/60 bg-background px-5 py-4">
              <StatsCard items={statsItems} columns={6} />
            </div>
          ) : null}

          {/* Toolbar（screens 安静工具行：视图 pills | 视图样式 | 筛选） */}
          <header
            className="ordo-run-tools"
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
                { value: 'list', label: t('flat.runWaterfall'), icon: <List className="size-3.5" /> },
                {
                  value: 'table',
                  label: t('viewDisplay.views.table', 'Table'),
                  icon: <TableProperties className="size-3.5" />,
                },
              ]}
              aria-label={t('viewDisplay.display', 'Display')}
            />
            <div className="ml-auto flex shrink-0 items-center gap-2">
              <OFilterCascadeButton
                aiId={AI_PAGE}
                fields={filterFields}
                conditions={conditions}
                onChange={setConditions}
                badge={conditions.filter((c) => c.values.length > 0).length}
                search={{
                  value: search,
                  onChange: setSearch,
                  placeholder: t('execution.filter.searchPlaceholder'),
                }}
                label={t('common.filters', 'Filter')}
              />
            </div>
          </header>

          {/* 筛选条件条（Linear 形态，单开一行；有条件才占行） */}
          {conditions.length > 0 ? (
            <OFilterChipsRow
              aiId={`${AI_PAGE}.filter-chips`}
              className="mx-5 mb-2 mt-2"
              fields={filterFields}
              conditions={conditions}
              onChange={setConditions}
              onSaveToView={() => updateActiveSnapshot({ search, conditions, viewMode })}
              onSaveAsNewView={(name) => toolbar.createView(name)}
            />
          ) : null}

          {/* 内容区：空态由页面接管（区分「无记录」与「筛选无结果」）；瀑布 = 列表视图 */}
          <div className="ui-aex__scroll">
            {isError ? (
              <p role="alert" className="p-5">
                {t('runDetails.loadFailed')}{' '}
                <Button variant="secondary" size="sm" onClick={() => refetch()}>
                  {t('common.retry')}
                </Button>
              </p>
            ) : !isLoading && filteredRuns.length === 0 ? (
              !hasActiveFilters ? (
                <EmptyState
                  variant="page"
                  icon={Activity}
                  title={t('execution.empty.none')}
                  description={t('execution.empty.noneDesc')}
                  action={
                    <Button variant="secondary" size="sm" onClick={() => navigate('/app/tasks')}>
                      {t('execution.empty.goTasks')}
                    </Button>
                  }
                />
              ) : (
                <EmptyState
                  icon={SearchX}
                  title={t('execution.empty.filtered')}
                  description={t('execution.empty.filteredDesc')}
                  action={
                    hasActiveFilters ? (
                      <Button variant="secondary" size="sm" onClick={clearFilters}>
                        {t('common.filterClear')}
                      </Button>
                    ) : undefined
                  }
                />
              )
            ) : viewMode === 'table' ? (
              <ExecutionTableView
                scope={JSON.stringify([search, conditions])}
                runs={filteredRuns}
                loading={isLoading}
                onRunClick={(run) => selectRun(run.id)}
                onRowContextMenu={rowMenuItems}
              />
            ) : (
              <RunWaterfall
                runs={filteredRuns}
                loading={isLoading}
                onRunClick={(run) => selectRun(run.id)}
                selected={selected}
                onRowContextMenu={rowMenuItems}
              />
            )}
          </div>
        </div>
      )}
      {selected && (
        <RunTrace
          key={selected}
          id={selected}
          runs={runs}
          select={selectRun}
          inspect={() => setDetailRunId(selected)}
          close={() => selectRun()}
        />
      )}
      <AlertDialog
        open={!!cancel}
        onOpenChange={(open) => {
          if (!open) setCancel(undefined);
        }}
        title={t('flat.runConfirm')}
        danger
        description={cancel?.goal}
        confirmLabel={t('execution.row.cancel')}
        cancelLabel={t('common.back')}
        onConfirm={async () => {
          if (!cancel) return;
          try {
            await executionApi.cancel(cancel.id);
            await client.invalidateQueries({ queryKey: ['executions'] });
          } catch (e) {
            toast.error(e instanceof Error ? e.message : t('flat.inFail'));
            throw e;
          }
        }}
      />
      <RunDetailsDialog
        runId={detailRunId}
        open={!!detailRunId}
        onOpenChange={(open) => {
          if (!open) setDetailRunId(null);
        }}
      />

      {overviewRun ? (
        <RunOverviewCard
          run={overviewRun}
          open
          onOpenChange={(open) => {
            if (!open) setOverviewRun(null);
          }}
        />
      ) : null}
    </div>
  );
}
