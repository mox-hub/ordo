/** affectUI agent-tasks / TaskPanel。只在打开预览后读取关联记录。 */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { HugeiconsIcon } from '@hugeicons/react';
import { File02Icon, Tick02Icon, CheckListIcon } from '@hugeicons/core-free-icons';
import { useTranslation } from 'react-i18next';
import { Skeleton } from '@/components/aui/skeleton';
import { useTaskDetail, useTaskActivities } from '../hooks/use-project-tasks';
import { useIssueTypeOf } from '../hooks/use-issue-types';
import { RunDetailsDialog } from '@/modules/executions/components/run-details-dialog';
import type { Task } from '../api/issue-api';
import { useProjectDetail } from '@/modules/project/hooks/use-project-detail';
import { useAcceptancesByTask } from '@/modules/acceptance/hooks/use-acceptance';
import { useArtifacts } from '@/modules/artifact/hooks/use-artifacts';
import { useIssueExecutions } from '@/modules/execution/hooks/use-execution';
import { formatDate, formatDateTime } from '@/shared/lib/date-format';
import { TASK_STATUS_VISUALS } from '@/shared/status/status-visuals';
import { TaskMark } from '@/shared/layout/affectui/task-mark';
import {
  IssueCellDataProvider,
  StatusCell,
  PriorityCell,
  AssigneeCell,
  IssueTypeCell,
  MilestoneCell,
} from './cell-editors';

const statusKey = {
  draft: 'flat.acceptDraft',
  pending: 'flat.acceptPending',
  in_review: 'flat.acceptReview',
  passed: 'flat.acceptPassed',
  failed: 'flat.acceptFailed',
  waived: 'flat.acceptWaived',
} as const;

export default function IssueWorkArea({ id }: { id: string }) {
  const { t } = useTranslation();
  const { data, isLoading, isError, refetch } = useTaskDetail(id, { retry: false });
  if (isLoading)
    return (
      <div aria-busy="true" className="ui-at-task">
        <Skeleton width="70%" height={20} />
        <Skeleton width="100%" height={48} />
        <Skeleton width="60%" height={16} />
      </div>
    );
  if (isError || !data || data.id !== id)
    return (
      <div role="alert" className="ui-at-task">
        <span>{t('flat.noDetail')}</span>
        <button className="ui-at-btn" type="button" onClick={() => refetch()}>
          {t('flat.retry')}
        </button>
      </div>
    );
  return (
    <IssueCellDataProvider projectIds={[data.projectId]}>
      <TaskPanel task={data} />
    </IssueCellDataProvider>
  );
}

