/**
 * ProjectTasksPage - 项目内任务页（原 Board tab，批 10 affectui screens 化重写）
 *
 * 复刻全局任务页（modules/issue/pages/tasks-page.tsx，批 7 母版）的全部能力，限定当前项目：
 * 列表/看板/表格三视图 + 筛选/分组/搜索 + 多选批量（删除）+ 统一创建
 * （Linear 同步 UI/逻辑已上移至 shell 层 ProjectContextBar，全项目 tab 可用）。
 *
 * 骨架清偿：ToolbarRow / useToolbarViews / FilterChipsRow / FilterCascadeMenu
 * （semantic）全部退役——工具行 = 批 7 o- 件拼装（OIssueViews + OFilterCascadeButton +
 * OFilterChipsRow + OIssueDisplayPopover + SegmentedControl + DropdownMenu），
 * useToolbarViews → use-issue-views 逐字移植（持久化键 `toolbar-views:project-tasks:<id>`
 * 不变——既有用户已存视图无缝延续）。data-ai 协议：projectBoard / new-task 值逐字保留。
 */
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Kanban,
  List,
  ListTodo,
  Plus,
  Trash2,
  CircleDashed,
  AlertTriangle,
  TableProperties,
  Download,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/aui/button';
import { SegmentedControl } from '@/components/aui/segmented-control';
import { DropdownMenu } from '@/components/aui/dropdown-menu';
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
import { useProjectDetail } from '../hooks/use-project-detail';
import { ProjectDetailFrame } from '../components/dashboard/project-detail-frame';
import {
  useDeleteTask,
  useProjectTasks,
  useUpdateTask,
} from '@/modules/issue/hooks/use-project-tasks';
import type { Task } from '@/modules/issue/api/issue-api';
import { TaskSimpleList } from '@/modules/issue/components/task-simple-list';
import { TaskTableView } from '@/modules/issue/components/task-table-view';
import { BoardView, type BoardColumnDef } from '@/shared/components/board-view/board-view';
import { useIssueRowMenu } from '@/shared/context-menu/use-issue-row-menu';
import {
  getSeverityColumns,
  getTaskStatusColumns,
  taskCardModel,
  taskCardRow3,
} from '@/modules/issue/components/board-presets';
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
  (task.priority === 'critical' ? 'critical' : task.priority === 'high' ? 'high' : task.priority === 'medium' ? 'medium' : 'low');

