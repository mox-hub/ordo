import { conditionsToParams, paramsToConditions, CONDITION_PARAM_PREFIX } from '../hooks/issue-view-params';
/** 全局工单 · affectUI Agent Tasks（ADR-025）。路由控制预览，查询、视图、创建及批量写入沿用 Ordo。 */
import { useEffect, useState, useMemo, useCallback, useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Plus,
  AlertCircle,
  ListTodo,
  Bot as BotIcon,
  List,
  Kanban,
  CalendarRange,
  TableProperties,
  Trash2,
  CircleDashed,
  SearchX,
  Flag,
  Users,
  Target,
  Tag as TagIcon,
  SlidersHorizontal,
} from 'lucide-react';
import { Button } from '@/components/aui/button';
import { KanbanToolbar } from '../components/kanban-toolbar';
import { IssueBoard, IssueViews } from '../components/issue-board';
import { viewFrom, groupingFrom } from '../components/kanban-model';
import { AgentTasksHeader } from '../components/agent-tasks-header';
import { EmptyState } from '@/shared/components/empty-state';
import { FavoriteToggle } from '@/shared/components/favorite-toggle';
import { usePersistentToggle } from '@/shared/hooks/use-persistent-toggle';
import { useAppStore } from '@/infrastructure/store/app-store';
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
import { getEntityIcon } from '@/shared/entity-icons/entity-icons';
import { useAllTasks, useDeleteTask, useUpdateTask } from '../hooks/use-project-tasks';
import { useIssueTypes } from '../hooks/use-issue-types';
import { useProjectList } from '@/modules/project/hooks/use-project-list';
import type { Task } from '../api/issue-api';
import { useCreateDialogDeepLink } from '@/shared/components/create-dialog';
import { useTranslation } from 'react-i18next';
import { TaskSimpleList } from '../components/task-simple-list';
import {
  TaskTableView,
  TASK_TABLE_PROPERTY_KEYS,
  assigneeNameOf,
  issueTimeOf,
} from '../components/task-table-view';
import {
  BatchUpdateIssuesDialog,
  type BatchUpdateIssueRef,
} from '../components/batch-update-issues-dialog';
import { GlobalTaskExportDialog } from '../components/global-task-export-dialog';
import { ImportModal } from '../components/task-import-export';
import { useIterationNameMap } from '../hooks/use-iteration-name-map';
import { TaskGantt } from '../components/task-gantt';
import { useActiveExecutionsMap } from '@/modules/execution/hooks/use-active-executions-map';
import { toast } from '@/components/aui/toaster';
import { ListActionButton } from '@/shared/components/data-list';
import { useConfirm } from '@/shared/confirm/use-confirm';
import { cn } from '@/lib/utils';
type ViewMode = 'list' | 'board' | 'gantt' | 'table';
type GroupBy = 'none' | 'status' | 'severity' | 'project';
type Severity = 'critical' | 'high' | 'medium' | 'low';

const SEVERITY_CONFIG: Record<Severity, { label: string; color: string; dotColor: string }> = {
  critical: { label: 'Critical', color: 'text-destructive', dotColor: 'bg-destructive' },
  high: { label: 'High', color: 'text-accent-orange', dotColor: 'bg-accent-orange' },
  medium: { label: 'Medium', color: 'text-accent-yellow', dotColor: 'bg-accent-yellow' },
  low: { label: 'Low', color: 'text-muted-foreground', dotColor: 'bg-muted-foreground/40' },
};

/** severity 缺失时从 priority 推导（任务页统一口径） */
const severityOf = (task: Task): Severity =>
  task.severity ||
  (task.priority === 'critical'
    ? 'critical'
    : task.priority === 'high'
      ? 'high'
      : task.priority === 'medium'
        ? 'medium'
        : 'low');

const AI_PAGE = 'task.tasks-list';

/* ───────── P1-16：筛选状态 ↔ URL query 同步 ─────────
 * 参数约定：q=搜索；completed=完成度（active/completed）；f_<fieldId>=v1,v2（条件条，
 * isNot/notInclude 的值加 ! 前缀）。优先级：保存视图 > URL > 默认——保存视图 onApply
 * 覆盖页面态后由同步 effect 回写 URL；直开带参时 URL 初始化页面态。 */
const SEARCH_PARAM = 'q';
const COMPLETED_PARAM = 'completed';
/** 服务端分页页大小——拉满一页等效全量，页面直接滚动展示（分页器已移除） */
const PAGE_SIZE = 1000;

/* ───────── P1-14：表格「展示属性」chips 与排序选项（与 TaskTableView 列映射对齐，全部真实生效） ───────── */
const DISPLAY_PROPERTY_LABELS: Record<string, string> = {
  id: 'ID',
  status: 'Status',
  assignee: 'Assignee',
  priority: 'Priority',
  project: 'Project',
  estimate: 'Estimate',
  dueDate: 'Due date',
  labels: 'Labels',
  created: 'Created',
  updated: 'Updated',
  aiExecution: 'AI State',
};