function TaskPanel({ task }: { task: Task }) {
  const { t } = useTranslation();
  const [runId, setRunId] = useState<string | null>(null);
  const { data: project } = useProjectDetail(task.projectId || undefined);
  const typeOf = useIssueTypeOf();
  const acceptance = useAcceptancesByTask(task.id);
  const activities = useTaskActivities(task.id);
  const executions = useIssueExecutions(task.id);
  const files = useArtifacts({ issueId: task.id, page: 1, pageSize: 10 });
  const steps = [...(task.todoItems ?? [])].sort((a, b) => a.order - b.order);
  const next = steps.findIndex((step) => !step.completed);
  const items = acceptance.data ?? [];
  const recent = (activities.data ?? []).filter((event) => event.summary).slice(0, 3);
  const docs = (files.data?.data ?? []).filter((file) => file.issueId === task.id);
  const runs = executions.data ?? [];
  const status = TASK_STATUS_VISUALS[task.status as keyof typeof TASK_STATUS_VISUALS];
  const owner = task.assignee?.displayName || task.assignee?.username || task.aiAgent?.name;
  const queries = [acceptance, files, activities, executions];
  const failed = queries.filter((query) => query.isError);
  return (
    <div className="ui-at-task" data-ai-component="issue.preview">
      <section className="ui-at-task__section">
        <h2 className="ordo-issue-title">{task.title}</h2>
        <p className="ui-at-task__goal">{task.description?.trim() || t('flat.noSummary')}</p>
      </section>
      {items.map((item) => (
        <div key={item.id} className="ui-at-needs">
          <div className="ui-at-needs__text">
            <div className="ui-at-needs__head">
              <span
                className={
                  item.status === 'pending' || item.status === 'in_review'
                    ? 'ui-at-badge'
                    : 'ui-at-needs__count'
                }
              >
                {t(statusKey[item.status] ?? 'flat.acceptance')}
              </span>
              {!!item.criteria?.length && (
                <span className="ui-at-needs__count">
                  {item.criteria.filter((c) => c.status === 'passed').length}/{item.criteria.length}
                </span>
              )}
            </div>
            <span className="ui-at-needs__q">{item.title || task.title}</span>
          </div>
          <Link to={'/app/acceptance/' + item.id} className="ui-at-btn ui-at-btn--dark">
            {t('flat.viewAcceptance')}
          </Link>
        </div>
      ))}
      <dl className="ui-at-task__props">
        <div>
          <dt>{t('flat.status')}</dt>
          <dd>
            <StatusCell task={task}>
              <span className="inline-flex items-center gap-2">
                <TaskMark
                  task={{
                    done: task.status === 'done',
                    status: task.status,
                    steps: steps.map((s) => ({ done: s.completed })),
                  }}
                />
                {status ? t(status.labelKey) : task.status}
              </span>
            </StatusCell>
          </dd>
        </div>
        <div>
          <dt>{t('flat.project')}</dt>
          <dd>
            {project ? (
              <Link className="truncate hover:underline" to={'/app/projects/' + project.id}>
                {project.name}
              </Link>
            ) : task.projectId ? (
              '—'
            ) : (
              t('common.noProject')
            )}
          </dd>
        </div>
        <div>
          <dt>{t('flat.owner')}</dt>
          <dd>
            <AssigneeCell task={task}>{owner || t('flat.unassigned')}</AssigneeCell>
          </dd>
        </div>
        <div>
          <dt>{t('flat.priority')}</dt>
          <dd>
            <PriorityCell task={task}>{t('flat.priority_' + task.priority, task.priority)}</PriorityCell>
          </dd>
        </div>
        <div>
          <dt>{t('flat.type')}</dt>
          <dd>
            <IssueTypeCell task={task}>{typeOf(task)?.name || task.type}</IssueTypeCell>
          </dd>
        </div>
        {task.milestone?.name && (
          <div>
            <dt>{t('nav.milestones', '里程碑')}</dt>
            <dd>
              <MilestoneCell task={task}>{task.milestone.name}</MilestoneCell>
            </dd>
          </div>
        )}
        {task.dueDate && (
          <div>
            <dt>{t('flat.date')}</dt>
            <dd>{formatDate(task.dueDate)}</dd>
          </div>
        )}
        <div>
          <dt>{t('flat.updated')}</dt>
          <dd>
            <time dateTime={task.updatedAt}>{formatDateTime(task.updatedAt)}</time>
          </dd>
        </div>
      </dl>
      {!!steps.length && (
        <section className="ui-at-task__section">
          <h3 className="ui-at-task__label">
            {t('flat.progress')}{' '}
            <span className="ui-at-num">
              {steps.filter((s) => s.completed).length}/{steps.length}
            </span>
          </h3>
          <ol className="ui-at-steps">
            {steps.map((step, i) => (
              <li
                className="ui-at-step"
                key={step.id}
                data-state={step.completed ? 'done' : i === next ? 'now' : 'later'}
              >
                <span className="ui-at-step__mark">
                  {step.completed && <HugeiconsIcon icon={Tick02Icon} size={11} strokeWidth={3} />}
                </span>
                <span className="sr-only">{t(step.completed ? 'flat.checked' : 'flat.pending')}</span>
                <span className="ui-at-step__label" title={step.content}>
                  {step.content}
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}
      {!!docs.length && (
        <section className="ui-at-task__section">
          <h3 className="ui-at-task__label">
            {t('flat.files')} <span className="ui-at-num">{files.data?.meta?.total ?? docs.length}</span>
          </h3>
          <div className="ordo-issue-docs">
            {docs.map((file) => (
              <Link key={file.id} to={'/app/artifacts/' + file.id} title={file.name}>
                <HugeiconsIcon icon={File02Icon} size={14} />
                <span className="truncate">{file.name}</span>
              </Link>
            ))}
          </div>
        </section>
      )}
      {!!recent.length && (
        <section className="ui-at-task__section">
          <h3 className="ui-at-task__label">{t('flat.activity')}</h3>
          <ul className="ui-at-history">
            {recent.map((event) => (
              <li key={event.id}>
                {event.type === 'created' && event.summary === 'Task created'
                  ? t('flat.created')
                  : event.summary}
              </li>
            ))}
          </ul>
        </section>
      )}
      {!!runs.length && (
        <section className="ui-at-task__section">
          <h3 className="ui-at-task__label">{t('nav.executions')}</h3>
          {runs.slice(0, 3).map((run) => (
            <button key={run.id} type="button" className="ui-at-btn" onClick={() => setRunId(run.id)}>
              <HugeiconsIcon icon={CheckListIcon} size={14} />
              {run.title || run.goal || run.id} · {t('execution.status.' + run.status, run.status)}
            </button>
          ))}
          {runId && (
            <RunDetailsDialog
              runId={runId}
              open
              onOpenChange={(open) => {
                if (!open) setRunId(null);
              }}
            />
          )}
        </section>
      )}
      {!!failed.length && (
        <div role="alert">
          {t('flat.relatedError')}{' '}
          <button
            type="button"
            className="ui-at-btn"
            onClick={() =>
              failed.forEach((query) => {
                void query.refetch();
              })
            }
          >
            {t('flat.retry')}
          </button>
        </div>
      )}
    </div>
  );
}
