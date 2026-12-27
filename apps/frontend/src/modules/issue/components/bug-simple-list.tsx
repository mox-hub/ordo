/** 缺陷列表复用 screens/kanban 的分组和行。编辑、右键与渐进挂载由 Ordo 负责。 */
import { Checkbox } from '@/components/aui/checkbox';
import { IconButton } from '@/components/aui/icon-button';
import { useMemo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { HugeiconsIcon } from '@hugeicons/react';
import { Add01Icon, ArrowDown01Icon, Folder01Icon } from '@hugeicons/core-free-icons';
import { DataList, ListAvatar, type DataListProgress } from '@/shared/components/data-list';
import { KanbanListRow, Priority } from '@/shared/layout/affectui/kanban';
import { useIssueRowMenu } from '@/shared/context-menu/use-issue-row-menu';
import { useStatuses } from '@/modules/core-config/hooks/use-metadata';
import type { Task } from '../api/issue-api';
import { IssueCellDataProvider, SeverityCell, StatusCell, AssigneeCell } from './cell-editors';
import { AiExecutionBadge, type IssueAiExecutionState } from './ai-execution-badge';
import { StatusMarkFor, cardFor, markFor } from './issue-board';
import { groupKey, severities, type IssueGrouping, type Severity } from './kanban-model';

export type BugSimpleGroupBy = IssueGrouping | 'none';
export interface BugSimpleListProps {
  bugs: Task[];
  loading?: boolean;
  emptyMessage?: string;
  onBugClick?: (bug: Task) => void;
  groupBy?: BugSimpleGroupBy;
  onGroupCreate?: (key: string, items: Task[]) => void;
  groupProgress?: (items: Task[]) => DataListProgress | null;
  getProjectName?: (projectId: string | null | undefined) => string;
  getAiExecution?: (bug: Task) => IssueAiExecutionState | null | undefined;
  selectionActions?: (selected: Task[], close: () => void) => ReactNode;
  className?: string;
}

export function BugSimpleList({
  bugs,
  loading,
  emptyMessage,
  onBugClick,
  groupBy = 'none',
  onGroupCreate,
  groupProgress,
  getProjectName,
  getAiExecution,
  selectionActions,
  className,
}: BugSimpleListProps) {
  const { t } = useTranslation();
  const { data: statuses = [] } = useStatuses(undefined, 'task');
  const names = new Map(statuses.map((status) => [status.key, status.name]));
  const projectIds = useMemo(() => bugs.map((b) => b.projectId), [bugs]);
  const context = useIssueRowMenu({ kind: 'bug', entityName: t('flat.bugs') });
  const statusText = (key: string) => names.get(key) ?? t('task.status.' + key, key);
  return (
    <IssueCellDataProvider projectIds={projectIds}>
      <DataList
        items={bugs}
        loading={loading}
        className={className}
        size="comfortable"
        emptyMessage={emptyMessage || t('flat.noMatch')}
        selectable
        selectionActions={selectionActions}
        groupBy={groupBy === 'none' ? undefined : (bug) => groupKey(bug, groupBy)}
        groupLabel={(key) => {
          if (groupBy === 'severity')
            return {
              label: t('flat.level_' + key),
              order: severities.indexOf(key as Severity),
              icon: <Priority tone={markFor(key)} />,
            };
          if (groupBy === 'project')
            return {
              label: getProjectName?.(key === 'none' ? null : key) || key,
              icon: <HugeiconsIcon icon={Folder01Icon} size={15} />,
            };
          return {
            label: statusText(key),
            icon: <StatusMarkFor status={key} />,
            order: statuses.find((s) => s.key === key)?.order,
          };
        }}
        onGroupCreate={onGroupCreate}
        renderGroupProgress={groupProgress}
        onItemClick={onBugClick}
        onItemContextMenu={context}
        renderGroup={(meta, count, expanded, toggle, add) => (
          <div className="ui-kbn-group__head" data-ai-role="group">
            <button className="ordo-bug-group" type="button" onClick={toggle} aria-expanded={expanded}>
              <HugeiconsIcon icon={ArrowDown01Icon} size={12} />
              {meta.icon}
              <span className="ui-kbn-group__label">{meta.label}</span>
              <span className="ui-kbn-col__count">{count}</span>
            </button>
            {add && (
              <IconButton
                icon={Add01Icon}
                label={t('task.bug.report') + ' · ' + meta.label}
                onClick={add}
              />
            )}
          </div>
        )}
        renderRow={(bug, { active, selected, toggle }) => {
          const severity = groupKey(bug, 'severity');
          const project = getProjectName?.(bug.projectId);
          const ai = getAiExecution?.(bug);
          const tags = bug.issueTags?.map((rel) => rel.tag.name) ?? [];
          const card = cardFor(bug);
          const assignee = bug.assignee?.displayName || bug.assignee?.username || bug.aiAgent?.name;
          return (
            <div
              data-row-id={bug.id}
              className="ui-kbn-row"
              data-checked={selected || undefined}
              data-cursor={active || undefined}
              onClick={() => onBugClick?.(bug)}
            >
              <div className="ordo-bug-check" onClick={(event) => event.stopPropagation()}>
                <Checkbox
                  checked={selected}
                  onChange={toggle}
                  aria-label={t('flat.select') + ' ' + bug.title}
                />
              </div>
              <button type="button" className="ordo-bug-open" data-row-trigger="" title={bug.title}>
                <KanbanListRow card={card} number={bug.shortId || bug.id.slice(0, 8)}>
                  <span className="ui-kbn-card__foot">
                    {ai?.isExecuting ? (
                      <AiExecutionBadge execution={ai} size="xs" variant="compact" />
                    ) : (
                      <span
                        className="ui-kbn-card__state"
                        title={[project, ...tags].filter(Boolean).join(' · ')}
                      >
                        <span>
                          {[groupBy !== 'project' ? project : null, ...tags].filter(Boolean).join(' · ')}
                        </span>
                      </span>
                    )}
                  </span>
                </KanbanListRow>
              </button>
              <div className="ordo-bug-attrs">
                <StatusCell task={bug}>
                  <span className="ordo-bug-field">
                    <StatusMarkFor status={bug.status} />
                    <span>{statusText(bug.status)}</span>
                  </span>
                </StatusCell>
                <SeverityCell task={bug}>
                  <span className="ordo-bug-field">
                    <Priority tone={markFor(severity)} />
                    {t('flat.level_' + severity)}
                  </span>
                </SeverityCell>
                <AssigneeCell task={bug}>
                  <ListAvatar name={assignee} url={bug.assignee?.avatarUrl} />
                </AssigneeCell>
              </div>
            </div>
          );
        }}
      />
    </IssueCellDataProvider>
  );
}
