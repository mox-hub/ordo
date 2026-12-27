import { IconButton } from '@/components/aui/icon-button';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { HugeiconsIcon } from '@hugeicons/react';
import { Add01Icon, SlidersHorizontalIcon, ChartLineData01Icon } from '@hugeicons/core-free-icons';
import { arrowPick } from '@/shared/layout/affectui/kanban';
import { FavoriteToggle } from '@/shared/components/favorite-toggle';
import type { Task } from '../api/issue-api';
import type { IssueView } from './kanban-model';
import { IssueViews } from './issue-board';

type Scope = 'all' | 'active' | 'completed';
interface Props {
  bugs?: boolean;
  aiId: string;
  tasks: Task[];
  view: IssueView;
  change: (view: IssueView) => void;
  scope: Scope;
  setScope: (scope: Scope) => void;
  onCreate: () => void;
  toolsOpen: boolean;
  toggleTools: () => void;
  toggleStats: () => void;
  statsVisible: boolean;
  children: ReactNode;
}

// screens/kanban.tsx 的路径栏、视图切换、范围与创建行，复用 Ordo 筛选/分组控件。
export function KanbanToolbar({
  bugs,
  aiId,
  tasks,
  view,
  change,
  scope,
  setScope,
  onCreate,
  toolsOpen,
  toggleTools,
  toggleStats,
  statsVisible,
  children,
}: Props) {
  const { t } = useTranslation();
  const title = t(bugs ? 'flat.bugs' : 'flat.issues');
  const closed = tasks.filter((item) => item.status === 'done' || item.status === 'canceled').length;
  const scopes = [
    ['all', t('flat.all'), tasks.length],
    ['active', t('flat.active'), tasks.length - closed],
    ['completed', t('flat.finished'), closed],
  ] as const;
  return (
    <>
      <header className="ui-kbn__bar">
        <h1 className="ui-kbn__path">
          <span>{title}</span>
          <i>/</i>
          <b>{t('viewDisplay.views.' + view)}</b>
          <FavoriteToggle label={title} aiId={aiId} />
        </h1>
        <div className="ui-kbn__tools">
          {children}
          <IconButton
            icon={SlidersHorizontalIcon}
            label={t('flat.showTools')}
            aria-expanded={toolsOpen}
            pressed={toolsOpen}
            onClick={toggleTools}
          />
          <IconButton
            icon={ChartLineData01Icon}
            pressed={statsVisible}
            label={t(statsVisible ? 'flat.hideStats' : 'flat.showStats')}
            onClick={toggleStats}
          />
          <IssueViews value={view} onChange={change} variants={['board', 'list', 'gantt', 'table']} />
        </div>
      </header>
      <div className="ui-kbn__toolbar">
        <div className="ui-kbn__scopes" role="tablist" aria-label={t('flat.status')} onKeyDown={arrowPick}>
          {scopes.map(([value, label, count]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={scope === value}
              tabIndex={scope === value ? 0 : -1}
              onClick={() => setScope(value)}
            >
              {label}
              <span>{count}</span>
            </button>
          ))}
        </div>
        <button
          className="ui-kbn__new"
          type="button"
          data-ai-component={aiId + '.new-button'}
          data-ai-role="submit"
          data-ai-action={aiId + '.new-button.click'}
          onClick={onCreate}
        >
          <HugeiconsIcon icon={Add01Icon} size={15} />
          {t(bugs ? 'task.bug.report' : 'flat.new')}
        </button>
      </div>
    </>
  );
}
