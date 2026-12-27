/** 项目内工单沿用项目上下文栏与视图存储，内容区挂载 KanbanScreen。 */
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Plus, Trash2, CircleDashed, AlertTriangle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/aui/button';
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
import { useIssueViews } from '@/modules/issue/hooks/use-issue-views';
import { TASK_STATUS_VISUALS, TONE_TEXT_CLASS } from '@/shared/status/status-visuals';
import { useCreateDialogDeepLink } from '@/shared/components/create-dialog';
import { useAppStore } from '@/infrastructure/store/app-store';
import { ListActionButton } from '@/shared/components/data-list';
import { useConfirm } from '@/shared/confirm/use-confirm';
import { EmptyState } from '@/shared/components/empty-state';
import { useDeleteTask, useProjectTasks } from '@/modules/issue/hooks/use-project-tasks';
import type { Task } from '@/modules/issue/api/issue-api';
import { TaskSimpleList } from '@/modules/issue/components/task-simple-list';
import { TaskTableView } from '@/modules/issue/components/task-table-view';
import { IssueBoard, IssueViews } from '@/modules/issue/components/issue-board';
import { CORE_AI_PAGE_IDS } from '@/shared/layout/ai-identifiers';

type ViewMode = 'list' | 'board' | 'table';
type GroupBy = 'none' | 'status' | 'severity';
type Severity = 'critical' | 'high' | 'medium' | 'low';

