/**
 * affectUI screens/agent-tasks.tsx @32459ff · AgentTasksScreen 受控版。
 * 在既有 AppShell 内挂载原屏主区。新建走 Ordo 的统一弹窗，所有视图使用同一份查询结果。
 */
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { HugeiconsIcon } from '@hugeicons/react';
import { Add01Icon, MoreHorizontalIcon, SlidersHorizontalIcon } from '@hugeicons/core-free-icons';
import { rove } from '@/shared/layout/affectui/rove';
import { DropdownMenu } from '@/components/aui/dropdown-menu';
import '@/shared/layout/affectui/agent-tasks.css';
import './issue-workspace.css';

type Filter = 'all' | 'active' | 'completed';
interface AgentTasksHeaderProps {
  count: number;
  filtered: boolean;
  loading: boolean;
  filter: Filter;
  setFilter: (filter: Filter) => void;
  expanded: boolean;
  setExpanded: (open: boolean) => void;
  statsVisible: boolean;
  toggleStats: () => void;
  onImport: () => void;
  onExport: () => void;
  onCreate: () => void;
  children: ReactNode;
}

export function AgentTasksHeader(props: AgentTasksHeaderProps) {
  const { t } = useTranslation();
  const tabs = [
    ['all', t('flat.all')],
    ['active', t('flat.active')],
    ['completed', t('flat.finished')],
  ] as const;
  return (
    <header className="ui-at-head">
      <h1 className="ui-at-title">
        <span>{t('flat.issues')}</span>
        {!props.loading && (
          <span className="ui-at-num ui-at-title__count">
            <span className="sr-only">
              {props.filtered ? t('task.stats.showingFiltered', '当前显示') : t('task.title')}
            </span>
            {props.filtered ? (
              props.count
            ) : (
              <>
                <span aria-hidden>{props.count}</span>
                <span className="sr-only">
                  {t('task.pagination.total', '共 {{total}} 条', { total: props.count })}
                </span>
              </>
            )}
          </span>
        )}
      </h1>
      <div
        className="ui-at-seg"
        role="tablist"
        aria-label={t('flat.status')}
        onKeyDown={(e) =>
          rove(
            e,
            tabs.map(([value]) => value),
            props.filter,
            props.setFilter,
          )
        }
      >
        {tabs.map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={props.filter === value}
            tabIndex={props.filter === value ? 0 : -1}
            aria-controls="issue-view-content"
            onClick={() => props.setFilter(value)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="ordo-issue-actions">
        {props.children}
        <button
          type="button"
          className="ui-as-icon-btn"
          aria-expanded={props.expanded}
          aria-controls="issue-view-tools"
          title={t('flat.showTools')}
          aria-label={t('flat.showTools')}
          onClick={() => props.setExpanded(!props.expanded)}
        >
          <HugeiconsIcon icon={SlidersHorizontalIcon} size={16} />
        </button>
        <DropdownMenu
          align="end"
          aria-label={t('flat.more', '更多操作')}
          trigger={({ triggerProps }) => (
            <button
              {...triggerProps}
              type="button"
              className="ui-as-icon-btn"
              title={t('flat.more', '更多操作')}
              aria-label={t('flat.more', '更多操作')}
            >
              <HugeiconsIcon icon={MoreHorizontalIcon} size={17} />
            </button>
          )}
          items={[
            {
              label: props.statsVisible ? t('flat.hideStats') : t('flat.showStats'),
              onSelect: props.toggleStats,
            },
            { label: t('task.import.action', '导入'), onSelect: props.onImport },
            { label: t('common.download', 'Download') + ' CSV / JSON', onSelect: props.onExport },
          ]}
        />
        <button
          type="button"
          className="ui-at-btn ui-at-head__new"
          aria-label={t('task.create')}
          data-ai-component="task.tasks-list.new-button"
          data-ai-action="task.tasks-list.new-button.click"
          data-ai-role="submit"
          onClick={props.onCreate}
        >
          <HugeiconsIcon icon={Add01Icon} size={14} />
          <span>{t('flat.new')}</span>
        </button>
      </div>
    </header>
  );
}