const SORTABLE_COLUMN_LABELS: Record<string, string> = {
  priority: 'Priority',
  dueDate: 'Due date',
  created: 'Created',
  updated: 'Updated',
  title: 'Title',
  shortId: 'ID',
  status: 'Status',
  assignee: 'Assignee',
  project: 'Project',
  estimate: 'Estimate',
  labels: 'Labels',
  aiExecution: 'AI State',
};

const PRIORITY_RANK: Record<string, number> = { critical: 4, high: 3, medium: 2, low: 1 };

/** 负责人筛选口径：主负责人优先，AI 员工指派次之，均无 = unassigned */
const assigneeIdOf = (task: Task) => task.assignee?.id ?? task.aiAgentId ?? 'unassigned';

/** 页头实体图标：统一从 entity-icons 注册表取（规范 v0） */
const ISSUE_ENTITY = getEntityIcon('issue');

export function TasksPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  // P1-16：筛选状态同步 URL query（useSearchParams）
  const [searchParams, setSearchParams] = useSearchParams();
  const [viewMode, setViewMode] = useState<ViewMode>(() => viewFrom(searchParams.get('view')));
  const [groupBy, setGroupBy] = useState<GroupBy>(() =>
    groupingFrom(searchParams.get('group'), viewMode === 'board' ? 'status' : 'project'),
  );
  const changeView = (next: ViewMode) => {
    setViewMode(next);
    if (next === 'board' && (groupBy === 'none' || groupBy === 'project')) setGroupBy('status');
    if (viewMode === 'board' && next === 'list' && groupBy === 'status') setGroupBy('project');
  };
  const viewSwitch = (
    <IssueViews value={viewMode} onChange={changeView} variants={['list', 'board', 'gantt', 'table']} />
  );
  const [toolsOpen, setToolsOpen] = useState(false);
  const previewId = searchParams.get('preview');
  const location = useLocation();
  const scroller = useRef<HTMLDivElement>(null);
  const restore = useRef<number | undefined>(location.state?.issueScrollTop);
  const preview = (task: Task) => {
    const next = new URLSearchParams(searchParams);
    next.set('preview', task.id);
    setSearchParams(next, {
      replace: true,
      preventScrollReset: true,
      state: { issueScrollTop: scroller.current?.scrollTop },
    });
  };
  // 筛选初值优先级（P1-16）：URL 参数 > 默认空
  const [search, setSearch] = useState(() => searchParams.get(SEARCH_PARAM) ?? '');
  const [conditions, setConditions] = useState<FilterCondition[]>(() => paramsToConditions(searchParams));
  // 批量修改上下文（P1-12）：选中的工单进入批量改状态/优先级/负责人对话框
  const [batchUpdateIssues, setBatchUpdateIssues] = useState<BatchUpdateIssueRef[] | null>(null);
  // 导入导出（P1-15）：导出范围 = 当前筛选结果（对话框内明示）
  const [exportOpen, setExportOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const statsCards = usePersistentToggle('tasks-page.stats');

  // Linear 风格 Display 选项
  const [orderBy, setOrderBy] = useState<string>('priority');
  const [orderDirection, setOrderDirection] = useState<'asc' | 'desc'>('desc');
  const [completedFilter, setCompletedFilter] = useState<'all' | 'active' | 'completed'>(() => {
    const value = searchParams.get(COMPLETED_PARAM);
    return value === 'active' || value === 'completed' ? value : 'all';
  });
  const [showSubIssues, setShowSubIssues] = useState(true);
  const [showEmptyGroups, setShowEmptyGroups] = useState(true);
  // P1-14：展示属性 chips 键集与 TaskTableView 列映射对齐（全键初始化，首次开关即生效）
  const [displayProperties, setDisplayProperties] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(TASK_TABLE_PROPERTY_KEYS.map((key) => [key, true])),
  );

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

  const openCreateDialog = useAppStore((s) => s.openCreateDialog);
  // 成员卡「派发任务」入口：/app/issues?state 携带 openCreate + presetAssignee。
  // 深链检测已收敛为共享 hook（走 app-store 全局实例，页面不再本地挂载面板）。
  useCreateDialogDeepLink({ type: 'task' });

  // 已保存视图：快照记忆当前页全部筛选 + 显示样式 + 分组（useIssueViews = 旧 useToolbarViews 移植）
  const toolbar = useIssueViews({
    key: 'tasks-page',
    defaults: [
      {
        id: 'all',
        name: t('common.all', '全部'),
        icon: 'list',
        builtIn: true,
        snapshot: { search: '', conditions: [], viewMode: 'list', groupBy: 'project' },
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

  // P1-16：筛选状态 → URL query 回写（replace，不产生历史记录；前进后退/刷新后可还原）。
  // 仅增删本页管理的参数键，不触碰 ?project（管道聚焦）等外部参数；等值时跳过避免循环。
  useEffect(() => {
    const next = new URLSearchParams(searchParams);
    for (const key of [...next.keys()]) {
      if (key === SEARCH_PARAM || key === COMPLETED_PARAM || key.startsWith(CONDITION_PARAM_PREFIX)) {
        next.delete(key);
      }
    }
    // 不沿用上一视图或上一组筛选的上下文。
    if (viewMode !== 'list') next.delete('preview');
    if (viewMode !== 'list') next.set('view', viewMode);
    else next.delete('view');
    if (groupBy !== (viewMode === 'board' ? 'status' : 'project')) next.set('group', groupBy);
    else next.delete('group');
    if (search.trim()) next.set(SEARCH_PARAM, search.trim());
    if (completedFilter !== 'all') next.set(COMPLETED_PARAM, completedFilter);
    for (const [key, value] of conditionsToParams(conditions)) {
      next.set(key, value);
    }
    const current = new URLSearchParams(searchParams);
    current.sort();
    next.sort();
    if (next.toString() !== current.toString()) {
      next.delete('preview');
      setSearchParams(next, { replace: true, preventScrollReset: true });
    }
  }, [search, conditions, completedFilter, searchParams, setSearchParams, viewMode, groupBy]);

  // AI 活跃执行接管状态
  const { getIssueExecution, totalActiveAiCount } = useActiveExecutionsMap();

  // 跨项目查询所有 task + bug, 同时包含 inbox 项目下的未绑定任务
  // isError 必须先于空态判定：请求失败 ≠ 真空态，错误时渲染错误态 + 重试（P1 体验修复）
  // 滚动全量模式：page 恒 1、pageSize 拉满，页面直接滚动展示
  const {
    data: tasksData,
    isLoading,
    isError,
    error,
    refetch,
  } = useAllTasks({ page: 1, pageSize: PAGE_SIZE }, { placeholderData: (prev) => prev });
  // 详情页返回时在渐进列表的占位高度上恢复滚动，不干扰之后的手动滚动。
  useLayoutEffect(() => {
    if (isLoading || !scroller.current || restore.current == null) return;
    scroller.current.scrollTop = restore.current;
    restore.current = undefined;
  }, [isLoading]);
  const deleteTask = useDeleteTask();
  const [deleting, setDeleting] = useState(false);
  const updateTask = useUpdateTask();
  const confirmAction = useConfirm();

  // 获取项目列表用于过滤
  const { data: projectsResponse } = useProjectList();
  const projects = useMemo(() => projectsResponse?.items ?? [], [projectsResponse]);

  // Task + Bug 一起展示 (任务页 = 统一任务视图)；服务端返回的全量数据
  const allTasks = useMemo(() => tasksData?.data ?? [], [tasksData]);

  // 服务端全量真相（统计标题「当前显示 x/y」用）
  const totalCount = tasksData?.meta?.total ?? allTasks.length;

  // 项目名解析（排序 comparator 与列表渲染共用；上移到派生逻辑之前）
  const getProjectName = useCallback(
    (projectId: string | null | undefined) => {
      if (!projectId) return t('common.noProject');
      return projects.find((p) => p.id === projectId)?.name || projectId;
    },
    [t, projects],
  );

  // 迭代维度（P1-16）：迭代名按项目查询聚合；任一项目失败仅影响该项显示名（id 兜底）
  const iterationIds = useMemo(
    () => [...new Set(allTasks.map((task) => task.iterationId).filter((v): v is string => !!v))],
    [allTasks],
  );
  // 候选值取迭代 ID，查询 /projects/:projectId/iterations 则必须传所属项目 ID。
  const iterationProjects = useMemo(
    () => [...new Set(allTasks.flatMap(task =>
      task.iterationId && task.projectId ? [task.projectId] : [],
    ))],
    [allTasks],
  );
  const iterationNameById = useIterationNameMap(iterationProjects);

  // 负责人维度（P1-16）：从当前列表聚合（主负责人 + AI 员工指派两种主体）
  const assigneeOptions = useMemo(() => {
    const byId = new Map<string, { value: string; label: string; isAi: boolean }>();
    for (const task of allTasks) {
      if (task.assignee?.id) {
        if (!byId.has(task.assignee.id)) {
          byId.set(task.assignee.id, {
            value: task.assignee.id,
            label: task.assignee.displayName || task.assignee.username || task.assignee.id,
            isAi: false,
          });
        }
      } else if (task.aiAgent && !byId.has(task.aiAgent.id)) {
        byId.set(task.aiAgent.id, { value: task.aiAgent.id, label: task.aiAgent.name, isAi: true });
      }
    }
    return [...byId.values()];
  }, [allTasks]);

  // 标签维度（P1-16）：标签数据随列表响应返回（issueTags.tag），直接聚合即可
  const tagOptions = useMemo(() => {
    const byId = new Map<string, string>();
    for (const task of allTasks) {
      for (const { tag } of task.issueTags ?? []) {
        if (!byId.has(tag.id)) byId.set(tag.id, tag.name);
      }
    }
    return [...byId.entries()].map(([value, label]) => ({ value, label }));
  }, [allTasks]);

  // 筛选字段定义（值选取面板与条件条共用；hint 为各值计数）
  const { types: issueTypeOptions, byKey: issueTypesByKey } = useIssueTypes();

  // 类型筛选的口径：typeId 为事实源；遗留行 typeId 为空时按旧 type 字符串解析
  const effectiveTypeId = useCallback(
    (task: Task): string | undefined => task.typeId ?? issueTypesByKey.get(task.type ?? 'task')?.id,
    [issueTypesByKey],
  );

  const filterFields = useMemo<FilterFieldDef[]>(() => {
    const statusCounts = countBy(allTasks, (task) => task.status);
    const severityCounts = countBy(allTasks, severityOf);
    const projectCounts = countBy(allTasks, (task) => task.projectId);
    const typeCounts = countBy(allTasks, (task) => effectiveTypeId(task) ?? 'unknown');
    const priorityCounts = countBy(allTasks, (task) => task.priority ?? 'medium');
    // assigneeIdOf 无主体时归 'unassigned'，天然计入未分配计数
    const assigneeCounts = countBy(allTasks, assigneeIdOf);
    const iterationCounts = countBy(allTasks, (task) => task.iterationId);
    const tagCounts = new Map<string, number>();
    for (const task of allTasks) {
      for (const { tag } of task.issueTags ?? []) {
        tagCounts.set(tag.id, (tagCounts.get(tag.id) ?? 0) + 1);
      }
    }
    const aiActiveCounts = allTasks.filter((t) => !!getIssueExecution(t)?.isExecuting).length;

    return [
      {
        id: 'type',
        label: t('task.filter.typeGroup', '类型'),
        icon: <ListTodo className="size-3.5" />,
        operators: ['is', 'isNot'],
        options: issueTypeOptions.map((ty) => ({
          value: ty.id,
          label: ty.name,
          hint: typeCounts.get(ty.id)?.toString(),
        })),
      },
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
        icon: <BotIcon className="size-3.5" />,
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
        label: t('flat.severity'),
        icon: <AlertCircle className="size-3.5" />,
        operators: ['is', 'isNot'],
        options: (['critical', 'high', 'medium', 'low'] as const).map((value) => ({
          value,
          label: SEVERITY_CONFIG[value].label,
          icon: <span className={`size-2.5 shrink-0 rounded-full ${SEVERITY_CONFIG[value].dotColor}`} />,
          hint: severityCounts.get(value)?.toString(),
        })),
      },
      {
        id: 'priority',
        label: t('viewDisplay.properties.priority', 'Priority'),
        icon: <Flag className="size-3.5" />,
        operators: ['is', 'isNot'],
        options: (['critical', 'high', 'medium', 'low'] as const).map((value) => ({
          value,
          label: t(`task.priority.${value}`, value),
          hint: priorityCounts.get(value)?.toString(),
        })),
      },
      {
        id: 'assignee',
        label: t('viewDisplay.properties.assignee', 'Assignee'),
        icon: <Users className="size-3.5" />,
        operators: ['is', 'isNot'],
        searchable: true,
        options: [
          {
            value: 'unassigned',
            label: t('task.filter.unassigned', '未分配'),
            hint: assigneeCounts.get('unassigned')?.toString(),
          },
          ...assigneeOptions.map((option) => ({
            value: option.value,
            label: option.isAi ? `[AI] ${option.label}` : option.label,
            hint: assigneeCounts.get(option.value)?.toString(),
          })),
        ],
      },
      {
        id: 'iteration',
        label: t('task.filter.iterationGroup', 'Iteration'),
        icon: <Target className="size-3.5" />,
        operators: ['is', 'isNot'],
        options: iterationIds.map((id) => ({
          value: id,
          label: iterationNameById.get(id)?.name ?? `${id.slice(0, 8)}…`,
          hint: iterationCounts.get(id)?.toString(),
        })),
      },
      {
        id: 'tag',
        label: t('task.filter.tagGroup', '标签'),
        icon: <TagIcon className="size-3.5" />,
        operators: ['is', 'isNot'],
        options: tagOptions.map((tag) => ({
          value: tag.value,
          label: tag.label,
          hint: tagCounts.get(tag.value)?.toString(),
        })),
      },
      {
        id: 'project',
        label: t('task.filter.projectGroup', 'Project'),
        icon: <Flag className="size-3.5 text-accent-blue" />,
        operators: ['is', 'isNot'],
        searchable: true,
        options: projects.map((p) => ({
          value: p.id,
          label: p.name,
          hint: projectCounts.get(p.id)?.toString(),
        })),
      },
    ];
  }, [
    t,
    projects,
    allTasks,
    getIssueExecution,
    issueTypeOptions,
    effectiveTypeId,
    assigneeOptions,
    iterationIds,
    iterationNameById,
    tagOptions,
  ]);

  // Filter tasks
  const matchedTasks = useMemo(() => {
    const statusSets = filterConditionSets(conditions, 'status');
    const severitySets = filterConditionSets(conditions, 'severity');
    const projectSets = filterConditionSets(conditions, 'project');
    const aiSets = filterConditionSets(conditions, 'aiExecution');
    const typeSets = filterConditionSets(conditions, 'type');
    // P1-16 新增维度：优先级 / 负责人 / 迭代 / 标签
    const prioritySets = filterConditionSets(conditions, 'priority');
    const assigneeSets = filterConditionSets(conditions, 'assignee');
    const iterationSets = filterConditionSets(conditions, 'iteration');
    const tagSets = filterConditionSets(conditions, 'tag');

    const list = allTasks.filter((task) => {
      if (!showSubIssues && task.parentIssueId) return false;
      if (
        search &&
        !task.title.toLowerCase().includes(search.toLowerCase()) &&
        !task.id.toLowerCase().includes(search.toLowerCase()) &&
        !task.shortId?.toLowerCase().includes(search.toLowerCase())
      ) {
        return false;
      }
      if (!matchesConditionSets(task.status, statusSets)) {
        return false;
      }
      // 类型筛选（typeId 事实源；命中 'unknown' 表示遗留行且类型键无法解析）
      if (typeSets.include.length > 0 || typeSets.exclude.length > 0) {
        if (!matchesConditionSets(effectiveTypeId(task) ?? 'unknown', typeSets)) {
          return false;
        }
      }
      // AI 执行状态筛选
      if (aiSets.include.includes('active') && !getIssueExecution(task)?.isExecuting) {
        return false;
      }
      // severity 缺失时从 priority 推导（severityOf 统一口径）
      if (!matchesConditionSets(severityOf(task), severitySets)) {
        return false;
      }
      if (!matchesConditionSets(task.projectId, projectSets)) {
        return false;
      }
      // P1-16：优先级 / 负责人（主负责人 → AI 员工 → unassigned）/ 迭代
      if (!matchesConditionSets(task.priority ?? 'medium', prioritySets)) {
        return false;
      }
      if (!matchesConditionSets(assigneeIdOf(task), assigneeSets)) {
        return false;
      }
      if (!matchesConditionSets(task.iterationId, iterationSets)) {
        return false;
      }
      // 标签为多值字段：include 命中任一即通过；exclude 命中任一即否决
      if (
        tagSets.include.length > 0 &&
        !task.issueTags?.some(({ tag }) => tagSets.include.includes(tag.id))
      ) {
        return false;
      }
      if (
        tagSets.exclude.length > 0 &&
        task.issueTags?.some(({ tag }) => tagSets.exclude.includes(tag.id))
      ) {
        return false;
      }
      return true;
    });

    // P1-14/16：排序键与表格表头/显示菜单同源——全键可排（数值/字符串自适应比较）
    const sortValueOf = (task: Task): string | number => {
      switch (orderBy) {
        case 'priority':
          return PRIORITY_RANK[task.priority ?? 'low'] ?? 0;
        case 'dueDate':
          return issueTimeOf(task.dueDate);
        case 'created':
          return issueTimeOf(task.createdAt);
        case 'updated':
          return issueTimeOf(task.updatedAt);
        case 'estimate':
          return task.estimate ?? 0;
        case 'shortId':
          return (task.shortId || task.externalIdentifier || task.id.slice(0, 8)).toLowerCase();
        case 'status':
          return task.status ?? '';
        case 'assignee':
          return assigneeNameOf(task);
        case 'project':
          return task.projectId ? getProjectName(task.projectId) : '';
        case 'labels':
          return task.issueTags?.[0]?.tag?.name ?? '';
        case 'aiExecution':
          return getIssueExecution(task)?.isExecuting ? 1 : 0;
        case 'title':
        default:
          return task.title;
      }
    };

    const sorted = [...list];
    sorted.sort((a, b) => {
      const valueA = sortValueOf(a);
      const valueB = sortValueOf(b);
      const res =
        typeof valueA === 'number' && typeof valueB === 'number'
          ? valueA - valueB
          : String(valueA).localeCompare(String(valueB));
      return orderDirection === 'desc' ? -res : res;
    });
    return sorted;
  }, [
    allTasks,
    showSubIssues,
    search,
    conditions,
    getIssueExecution,
    orderBy,
    orderDirection,
    effectiveTypeId,
    getProjectName,
  ]);

  const filteredTasks = useMemo(
    () =>
      matchedTasks.filter((task) => {
        const closed = task.status === 'done' || task.status === 'canceled';
        return completedFilter === 'all' || (completedFilter === 'completed') === closed;
      }),
    [matchedTasks, completedFilter],
  );

  // 空态接管判定：搜索 / 条件条 / 完成度开关任一生效时，筛选空态提供「清除筛选」入口
  const hasActiveFilters =
    search.trim() !== '' || conditions.length > 0 || completedFilter !== 'all' || !showSubIssues;

  const handleTaskClick = (task: Task) => {
    navigate(task.type === 'bug' ? `/app/bugs/${task.id}` : `/app/issues/${task.id}`);
  };

  // 多选悬浮操作（列表 / 表格视图共用；P1-12 增加批量修改状态/优先级/负责人）
  const buildSelectionActions = useCallback(
    (selected: Task[], close: () => void) => (
      <>
        <ListActionButton
          disabled={deleting}
          onClick={() => {
            setBatchUpdateIssues(
              selected.map((task) => ({ id: task.id, title: task.title, shortId: task.shortId })),
            );
            close();
          }}
          title={t('task.batchUpdate.actionTitle', '批量修改状态 / 优先级 / 负责人')}
          className="text-accent-blue"
        >
          <SlidersHorizontal className="size-3.5" /> {t('task.batchUpdate.action', '批量修改')}
        </ListActionButton>
        <ListActionButton
          disabled={deleting}
          onClick={async () => {
            const ok = await confirmAction({
              title: t('task.selection.confirmTitle', { count: selected.length }),
              description: t('task.selection.confirmDescription'),
              confirmText: t('task.selection.confirmText'),
              cancelText: t('task.selection.cancelText'),
              variant: 'destructive',
            });
            if (!ok) return;
            setDeleting(true);
            try {
              const results = await Promise.allSettled(selected.map((task) => deleteTask.mutateAsync(task.id)));
              const failed = selected.filter((_, i) => results[i].status === 'rejected');
              if (failed.length) {
                toast.error(t('tablePilot.deleteFailed', {
                  count: failed.length,
                  items: failed.map(task => task.shortId || task.title).join(', '),
                }));
              }
              close();
              void refetch();
            } finally {
              setDeleting(false);
            }
          }}
          title={t('common.delete')}
          className="text-destructive"
        >
          <Trash2 className="size-3.5" /> {t('common.delete')}
        </ListActionButton>
      </>
    ),
    [t, confirmAction, deleteTask, deleting, refetch],
  );

  const filterControl = (
    <OFilterCascadeButton
      aiId={AI_PAGE}
      fields={filterFields}
      conditions={conditions}
      onChange={setConditions}
      badge={conditions.filter((c) => c.values.length > 0).length}
      search={{ value: search, onChange: setSearch, placeholder: t('task.filter.searchPlaceholder') }}
      label={t('common.filters', 'Filter')}
    />
  );
  const displayControl = (
    <OIssueDisplayPopover
      aiId={AI_PAGE}
      title={t('viewDisplay.display', 'Display')}
      label={t('viewDisplay.display', 'Display')}
      viewMode={viewMode}
      onViewModeChange={(v) => changeView(v as ViewMode)}
      viewOptions={[
        { value: 'list', label: t('viewDisplay.views.list', 'List'), icon: <List className="size-3.5" /> },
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
      // P1-14：Ordering 选项与表格可排序列同源（表头点击会写入同一状态）
      orderByOptions={Object.entries(SORTABLE_COLUMN_LABELS).map(([value, fallback]) => ({
        value,
        label: t(`viewDisplay.orderOptions.${value}`, fallback),
      }))}
      orderDirection={orderDirection}
      onOrderDirectionToggle={() => setOrderDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'))}
      completedFilter={completedFilter}
      onCompletedFilterChange={setCompletedFilter}
      showSubIssues={showSubIssues}
      onShowSubIssuesChange={setShowSubIssues}
      showEmptyGroups={showEmptyGroups}
      onShowEmptyGroupsChange={setShowEmptyGroups}
      displayProperties={displayProperties}
      onToggleDisplayProperty={(key) => setDisplayProperties((prev) => ({ ...prev, [key]: !prev[key] }))}
      // P1-14：chips 键集与表格列映射对齐（milestone/links/timeInStatus 无对应列，不再展示假开关）
      availableProperties={TASK_TABLE_PROPERTY_KEYS.map((key) => ({
        key,
        label: DISPLAY_PROPERTY_LABELS[key] ?? key,
      }))}
    />
  );
  const headerCount = hasActiveFilters ? filteredTasks.length : totalCount;

  return (
    <div
      className={viewMode === 'board' ? 'ui-kbn ordo-kanban-screen' : 'ui-at'}
      data-kb=""
      data-ai-page={AI_PAGE}
      data-ai-component={`${AI_PAGE}.shell`}
      data-ai-role="page"
    >
      {viewMode === 'board' ? (
        <KanbanToolbar
          aiId={AI_PAGE}
          view={viewMode}
          tasks={matchedTasks}
          change={changeView}
          scope={completedFilter}
          setScope={setCompletedFilter}
          toggleTools={() => setToolsOpen((v) => !v)}
          toolsOpen={toolsOpen}
          statsVisible={statsCards.visible}
          toggleStats={statsCards.toggle}
          onCreate={() => openCreateDialog({ type: 'task' })}
        >
          {filterControl}
          {displayControl}
        </KanbanToolbar>
      ) : (
        <AgentTasksHeader
          count={headerCount}
          filtered={hasActiveFilters}
          loading={isLoading}
          filter={completedFilter}
          setFilter={setCompletedFilter}
          expanded={toolsOpen}
          setExpanded={setToolsOpen}
          statsVisible={statsCards.visible}
          toggleStats={statsCards.toggle}
          onCreate={() => openCreateDialog({ type: 'task' })}
          onImport={() => setImportOpen(true)}
          onExport={() => setExportOpen(true)}
        >
          {viewSwitch}
          {filterControl}
        </AgentTasksHeader>
      )}

      {/* Batch Update Dialog（P1-12：批量改状态/优先级/负责人，变更核对与逐项重试） */}
      {batchUpdateIssues && (
        <BatchUpdateIssuesDialog
          open
          onOpenChange={(open) => {
            if (!open) setBatchUpdateIssues(null);
          }}
          issues={batchUpdateIssues}
          onCompleted={() => refetch()}
        />
      )}

      {/* Export Dialog（P1-15：后端 /issues/export 为项目级端点，全局视图前端导出
          当前筛选结果——滚动全量模式下范围即列表所见） */}
      <GlobalTaskExportDialog
        open={exportOpen}
        onOpenChange={setExportOpen}
        tasks={filteredTasks}
        getProjectName={getProjectName}
        scopeNote={t(
          'task.pagination.exportScope',
          '导出范围：当前筛选结果（{{count}} 条）——与列表当前的搜索、筛选和排序一致。',
          { count: filteredTasks.length },
        )}
      />

      {/* Import Dialog（P1-15：复用项目任务页导入对话框，projectId 不限定 → 收件箱） */}
      <ImportModal open={importOpen} onClose={() => setImportOpen(false)} />

      {/* Stats Cards（默认隐藏，header 幽灵按钮切换） */}
      {statsCards.visible ? (
        <div className="shrink-0 border-b border-border/60 bg-background px-5 py-4">
          <StatsCard
            items={[
              {
                key: 'total',
                value: tasksData?.meta?.total ?? filteredTasks.length,
                label: t('task.stats.total'),
                icon: ListTodo,
                tone: 'blue',
              },
              // 状态图标统一取 status-visuals.TASK_STATUS_VISUALS（唯一映射源，规范 v0 对齐）
              {
                key: 'todo',
                value: allTasks.filter((task) => task.status === 'todo').length,
                label: t('task.stats.todo'),
                icon: TASK_STATUS_VISUALS.todo.icon,
              },
              {
                key: 'inProgress',
                value: allTasks.filter((task) => task.status === 'in_progress').length,
                label: t('task.stats.inProgress'),
                icon: TASK_STATUS_VISUALS.in_progress.icon,
                tone: 'yellow',
              },
              {
                key: 'inReview',
                value: allTasks.filter((task) => task.status === 'in_review').length,
                label: t('task.stats.inReview'),
                icon: TASK_STATUS_VISUALS.in_review.icon,
                tone: 'purple',
              },
              {
                key: 'done',
                value: allTasks.filter((task) => task.status === 'done').length,
                label: t('task.stats.done'),
                icon: TASK_STATUS_VISUALS.done.icon,
                tone: 'green',
              },
              {
                key: 'canceled',
                value: allTasks.filter((task) => task.status === 'canceled').length,
                label: t('task.stats.canceled'),
                icon: TASK_STATUS_VISUALS.canceled.icon,
                tone: 'gray',
              },
            ]}
            columns={6}
          />
        </div>
      ) : null}

      <div
        id="issue-view-tools"
        hidden={!toolsOpen}
        className="ordo-issue-tools"
        data-ai-component={AI_PAGE + '.context-bar'}
        data-ai-role="filter"
      >
        {viewMode !== 'board' && <FavoriteToggle label={t('flat.issues')} aiId={AI_PAGE} />}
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
        {viewMode !== 'board' && viewSwitch}
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <button
            type="button"
            data-ai-action="task.tasks-list.active-executions.toggle"
            onClick={toggleAiFilter}
            aria-pressed={isAiFiltering}
            className={cn(
              'inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium transition-all select-none shadow-xs',
              isAiFiltering
                ? 'border border-accent-purple bg-accent-purple text-white shadow-xs font-semibold'
                : totalActiveAiCount > 0
                  ? 'border border-accent-purple/40 bg-accent-purple/10 text-accent-purple hover:bg-accent-purple/20'
                  : 'border border-border/60 bg-card text-muted-foreground hover:border-accent-purple/30 hover:text-foreground',
            )}
            title={
              isAiFiltering
                ? t('viewDisplay.aiFilter.cancelFilterTooltip', '点击取消筛选 AI 执行任务')
                : t('viewDisplay.aiFilter.filterTooltip', '点击一键筛选正在 AI 执行的任务')
            }
          >
            <BotIcon
              className={cn('size-3.5', totalActiveAiCount > 0 && !isAiFiltering && 'animate-pulse')}
            />
            <span>
              {totalActiveAiCount > 0
                ? t('viewDisplay.aiFilter.executingCount', { count: totalActiveAiCount })
                : t('viewDisplay.aiFilter.executing', 'AI 执行中')}
              {isAiFiltering ? ` (${t('viewDisplay.aiFilter.filtered', '已筛选')})` : ''}
            </span>
          </button>
          {viewMode !== 'board' && displayControl}
        </div>
      </div>

      {/* 筛选条件条（Linear 形态，单开一行；有条件才占行） */}
      {conditions.length > 0 ? (
        <OFilterChipsRow
          aiId={`${AI_PAGE}.filter-chips`}
          className="mx-5 mb-2 mt-2"
          fields={filterFields}
          conditions={conditions}
          onChange={setConditions}
          onSaveToView={() => updateActiveSnapshot({ search, conditions, viewMode, groupBy })}
          onSaveAsNewView={(name) => toolbar.createView(name)}
        />
      ) : null}

      {/* Content：空态由页面统一接管（页面层级标准）——工单池为空走 A 类整页空态，
          筛选后为空走 C 类紧凑空态；四视图不再各自维护空态形态。
          错误态优先于一切空态：请求失败时不得渲染「暂无任务」误导用户（与 bugs-page 同形态） */}
      {totalCount > allTasks.length && (
        <p className="px-5 py-2 text-xs text-muted-foreground" role="status">
          {t('flat.partial', { loaded: allTasks.length, total: totalCount })}
        </p>
      )}
      <div
        className={cn(
          'ui-at-scroll',
          (viewMode === 'table' || viewMode === 'gantt' || !filteredTasks.length) && 'px-5 py-4',
        )}
        ref={scroller}
        id="issue-view-content"
        role="tabpanel"
      >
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
        ) : !isLoading && allTasks.length === 0 ? (
          <EmptyState
            variant="page"
            icon={ISSUE_ENTITY.icon}
            title={t('task.empty.none', '暂无任务')}
            description={t('flat.taskEmpty')}
            action={
              <Button size="sm" onClick={() => openCreateDialog({ type: 'task' })}>
                <Plus className="size-4" />
                {t('task.create')}
              </Button>
            }
          />
        ) : !isLoading && filteredTasks.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title={t('task.empty.filtered', '未找到匹配的任务')}
            description={t('task.empty.filteredDesc', '换个关键词，或清除筛选条件再试')}
            action={
              hasActiveFilters ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setSearch('');
                    setConditions([]);
                    setCompletedFilter('all');
                    setShowSubIssues(true);
                  }}
                >
                  {t('common.clearFilters', '清除筛选')}
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className={viewMode === 'board' ? 'h-full min-h-0 w-full' : 'w-full'}>
            {viewMode === 'list' ? (
              <TaskSimpleList
                tasks={filteredTasks}
                loading={isLoading}
                onTaskClick={preview}
                previewId={previewId}
                groupBy={groupBy}
                getProjectName={getProjectName}
                getAiExecution={getIssueExecution}
                onGroupCreate={(key) =>
                  openCreateDialog({
                    type: 'task',
                    projectId: groupBy === 'project' && key ? key : undefined,
                  })
                }
                selectionActions={buildSelectionActions}
              />
            ) : viewMode === 'board' ? (
              <IssueBoard
                tasks={filteredTasks}
                loading={isLoading}
                groupBy={groupBy === 'none' ? 'status' : groupBy}
                projects={projects}
                onTaskClick={handleTaskClick}
                getAiExecution={getIssueExecution}
                showEmpty={showEmptyGroups}
                orderKey={orderBy + orderDirection}
              />
            ) : viewMode === 'gantt' ? (
              <TaskGantt
                tasks={filteredTasks}
                onTaskClick={handleTaskClick}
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
                selectionScope={JSON.stringify([search, conditions, completedFilter, showSubIssues])}
                tasks={filteredTasks}
                loading={isLoading}
                onTaskClick={handleTaskClick}
                getAiExecution={getIssueExecution}
                getProjectName={getProjectName}
                // P1-14：列显隐与排序收口在页面级，表头点击经 onSortChange 回写同一状态
                displayProperties={displayProperties}
                sorting={{ orderBy, orderDirection }}
                onSortChange={(nextOrderBy, nextDirection) => {
                  setOrderBy(nextOrderBy);
                  setOrderDirection(nextDirection);
                }}
                selectionActions={buildSelectionActions}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