/** 新快照直接恢复条件条；旧版快照（status/severity 数组）合成 is 条件兜底 */
function restoreConditions(snap: {
  conditions?: FilterCondition[];
  status?: string | string[];
  severity?: string | string[];
}): FilterCondition[] {
  if (Array.isArray(snap.conditions)) return snap.conditions;
  return ([
    ['status', normalizeFilterSelection(snap.status)],
    ['severity', normalizeFilterSelection(snap.severity)],
  ] as const).flatMap(([fieldId, values]) =>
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

  const { data: project } = useProjectDetail(projectId);
  const { data: tasksData, isLoading, refetch } = useProjectTasks(projectId, { pageSize: 500 });
  const deleteTask = useDeleteTask();
  const updateTask = useUpdateTask();
  const confirmAction = useConfirm();

  // 已保存视图：每项目独立快照（key 含 projectId；useIssueViews = 旧 useToolbarViews 移植）
  const toolbar = useIssueViews({
    key: `project-tasks:${projectId}`,
    defaults: [{
      id: 'all',
      name: t('common.all', '全部'),
      icon: 'list',
      builtIn: true,
      snapshot: { search: '', conditions: [], viewMode: 'board', groupBy: 'status' },
    }],
    onApply: (snapshot) => {
      const snap = (snapshot ?? {}) as Partial<{
        search: string; conditions: FilterCondition[];
        status: string | string[]; severity: string | string[];
        viewMode: ViewMode; groupBy: GroupBy;
      }>;
      setSearch(snap.search ?? '');
      setConditions(restoreConditions(snap));
      const nextView = snap.viewMode ?? 'board';
      setViewMode(nextView);
      setGroupBy(nextView === 'board' && (snap.groupBy ?? 'none') === 'none' ? 'status' : (snap.groupBy ?? 'none'));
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
      search: string; conditions: FilterCondition[];
      status: string | string[]; severity: string | string[];
      viewMode: ViewMode; groupBy: GroupBy;
    }>;
    setSearch(snap.search ?? '');
    setConditions(restoreConditions(snap));
    const nextView = snap.viewMode ?? 'board';
    setViewMode(nextView);
    setGroupBy(nextView === 'board' && (snap.groupBy ?? 'none') === 'none' ? 'status' : (snap.groupBy ?? 'none'));
  }

  const filteredTasks = useMemo(() => {
    const allTasks = tasksData?.data ?? [];
    const statusSets = filterConditionSets(conditions, 'status');
    const severitySets = filterConditionSets(conditions, 'severity');
    return allTasks.filter((task) => {
      if (search && !task.title.toLowerCase().includes(search.toLowerCase()) &&
          !task.id.toLowerCase().includes(search.toLowerCase())) {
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
    return (
      <div className="p-6 text-sm text-muted-foreground">
        Project not found.
      </div>
    );
  }

  return (
    <ProjectDetailFrame
      aiPage={CORE_AI_PAGE_IDS.projectBoard}
      projectId={projectId}
      projectName={project?.name}
      title={t('project.detail.tasks')}
      description={t('project.detail.taskCountDesc', { count: tasksData?.data?.length ?? 0 })}
      hideBreadcrumb
      contextBar={
        <>
          {/* 工具行（批 7 tasks-page 母版：视图 pills | 视图样式 | 筛选/显示/下载 + 新建） */}
          <header
            className="flex h-10 w-full shrink-0 items-center gap-3 border-b border-border/60 bg-background px-1"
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
              onChange={(v) => {
                setViewMode(v as ViewMode);
                // board 视图不支持 no grouping，切入时兜底为按状态分组
                if (v === 'board' && groupBy === 'none') setGroupBy('status');
              }}
              options={[
                { value: 'list', label: t('viewDisplay.views.list', 'List'), icon: <List className="size-3.5" /> },
                { value: 'board', label: t('viewDisplay.views.board', 'Board'), icon: <Kanban className="size-3.5" /> },
                { value: 'table', label: t('viewDisplay.views.table', 'Table'), icon: <TableProperties className="size-3.5" /> },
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
                  ...(viewMode === 'list' ? [{ value: 'none', label: t('task.groupBy.none', 'No grouping') }] : []),
                  { value: 'status', label: t('task.groupBy.status', 'Status') },
                  { value: 'severity', label: t('task.groupBy.severity', 'Severity') },
                ]}
              />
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
                  { label: 'JSON', disabled: true },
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
        </>
      }
    >
      <section data-ai-component="project.project-board.primary-content" data-ai-role="content">
        {viewMode === 'list' ? (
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
          <ProjectTasksBoard
            tasks={filteredTasks}
            loading={isLoading}
            groupBy={groupBy === 'none' ? 'status' : groupBy}
            onTaskClick={handleTaskClick}
            onMoveTask={(task, data) => updateTask.mutate({ issueId: task.id, data })}
          />
        )}
      </section>


    </ProjectDetailFrame>
  );
}

// Board View（基于通用 BoardView，状态/严重度列分组与拖拽落库；项目内无需 project 分组）
function ProjectTasksBoard({
  tasks,
  loading,
  groupBy,
  onTaskClick,
  onMoveTask,
}: {
  tasks: Task[];
  loading?: boolean;
  groupBy: GroupBy;
  onTaskClick: (task: Task) => void;
  onMoveTask: (task: Task, data: { status?: string; severity?: Task['severity'] }) => void;
}) {
  const { t } = useTranslation();
  // list 与 kanban 共享右键菜单：与 TaskSimpleList 同源构建（useIssueRowMenu 默认 task 域）
  const onItemContextMenu = useIssueRowMenu();

  const columns = useMemo<BoardColumnDef[]>(() => {
    switch (groupBy) {
      case 'status':
        return getTaskStatusColumns(t);
      case 'severity':
        return getSeverityColumns(t);
      default:
        return [{ id: 'all', title: t('task.filter.all', 'All'), icon: ListTodo, color: 'muted' }];
    }
  }, [groupBy, t]);

  const groupByFn = (task: Task): string => {
    switch (groupBy) {
      case 'status':
        return task.status || 'todo';
      case 'severity':
        return task.severity || 'low';
      default:
        return 'all';
    }
  };

  // 拖拽落库：状态/严重度分组直接更新对应字段
  const handleItemMove =
    groupBy === 'status' || groupBy === 'severity'
      ? (task: Task, toColumnId: string) => {
          if (groupBy === 'status') {
            if (task.status !== toColumnId) onMoveTask(task, { status: toColumnId });
          } else if (task.severity !== toColumnId) {
            onMoveTask(task, { severity: toColumnId as Task['severity'] });
          }
        }
      : undefined;

  const card = {
    ...taskCardModel,
    row3: (task: Task) => (
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0 flex-1">{taskCardRow3(task)}</div>
      </div>
    ),
  };

  return (
    <BoardView<Task>
      className="h-full"
      columns={columns}
      items={tasks}
      loading={loading}
      groupBy={groupByFn}
      card={card}
      onItemMove={handleItemMove}
      onItemClick={onTaskClick}
      onItemContextMenu={onItemContextMenu}
    />
  );
}