const SEVERITY_LABELS: Record<Severity, string> = {
  critical: 'Critical',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

const SEVERITY_DOT: Record<Severity, string> = {
  critical: 'bg-destructive',
  high: 'bg-accent-orange',
  medium: 'bg-accent-yellow',
  low: 'bg-muted-foreground/40',
};

/** severity 缺失时从 priority 推导（项目任务页统一口径） */
const severityOf = (task: Task): Severity =>
  task.severity ||
  (task.priority === 'critical'
    ? 'critical'
    : task.priority === 'high'
      ? 'high'
      : task.priority === 'medium'
        ? 'medium'
        : 'low');

/** 新快照直接恢复条件条；旧版快照（status/severity 数组）合成 is 条件兜底 */
function restoreConditions(snap: {
  conditions?: FilterCondition[];
  status?: string | string[];
  severity?: string | string[];
}): FilterCondition[] {
  if (Array.isArray(snap.conditions)) return snap.conditions;
  return (
    [
      ['status', normalizeFilterSelection(snap.status)],
      ['severity', normalizeFilterSelection(snap.severity)],
    ] as const
  ).flatMap(([fieldId, values]) =>
    values.length > 0 ? [{ id: `legacy-${fieldId}`, fieldId, operator: 'is' as const, values }] : [],
  );
}

export function ProjectTasksPage() {
  const { t } = useTranslation();
  const openCreateDialog = useAppStore((s) => s.openCreateDialog);
  useCreateDialogDeepLink({ type: 'task' });
  const navigate = useNavigate();
  const { projectId } = useParams<{ projectId: string }>();
  const AI_PAGE = CORE_AI_PAGE_IDS.projectBoard;

  const [viewMode, setViewMode] = useState<ViewMode>('board');
  // 默认即 board 视图：board 不支持 no grouping，默认按状态分组
  const [groupBy, setGroupBy] = useState<GroupBy>('status');
  const [search, setSearch] = useState('');
  // 筛选条件条（Linear 形态）：字段 + 算子 + 值集，空数组 = 无筛选
  const [conditions, setConditions] = useState<FilterCondition[]>([]);

  const { data: tasksData, isLoading, isError, refetch } = useProjectTasks(projectId, { pageSize: 500 });
  const deleteTask = useDeleteTask();
  const confirmAction = useConfirm();

  // 已保存视图：每项目独立快照（key 含 projectId；useIssueViews = 旧 useToolbarViews 移植）
  const toolbar = useIssueViews({
    key: `project-tasks:${projectId}`,
    defaults: [
      {
        id: 'all',
        name: t('common.all', '全部'),
        icon: 'list',
        builtIn: true,
        snapshot: { search: '', conditions: [], viewMode: 'board', groupBy: 'status' },
      },
    ],
    onApply: (snapshot) => {
      const snap = (snapshot ?? {}) as Partial<{
        search: string;
        conditions: FilterCondition[];
        status: string | string[];
        severity: string | string[];
        viewMode: ViewMode;
        groupBy: GroupBy;
      }>;
      setSearch(snap.search ?? '');
      setConditions(restoreConditions(snap));
      const nextView = snap.viewMode ?? 'board';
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

  // 同路由在两个项目间切换（组件不卸载）时，按新项目的激活视图快照重置筛选
  const [prevProjectId, setPrevProjectId] = useState(projectId);
  if (prevProjectId !== projectId) {
    setPrevProjectId(projectId);
    const next = toolbar.views.find((v) => v.id === toolbar.activeViewId) ?? toolbar.views[0];
    const snap = (next?.snapshot ?? {}) as Partial<{
      search: string;
      conditions: FilterCondition[];
      status: string | string[];
      severity: string | string[];
      viewMode: ViewMode;
      groupBy: GroupBy;
    }>;
    setSearch(snap.search ?? '');
    setConditions(restoreConditions(snap));
    const nextView = snap.viewMode ?? 'board';
    setViewMode(nextView);
    setGroupBy(
      nextView === 'board' && (snap.groupBy ?? 'none') === 'none' ? 'status' : (snap.groupBy ?? 'none'),
    );
  }

  const filteredTasks = useMemo(() => {
    const allTasks = tasksData?.data ?? [];
    const statusSets = filterConditionSets(conditions, 'status');
    const severitySets = filterConditionSets(conditions, 'severity');
    return allTasks.filter((task) => {
      if (
        search &&
        !task.title.toLowerCase().includes(search.toLowerCase()) &&
        !task.id.toLowerCase().includes(search.toLowerCase())
      ) {
        return false;
      }
      if (!matchesConditionSets(task.status, statusSets)) {
        return false;
      }
      // severity 缺失时从 priority 推导（severityOf 统一口径）
      if (!matchesConditionSets(severityOf(task), severitySets)) {
        return false;
      }
      return true;
    });
  }, [tasksData?.data, search, conditions]);

  // 筛选字段定义（级联菜单与条件条共用；hint 为各值计数）
  const filterFields = useMemo<FilterFieldDef[]>(() => {
    const tasks = tasksData?.data ?? [];
    const statusCounts = countBy(tasks, (task) => task.status);
    const severityCounts = countBy(tasks, severityOf);
    return [
      {
        id: 'status',
        label: t('task.status.group', 'Status'),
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
        id: 'severity',
        label: t('task.severity.group', 'Severity'),
        icon: <AlertTriangle className="size-3.5" />,
        operators: ['is', 'isNot'],
        options: (['critical', 'high', 'medium', 'low'] as const).map((value) => ({
          value,
          label: SEVERITY_LABELS[value],
          icon: <span className={`size-2.5 shrink-0 rounded-full ${SEVERITY_DOT[value]}`} />,
          hint: severityCounts.get(value)?.toString(),
        })),
      },
    ];
  }, [t, tasksData?.data]);

  const handleTaskClick = (task: Task) => {
    navigate(`/app/issues/${task.id}`);
  };

  if (!projectId) {
    return <div className="p-6 text-sm text-muted-foreground">Project not found.</div>;
  }

  return (
    <div className="ui-kbn" data-ai-page={AI_PAGE} data-ai-role="page">
      <header
        className="ordo-view-tools"
        data-ai-component={AI_PAGE + '.context-bar'}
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
        <IssueViews
          variants={['list', 'board', 'table'] as const}
          value={viewMode}
          onChange={(v) => {
            setViewMode(v);
            if (v === 'board' && groupBy === 'none') setGroupBy('status');
          }}
        />
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <OFilterCascadeButton
            aiId={AI_PAGE}
            fields={filterFields}
            conditions={conditions}
            onChange={setConditions}
            badge={conditions.filter((c) => c.values.length > 0).length}
            search={{ value: search, onChange: setSearch, placeholder: t('task.filter.searchPlaceholder') }}
            label={t('common.filters', 'Filter')}
          />
          <OIssueDisplayPopover
            aiId={AI_PAGE}
            title={t('viewDisplay.display', 'Display')}
            label={t('viewDisplay.display', 'Display')}
            groupBy={groupBy}
            onGroupByChange={(g) => setGroupBy(g as GroupBy)}
            groupByOptions={[
              // board 视图不支持 no grouping，仅 list 视图提供该项
              ...(viewMode === 'list'
                ? [{ value: 'none', label: t('task.groupBy.none', 'No grouping') }]
                : []),
              { value: 'status', label: t('task.groupBy.status', 'Status') },
              { value: 'severity', label: t('task.groupBy.severity', 'Severity') },
            ]}
          />
          <Button
            size="sm"
            icon={<Plus className="size-3.5" />}
            onClick={() => openCreateDialog({ type: 'task', projectId })}
            data-ai-component="project.project-board.header.new-task"
            data-ai-action="project.project-board.header.new-task.click"
            data-ai-role="submit"
          >
            {t('task.create')}
          </Button>
        </div>
      </header>
      {/* 筛选条件条（Linear 形态，单开一行；有条件才占行） */}
      {conditions.length > 0 ? (
        <OFilterChipsRow
          aiId={`${AI_PAGE}.filter-chips`}
          className="mx-1 mb-2 mt-2"
          fields={filterFields}
          conditions={conditions}
          onChange={setConditions}
          onSaveToView={() => updateActiveSnapshot({ search, conditions, viewMode, groupBy })}
          onSaveAsNewView={(name) => toolbar.createView(name)}
        />
      ) : null}
      {tasksData && tasksData.meta?.total > tasksData.data.length && (
        <p className="px-4 text-xs text-muted-foreground" role="status">
          {t('flat.partial', { loaded: tasksData.data.length, total: tasksData.meta.total })}
        </p>
      )}
      <section
        className={viewMode === 'board' ? 'min-h-0 flex-1' : 'min-h-0 flex-1 overflow-auto px-4'}
        data-ai-component="project.project-board.primary-content"
        data-ai-role="content"
      >
        {isError ? (
          <EmptyState
            title={t('common.loadFailed')}
            action={<Button onClick={() => refetch()}>{t('flat.retry')}</Button>}
          />
        ) : viewMode === 'list' ? (
          <TaskSimpleList
            tasks={filteredTasks}
            loading={isLoading}
            onTaskClick={handleTaskClick}
            groupBy={groupBy}
            onGroupCreate={() => openCreateDialog({ type: 'task', projectId })}
            selectionActions={(selected, close) => (
              <>
                <ListActionButton
                  onClick={async () => {
                    const ok = await confirmAction({
                      title: t('task.selection.confirmTitle', { count: selected.length }),
                      description: t('task.selection.confirmDescription'),
                      confirmText: t('task.selection.confirmText'),
                      cancelText: t('task.selection.cancelText'),
                      variant: 'destructive',
                    });
                    if (!ok) return;
                    await Promise.allSettled(selected.map((task) => deleteTask.mutateAsync(task.id)));
                    close();
                    refetch();
                  }}
                  title={t('task.selection.confirmText')}
                  className="text-destructive"
                >
                  <Trash2 className="size-3.5" /> {t('task.selection.confirmText')}
                </ListActionButton>
              </>
            )}
          />
        ) : viewMode === 'table' ? (
          <TaskTableView
            projectView
            selectionScope={JSON.stringify([projectId, search, conditions])}
            tasks={filteredTasks}
            loading={isLoading}
            onTaskClick={handleTaskClick}
            contextMenuKind="task"
            selectionActions={(selected, close) => (
              <>
                <ListActionButton
                  onClick={async () => {
                    const ok = await confirmAction({
                      title: t('task.selection.confirmTitle', { count: selected.length }),
                      description: t('task.selection.confirmDescription'),
                      confirmText: t('task.selection.confirmText'),
                      cancelText: t('task.selection.cancelText'),
                      variant: 'destructive',
                    });
                    if (!ok) return;
                    await Promise.allSettled(selected.map((task) => deleteTask.mutateAsync(task.id)));
                    close();
                    refetch();
                  }}
                  title={t('task.selection.confirmText')}
                  className="text-destructive"
                >
                  <Trash2 className="size-3.5" /> {t('task.selection.confirmText')}
                </ListActionButton>
              </>
            )}
          />
        ) : (
          <IssueBoard
            tasks={filteredTasks}
            loading={isLoading}
            groupBy={groupBy === 'none' ? 'status' : groupBy}
            onTaskClick={handleTaskClick}
            key={projectId}
          />
        )}
      </section>
    </div>
  );
}
