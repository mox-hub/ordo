import { SEVERITY_CONFIG } from '@/shared/context-menu/row-context-menu';
import './task-table.css';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type ColumnDef, type OnChangeFn, type SortingState } from '@tanstack/react-table';
import { DataTable } from '@/components/aui/o-data-table';
import { TASK_STATUS_VISUALS, TONE_TEXT_CLASS } from '@/shared/status/status-visuals';
import { StatusIconFrame } from '@/shared/status/status-icon-frame';
import { ListAvatar, ListDate } from '@/shared/components/data-list';
import { AiExecutionBadge } from '@/modules/issue/components/ai-execution-badge';
import { IssueTypePill } from '@/shared/components/issue-type-pill';
import { useIssueRowMenu } from '@/shared/context-menu/use-issue-row-menu';
import { StatusCell, PriorityCell, AssigneeCell, SeverityCell, MilestoneCell, IssueCellDataProvider } from './cell-editors';
import type { Task } from '../api/issue-api';
import { useIssueTypeOf } from '../hooks/use-issue-types';
import type { ActiveAiExecution } from '@/modules/execution/hooks/use-active-executions-map';
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, ChevronsUp, Minus } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface TaskTableViewProps {
  tasks: Task[];
  loading?: boolean;
  selectionScope?: string;
  projectView?: boolean;
  onTaskClick?: (task: Task) => void;
  getAiExecution?: (task: Task) => ActiveAiExecution | null;
  getProjectName?: (projectId: string | null | undefined) => string;
  selectionActions?: (selected: Task[], clear: () => void) => React.ReactNode;
  /**
   * 列显隐（P1-14）：「展示属性」chips 下发的开关表，键为展示属性 key
   * （id/status/assignee/priority/project/estimate/dueDate/labels/created/updated/aiExecution），
   * 值 false = 隐藏该列；不传 = 全部展示。
   */
  displayProperties?: Record<string, boolean>;
  /** 受控排序（P1-14）：页面级排序状态（与「显示」菜单 Ordering 同源），键 = 列 key */
  sorting?: { orderBy: string; orderDirection: 'asc' | 'desc' };
  /** 表头点击排序回调：上报新的排序键与方向（页面收口后回灌 sorting） */
  onSortChange?: (orderBy: string, orderDirection: 'asc' | 'desc') => void;
  maxHeight?: string;
  className?: string;
  /** 行右键菜单标签功能域（task / bug：标签隔离与复制链接路径），默认 task */
  contextMenuKind?: 'task' | 'bug';
}

/** 展示属性 key → 表格列 id（仅 'id' 与列 shortId 名不同，其余同名对齐） */
const PROPERTY_TO_COLUMN: Record<string, string> = {
  id: 'shortId',
  status: 'status',
  assignee: 'assignee',
  priority: 'priority',
  project: 'project',
  estimate: 'estimate',
  dueDate: 'dueDate',
  labels: 'labels',
  created: 'created',
  updated: 'updated',
  aiExecution: 'aiExecution',
};

/** 全部可切换列的属性 key（页面据此初始化开关表与 chips 集合） */
export const TASK_TABLE_PROPERTY_KEYS = Object.keys(PROPERTY_TO_COLUMN);

const PRIORITY_CONFIG = {
  critical: { icon: ChevronsUp, color: 'text-accent-red' },
  high: { icon: ArrowUp, color: 'text-accent-yellow' },
  medium: { icon: Minus, color: 'text-accent-blue' },
  low: { icon: ArrowDown, color: 'text-muted-foreground' },
};

const PRIORITY_RANK: Record<string, number> = { critical: 4, high: 3, medium: 2, low: 1 };

/** 排序取值口径（accessorFn 与页面级 comparator 保持同源，避免表头排序与菜单排序互相打架） */
export const assigneeNameOf = (task: Task) =>
  task.assignee?.displayName || task.assignee?.username || task.aiAgent?.name || '';
export const issueTimeOf = (value: string | null | undefined) =>
  value ? new Date(value).getTime() : 0;

