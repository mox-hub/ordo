/**
 * affectUI screens/agent-tasks.tsx @32459ff · 原屏的 Group / TaskRow。
 * 保留原屏行结构。由 DataList 提供渐进挂载、键盘游标、多选与右键菜单。
 */
import { HugeiconsIcon } from '@hugeicons/react';
import {
  ArrowDown01Icon,
  Folder01Icon,
  Add01Icon,
  Tick02Icon,
  File02Icon,
} from '@hugeicons/core-free-icons';
import { useTranslation } from 'react-i18next';
import type { DataListProps } from '@/shared/components/data-list';
import { TaskMark } from '@/shared/layout/affectui/task-mark';
import { formatI18nRelativeTime } from '@/shared/lib/date-format';
import { TASK_STATUS_VISUALS } from '@/shared/status/status-visuals';
import type { Task } from '../api/issue-api';
import { StatusCell } from './cell-editors';
import type { ActiveAiExecution } from '@/modules/execution/hooks/use-active-executions-map';
import { AiExecutionBadge } from './ai-execution-badge';

type IssueRows = Pick<DataListProps<Task>, 'renderGroup' | 'renderRow'>;

export function useAgentTaskRows(
  current: string | null | undefined,
  open: ((task: Task) => void) | undefined,
  getExecution?: (task: Task) => ActiveAiExecution | null,
): IssueRows {
  const { t } = useTranslation();
  if (current === undefined) return {};
  return {
    renderGroup: (meta, count, expanded, toggle, add) => (
      <div className="ordo-task-group" data-ai-role="group">
        <button type="button" className="ui-at-ghead" aria-expanded={expanded} onClick={toggle}>
          <span className="ui-at-ghead__chev">
            <HugeiconsIcon icon={ArrowDown01Icon} size={13} />
          </span>
          <span className="ui-at-ghead__icon">
            {meta.icon ?? <HugeiconsIcon icon={Folder01Icon} size={15} />}
          </span>
          <span className="ui-at-ghead__name">{meta.label}</span>
          <span className="ui-at-num ui-at-ghead__count">{count}</span>
        </button>
        {add && (
          <button
            type="button"
            className="ui-as-icon-btn"
            aria-label={t('flat.addHere')}
            title={t('flat.addHere')}
            onClick={add}
          >
            <HugeiconsIcon icon={Add01Icon} size={15} />
          </button>
        )}
      </div>
    ),
    renderRow: (task, { active, nested, selected, toggle }) => {
      const done = task.status === 'done';
      const steps = task.todoItems ?? [];
      const completed = steps.filter((s) => s.completed).length;
      const visual = TASK_STATUS_VISUALS[task.status as keyof typeof TASK_STATUS_VISUALS];
      const status = visual ? t(visual.labelKey, task.status) : task.status;
      const attention = task.status === 'in_review' || task.status === 'blocked';
      const execution = getExecution?.(task);
      const mark = {
        done,
        status: task.status === 'todo' ? 'planning' : task.status,
        steps: steps.map((s) => ({ done: s.completed })),
      };
      return (
        <div
          className="ui-at-row"
          data-row-id={task.id}
          data-nested={nested || undefined}
          data-done={done || undefined}
          data-current={current === task.id || undefined}
          data-cursor={active || undefined}
          data-checked={selected || undefined}
          onClick={() => open?.(task)}
        >
          <StatusCell task={task}>
            <TaskMark task={mark} />
          </StatusCell>
          <button
            type="button"
            className="ui-at-row__main"
            id={'issue-row-' + task.id}
            aria-pressed={current === task.id}
            title={task.title}
            data-row-trigger=""
          >
            <span className="ui-at-row__title" dir="auto">
              {task.title}
            </span>
            <span className="ui-at-row__status" dir="auto">
              {attention ? task.shortId || status : status}
            </span>
          </button>
          {execution && <AiExecutionBadge execution={execution} size="xs" variant="compact" />}
          {attention && (
            <span className="ui-at-badge">
              {task.status === 'blocked' ? t('flat.blocked') : t('flat.review')}
            </span>
          )}
          <span className="ui-at-num ui-at-row__steps">
            {steps.length ? completed + '/' + steps.length : ''}
          </span>
          <span className="ui-at-num ui-at-row__files">
            {!!task._count?.attachments && (
              <>
                <HugeiconsIcon icon={File02Icon} size={13} />
                {task._count.attachments}
              </>
            )}
          </span>
          <span className="ordo-task-check">
            <button
              type="button"
              role="checkbox"
              aria-checked={selected}
              aria-label={t('flat.select') + ' ' + task.title}
              onClick={(e) => {
                e.stopPropagation();
                toggle();
              }}
            >
              {selected && <HugeiconsIcon icon={Tick02Icon} size={13} />}
            </button>
          </span>
          <time className="ui-at-num ordo-task-time" dateTime={task.updatedAt} title={task.updatedAt}>
            {formatI18nRelativeTime(task.updatedAt, t, {
              justNow: 'decision.time.justNow',
              minutesAgo: 'decision.time.minutesAgo',
              hoursAgo: 'decision.time.hoursAgo',
            })}
          </time>
        </div>
      );
    },
  };
}
