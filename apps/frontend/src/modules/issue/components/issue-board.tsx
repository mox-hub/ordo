/** affectUI screens/kanban @32459ff 的受控入口，列与卡片共用真实 Issue 记录。 */
import { useMemo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { HugeiconsIcon } from '@hugeicons/react';
import { Folder01Icon, CircleIcon, CancelCircleIcon } from '@hugeicons/core-free-icons';
import {
  KanbanCardBody,
  KanbanFooter,
  KanbanColumnHead,
  Priority,
  StatusMark,
  arrowPick,
} from '@/shared/layout/affectui/kanban';
import '@/shared/layout/affectui/kanban.css';
import './kanban-workspace.css';
import { useAppStore } from '@/infrastructure/store/app-store';
import { BoardView } from '@/shared/components/board-view/board-view';
import { useIssueRowMenu } from '@/shared/context-menu/use-issue-row-menu';
import { useStatuses } from '@/modules/core-config/hooks/use-metadata';
import { useUpdateTask } from '../hooks/use-project-tasks';
import { TASK_STATUS_VISUALS } from '@/shared/status/status-visuals';
import type { Task } from '../api/issue-api';
import { AiExecutionBadge, type ActiveAiExecution } from './ai-execution-badge';
import { taskCardModel } from './board-presets';
import { groupKey, boardFields, buildColumns, type IssueView, type IssueGrouping } from './kanban-model';

export function IssueViews<T extends IssueView>({
  value,
  onChange,
  variants,
}: {
  value: T;
  onChange: (view: T) => void;
  variants: readonly T[];
}) {
  const { t } = useTranslation();
  return (
    <div className="ui-kbn__seg" role="radiogroup" aria-label={t('flat.view')} onKeyDown={arrowPick}>
      {variants.map((view) => (
        <button
          type="button"
          key={view}
          role="radio"
          tabIndex={value === view ? 0 : -1}
          aria-checked={value === view}
          onClick={() => onChange(view)}
        >
          {t('viewDisplay.views.' + view, view)}
        </button>
      ))}
    </div>
  );
}

export function StatusMarkFor({ status }: { status: string }) {
  if (status === 'todo' || status === 'backlog' || status === 'canceled')
    return <HugeiconsIcon icon={status === 'canceled' ? CancelCircleIcon : CircleIcon} size={14} />;
  return (
    <StatusMark
      status={
        status === 'done'
          ? 'fixed'
          : status === 'in_review'
            ? 'review'
            : status === 'blocked'
              ? 'attention'
              : 'progress'
      }
    />
  );
}

export function markFor(value: string) {
  if (value === 'low' || value === 'medium' || value === 'high') return value;
  return 'high';
}

export function cardFor(task: Task) {
  return {
    id: task.id,
    title: task.title,
    description: task.description?.trim() || task.bugActualResult || task.bugStepsToReproduce || '',
    comments: task._count?.comments || undefined,
    attachments: task._count?.attachments || undefined,
  };
}

export function IssueFooter({
  task,
  status,
  children,
}: {
  task: Task;
  status: string;
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <KanbanFooter
      card={cardFor(task)}
      fileLabel={t('flat.attachmentCount')}
      commentLabel={t('flat.comments')}
      state={
        <span className="ui-kbn-card__state">
          <StatusMarkFor status={task.status} />
          <span title={status}>{status}</span>
          {children}
        </span>
      }
    />
  );
}

interface IssueBoardProps {
  tasks: Task[];
  groupBy: IssueGrouping;
  projects?: { id: string; name: string }[];
  loading?: boolean;
  onTaskClick: (task: Task) => void;
  getAiExecution?: (task: Task) => ActiveAiExecution | null | undefined;
  bugs?: boolean;
  showEmpty?: boolean;
  orderKey?: string;
}

export function IssueBoard({
  tasks,
  groupBy,
  projects = [],
  loading,
  onTaskClick,
  getAiExecution,
  bugs,
  showEmpty = true,
  orderKey,
}: IssueBoardProps) {
  const { t } = useTranslation();
  const update = useUpdateTask();
  const reserveDock = useAppStore((state) => state.dockAlwaysVisible);
  const { data: definitions = [] } = useStatuses(undefined, 'task');
  const menu = useIssueRowMenu(bugs ? { kind: 'bug', entityName: t('flat.bugs') } : {});
  const projectNames = new Map(projects.map((p) => [p.id, p.name]));
  const statuses = useMemo(() => new Map(definitions.map((d) => [d.key, d.name])), [definitions]);
  const statusLabel = (key: string) => {
    const visual = TASK_STATUS_VISUALS[key as keyof typeof TASK_STATUS_VISUALS];
    return statuses.get(key) || (visual ? t(visual.labelKey, key) : t('flat.state_' + key, key));
  };
  const label = (key: string) =>
    groupBy === 'project'
      ? key === 'none'
        ? t('common.noProject')
        : key
      : groupBy === 'severity'
        ? t('flat.level_' + key, key)
        : statusLabel(key);
  const columns = buildColumns(tasks, groupBy, projects, definitions, label, showEmpty);
  const move = async (task: Task, to: string) => {
    if (groupKey(task, groupBy) === to) return;
    const data = boardFields(groupBy, to);
    if (data) await update.mutateAsync({ issueId: task.id, data });
  };
  return (
    <div
      className="ui-kbn ordo-board"
      data-dock-space={reserveDock || undefined}
      data-ai-component={bugs ? 'bugs.kanban' : 'issues.kanban'}
    >
      <BoardView<Task>
        key={groupBy + ':' + (orderKey ?? '')}
        columns={columns}
        items={tasks}
        loading={loading}
        groupBy={(task) => groupKey(task, groupBy)}
        card={taskCardModel}
        kanbanHeader={(column, size) => (
          <KanbanColumnHead
            column={{ label: String(column.title) }}
            size={size}
            mark={
              groupBy === 'severity' ? (
                <Priority tone={markFor(column.id)} />
              ) : groupBy === 'project' ? (
                <HugeiconsIcon icon={Folder01Icon} size={15} />
              ) : (
                <StatusMarkFor status={column.id} />
              )
            }
          />
        )}
        renderCard={(task) => {
          const active = getAiExecution?.(task);
          const severity = groupKey(task, 'severity');
          const status = statusLabel(task.status);
          const project = task.projectId && projectNames.get(task.projectId);
          return (
            <div
              data-ai-entity={'task:' + task.id}
              data-ai-component="issue.kanban-card"
              aria-label={[task.shortId, task.title, status].filter(Boolean).join(' · ')}
            >
              <KanbanCardBody
                card={cardFor(task)}
                column={{
                  tone: task.status === 'done' ? 'done' : markFor(bugs ? severity : task.priority),
                }}
                empty={t('flat.noDescription')}
              >
                <IssueFooter task={task} status={groupBy === 'status' && project ? project : status}>
                  {active?.isExecuting ? (
                    <AiExecutionBadge execution={active} size="xs" variant="compact" />
                  ) : (
                    <small className="ordo-board-meta">
                      {bugs && groupBy !== 'severity' ? t('flat.level_' + severity) : task.shortId}
                    </small>
                  )}
                </IssueFooter>
              </KanbanCardBody>
            </div>
          );
        }}
        emptyColumnState={t('flat.emptyColumn')}
        onItemMove={groupBy === 'project' ? undefined : move}
        onItemClick={onTaskClick}
        onItemContextMenu={menu}
      />
    </div>
  );
}