/** 行元数据：树化平铺时记录的层级与顶层行引用（title 列缩进 / 折叠 / 排序回声共用） */
interface RowTreeMeta {
  depth: number;
  root: Task;
}

export function TaskTableView({
  tasks,
  loading = false,
  selectionScope,
  projectView,
  onTaskClick,
  getAiExecution,
  getProjectName,
  selectionActions,
  displayProperties,
  sorting,
  onSortChange,
  maxHeight = 'calc(100vh - 220px)',
  className,
  contextMenuKind = 'task',
}: TaskTableViewProps) {
  const { t } = useTranslation();
  // 行右键菜单与 list/board 同源（useIssueRowMenu），三视图菜单内容一致
  const rowMenu = useIssueRowMenu({ kind: contextMenuKind, entityName: contextMenuKind === 'bug' ? 'Bug' : '任务' });
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  // P1-17：子任务客户端折叠（父行 chevron 切换，键 = 父任务 id）
  const [collapsedIds, setCollapsedIds] = useState<ReadonlySet<string>>(() => new Set());
  const toggleCollapsed = useCallback((id: string) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);
  const issueTypeOf = useIssueTypeOf();

  // ── P1-17：子任务按 parentIssueId 挂到父行下平铺（父行后跟其子行；
  // parentIssueId 命中当前列表的父才挂载，孤儿按普通行展示，与 TaskRowsList 同口径）
  const { displayRows, metaByTask, childCountById } = useMemo(() => {
    const meta = new Map<Task, RowTreeMeta>();
    const childCount = new Map<string, number>();
    const parentIds = new Set(tasks.map((t) => t.id));
    const childrenByParent = new Map<string, Task[]>();
    const roots: Task[] = [];
    tasks.forEach((task) => {
      const parentId = task.parentIssueId;
      if (parentId && parentIds.has(parentId)) {
        const list = childrenByParent.get(parentId) ?? [];
        list.push(task);
        childrenByParent.set(parentId, list);
        childCount.set(parentId, (childCount.get(parentId) ?? 0) + 1);
      } else {
        roots.push(task);
      }
    });
    const rows: Task[] = [];
    const walk = (task: Task, depth: number, root: Task) => {
      rows.push(task);
      meta.set(task, { depth, root });
      const kids = childrenByParent.get(task.id);
      if (kids && kids.length > 0 && !collapsedIds.has(task.id)) {
        kids.forEach((kid) => walk(kid, depth + 1, root));
      }
    };
    roots.forEach((root) => walk(root, 0, root));
    return { displayRows: rows, metaByTask: meta, childCountById: childCount };
  }, [tasks, collapsedIds]);

  // 子行排序回声：accessor 取顶层行的值 → 客户端稳定排序下子行紧贴父行，
  // 不被表头排序甩出父行相邻位（排序算法稳定，同值保持原相对顺序）
  const sortValue = useCallback(
    (task: Task, own: (t: Task) => unknown): unknown => {
      const anchor = metaByTask.get(task)?.root ?? task;
      return own(anchor);
    },
    [metaByTask],
  );

  const columns = useMemo<ColumnDef<Task, unknown>[]>(() => {
    const base: ColumnDef<Task, unknown>[] = [
      {
        id: 'shortId',
        // accessorFn 让表头真正可排序（此前仅 id 无 accessor，getCanSort 恒 false → 死开关）
        accessorFn: (task) => sortValue(task, (t) => t.shortId || t.externalIdentifier || t.id.slice(0, 8)),
        header: t('tablePilot.id'),
        size: 90,
        cell: ({ row }) => {
          const task = row.original;
          const id = task.shortId || task.externalIdentifier || task.id.slice(0, 8);
          return (
            <div className="flex items-center gap-1.5 font-mono text-xs text-muted-foreground">
              <IssueTypePill meta={issueTypeOf(task)} variant="frame" />
              <span title={id}>{id}</span>
            </div>
          );
        },
      },
      {
        id: 'title',
        accessorFn: (task) => sortValue(task, (t) => t.title),
        header: t('tablePilot.title'),
        cell: ({ row }) => {
          const task = row.original;
          const meta = metaByTask.get(task);
          const depth = meta?.depth ?? 0;
          const isSubtask = depth > 0;
          const kidCount = childCountById.get(task.id) ?? 0;
          const isCollapsed = collapsedIds.has(task.id);
          const todoTotal = task.todoItems?.length ?? task._count?.subIssues ?? 0;
          const todoDone = task.todoItems?.filter((item) => item.completed).length ?? 0;
          const ai = getAiExecution?.(task);

          return (
            <div
              className="flex items-center gap-2 min-w-0"
              style={depth > 0 ? { paddingLeft: depth * 16 } : undefined}
              data-subtask-depth={depth}
            >
              {kidCount > 0 ? (
                <button
                  type="button"
                  aria-expanded={!isCollapsed}
                  aria-label={t(isCollapsed ? 'tablePilot.expandRow' : 'tablePilot.collapseRow', { name: task.title })}
                  title={t(isCollapsed ? 'tablePilot.expandRow' : 'tablePilot.collapseRow', { name: task.title })}
                  className="flex size-4 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleCollapsed(task.id);
                  }}
                >
                  {isCollapsed ? <ChevronRight className="size-3" /> : <ChevronDown className="size-3" />}
                </button>
              ) : (
                <span className="size-4 shrink-0" />
              )}
              {ai ? (
                <span
                  className="size-1.5 shrink-0 rounded-full bg-accent-purple ring-2 ring-accent-purple/30 animate-pulse"
                  title={t('task.filter.aiActive', 'AI 接管执行中')}
                />
              ) : null}
              <span title={task.title} className={cn('truncate min-w-0', isSubtask ? 'text-muted-foreground' : 'font-medium text-foreground')}>
                {task.title}
              </span>
              {todoTotal > 0 ? (
                <span className="shrink-0 rounded-full border border-border bg-muted/60 px-1.5 py-0.2 text-3xs text-muted-foreground">
                  {todoDone}/{todoTotal}
                </span>
              ) : null}
            </div>
          );
        },
      },
      {
        id: 'aiExecution',
        accessorFn: (task) => sortValue(task, (t) => (getAiExecution?.(t)?.isExecuting ? 1 : 0)),
        header: t('task.filter.aiExecutionGroup', 'AI 执行态'),
        size: 140,
        cell: ({ row }) => {
          const task = row.original;
          const ai = getAiExecution?.(task);
          if (!ai) {
            return <span className="text-xs text-muted-foreground/40">-</span>;
          }
          return <AiExecutionBadge execution={ai} size="xs" variant="pill" />;
        },
      },
      {
        id: 'status',
        accessorFn: (task) => sortValue(task, (t) => t.status || 'todo'),
        header: t('tablePilot.status'),
        size: 110,
        cell: ({ row }) => {
          const task = row.original;
          const status = task.status || 'todo';
          const visual = TASK_STATUS_VISUALS[status] ?? TASK_STATUS_VISUALS.todo;
          return (
            <StatusCell task={task}>
              <div className="flex items-center gap-1.5">
                <StatusIconFrame
                  icon={visual.icon}
                  tone={visual.tone}
                  size="list"
                  spin={status === 'in_progress'}
                />
                <span className={cn('text-xs capitalize', TONE_TEXT_CLASS[visual.tone])}>
                  {t(TASK_STATUS_VISUALS[status]?.labelKey ?? ('flat.state_' + status), status)}
                </span>
              </div>
            </StatusCell>
          );
        },
      },
      {
        id: 'priority',
        accessorFn: (task) => sortValue(task, (t) => PRIORITY_RANK[t.priority || 'medium'] ?? 0),
        header: t('tablePilot.priority'),
        size: 90,
        cell: ({ row }) => {
          const task = row.original;
          const priority = task.priority || 'medium';
          const cfg = PRIORITY_CONFIG[priority] ?? PRIORITY_CONFIG.medium;
          const Icon = cfg.icon;
          return (
            <PriorityCell task={task}>
              <div className="flex items-center gap-1 text-xs">
                <Icon className={cn('size-3.5', cfg.color)} />
                <span className="text-muted-foreground">{t('task.priority.' + priority, priority)}</span>
              </div>
            </PriorityCell>
          );
        },
      },
      {
        id: 'assignee',
        accessorFn: (task) => sortValue(task, (t) => assigneeNameOf(t)),
        header: t('tablePilot.assignee'),
        size: 130,
        cell: ({ row }) => {
          const task = row.original;
          const name = task.assignee?.displayName || task.assignee?.username || task.aiAgent?.name;
          if (!name) {
            return (
              <AssigneeCell task={task}>
                <span className="text-xs text-muted-foreground/50">{t('contextMenu.unassigned', '未分配')}</span>
              </AssigneeCell>
            );
          }
          return (
            <AssigneeCell task={task}>
              <div className="flex items-center gap-1.5">
                <ListAvatar name={name} url={task.assignee?.avatarUrl} />
                <span className="truncate text-xs text-foreground">{name}</span>
              </div>
            </AssigneeCell>
          );
        },
      },
      {
        id: 'project',
        accessorFn: (task) => sortValue(task, (t) => getProjectName?.(t.projectId) ?? ''),
        header: t('tablePilot.project'),
        size: 110,
        cell: ({ row }) => {
          const name = getProjectName?.(row.original.projectId);
          if (!name) return <span className="text-xs text-muted-foreground/40">-</span>;
          return <span className="truncate text-xs text-muted-foreground" title={name}>{name}</span>;
        },
      },
      {
        id: 'estimate',
        accessorFn: (task) => sortValue(task, (t) => t.estimate ?? 0),
        header: t('tablePilot.estimate'),
        size: 80,
        cell: ({ row }) => {
          const est = row.original.estimate;
          if (est == null) return <span className="text-xs text-muted-foreground/40">-</span>;
          return <span className="font-mono text-xs text-muted-foreground">{est}h</span>;
        },
      },
      {
        id: 'dueDate',
        accessorFn: (task) => sortValue(task, (t) => issueTimeOf(t.dueDate)),
        header: t('tablePilot.dueDate'),
        size: 100,
        cell: ({ row }) => {
          const due = row.original.dueDate;
          const isOverdue = due && row.original.status !== 'done' && row.original.status !== 'canceled' && new Date(due) < new Date();
          return <ListDate value={due} overdue={isOverdue} />;
        },
      },
      {
        id: 'labels',
        accessorFn: (task) => sortValue(task, (t) => t.issueTags?.[0]?.tag?.name ?? ''),
        header: t('tablePilot.labels'),
        size: 110,
        cell: ({ row }) => {
          const tags = row.original.issueTags ?? [];
          if (tags.length === 0) return <span className="text-xs text-muted-foreground/40">-</span>;
          return (
            <div className="flex items-center gap-1 overflow-hidden">
              {tags.slice(0, 2).map(({ tag }) => (
                <span
                  key={tag.id}
                  className="shrink-0 rounded-full border border-border bg-muted/50 px-1.5 py-0.2 text-3xs text-muted-foreground"
                >
                  {tag.name}
                </span>
              ))}
              {tags.length > 2 ? (
                <span className="shrink-0 text-3xs text-muted-foreground">+{tags.length - 2}</span>
              ) : null}
            </div>
          );
        },
      },
      {
        id: 'created',
        accessorFn: (task) => sortValue(task, (t) => issueTimeOf(t.createdAt)),
        header: t('tablePilot.created'),
        size: 100,
        cell: ({ row }) => <ListDate value={row.original.createdAt} />,
      },
      {
        id: 'updated',
        accessorFn: (task) => sortValue(task, (t) => issueTimeOf(t.updatedAt)),
        header: t('tablePilot.updated'),
        size: 100,
        cell: ({ row }) => <ListDate value={row.original.updatedAt} />,
      },
    ];
    if (contextMenuKind === 'bug') {
      base.splice(base.findIndex(column => column.id === 'priority'), 0, {
        id: 'severity',
        header: t('tablePilot.severity'),
        accessorFn: task => sortValue(task, item => PRIORITY_RANK[item.severity ?? item.priority ?? 'low']),
        cell: ({row}) => {
          const value = row.original.severity ?? row.original.priority ?? 'low';
          return <SeverityCell task={row.original}>
            <span className="inline-flex items-center gap-1.5 text-xs">
              <span className="size-2 rounded-full" style={{backgroundColor:SEVERITY_CONFIG[value]?.color}}/>
              {t('task.bug.severity.'+value)}
            </span>
          </SeverityCell>
        }
      });
    }
    if (projectView) {
      base[base.findIndex(column=>column.id==='project')] = {
        id: 'milestone',
        header: t('tablePilot.milestone'),
        accessorFn: task => sortValue(task, item => item.milestone?.name ?? ''),
        cell: ({row}) => <MilestoneCell task={row.original}>
          <span className="truncate text-xs">{row.original.milestone?.name || t('issueCell.noMilestone')}</span>
        </MilestoneCell>,
      };
    }
    return base;
  }, [t, contextMenuKind, projectView, getAiExecution, getProjectName, issueTypeOf, sortValue, metaByTask, childCountById, collapsedIds, toggleCollapsed]);

  // 列显隐（P1-14）：按展示属性 key 对齐列 id；未传开关表 = 全部展示
  const visibleColumns = useMemo(() => {
    if (!displayProperties) return columns;
    return columns.filter((column) => {
      const propertyKey = Object.keys(PROPERTY_TO_COLUMN).find(
        (key) => PROPERTY_TO_COLUMN[key] === column.id,
      );
      // 不在开关表内的列（如未来的扩展列）默认展示
      if (!propertyKey) return !column.id || displayProperties[column.id] !== false;
      return displayProperties[propertyKey] !== false;
    });
  }, [columns, displayProperties]);

  // 受控排序（P1-14）：页面级 orderBy/orderDirection ↔ tanstack SortingState
  const sortingState: SortingState = useMemo(() => {
    if (!sorting?.orderBy) return [];
    return [{ id: sorting.orderBy, desc: sorting.orderDirection === 'desc' }];
  }, [sorting]);

  const handleSortingChange: OnChangeFn<SortingState> = (updater) => {
    const next = typeof updater === 'function' ? updater(sortingState) : updater;
    // 表头三态循环点击到「清除」时回落默认排序（priority desc，与页面初值一致）
    if (next.length === 0) {
      onSortChange?.(contextMenuKind==='bug'?'severity':'priority', 'desc');
      return;
    }
    onSortChange?.(next[0].id, next[0].desc ? 'desc' : 'asc');
  };

  // §21.2 单元格数据收编：成员/类型/里程碑列表级取一次，行内单元格零 observer
  const projectIds = useMemo(() => tasks.map((task) => task.projectId), [tasks]);

  return (
    <IssueCellDataProvider projectIds={projectIds}>
      <div className={cn('w-full', className)}>
        <DataTable<Task>
          className={cn('issue-grid',contextMenuKind === 'bug' && 'bug-grid')}
          limitedSort
          caption={t(projectView ? 'tablePilot.projectTasks' : contextMenuKind==='bug' ? 'tablePilot.bugTable':'tablePilot.caption')}
          getRowLabel={task => [task.shortId, task.title].filter(Boolean).join(' · ')}
          selectionScope={selectionScope}
          selectionSource={tasks}
          compactColumns={['shortId', 'title', 'status']}
          columns={visibleColumns}
          data={displayRows}
          getRowId={(task) => task.id}
          onRowClick={onTaskClick}
          onRowContextMenu={(task) => rowMenu(task)}
          enableSelection={!!selectionActions}
          selectedIds={selectedIds}
          onSelectedIdsChange={setSelectedIds}
          selectionActions={
            selectionActions
              ? (selectedRows, clear) => selectionActions(selectedRows, clear)
              : undefined
          }
          sorting={sorting ? sortingState : undefined}
          onSortingChange={onSortChange ? handleSortingChange : undefined}
          pageSize={50}
          stickyHeader
          maxHeight={maxHeight}
          emptyContent={
            <div className="p-8 text-center text-sm text-muted-foreground">
              {loading ? t('common.loading') : t('task.messages.noTasks')}
            </div>
          }
        />
      </div>
    </IssueCellDataProvider>
  );
}
