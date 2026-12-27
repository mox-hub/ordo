import { IconButton } from '@/components/aui/icon-button';
/** 复用本地 screens/kanban.tsx 的 issue、props、导航和分区，数据及动作走页面 hooks。 */
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  ArrowUp01Icon,
  ArrowDown01Icon,
  ArrowLeft01Icon,
  SidebarRightIcon,
  Delete02Icon,
  Link01Icon,
  Tick02Icon,
} from '@hugeicons/core-free-icons';
import type { OSubPageToolbarProps } from '@/components/aui/o-subpage-toolbar';
import { KanbanIssue, KanbanProperties } from '@/shared/layout/affectui/kanban';
import { toast } from '@/components/aui/toaster';
import type { Task } from '../api/issue-api';
import '@/shared/layout/affectui/kanban.css';
import './issue-detail-screen.css';

export function IssueDetailBar({
  aiId,
  backLabel,
  breadcrumbs = [],
  actions,
  pager,
  sidebar,
  onDelete,
}: OSubPageToolbarProps & { onDelete: () => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success(t('flat.copied'));
    } catch {
      toast.error(t('flat.copyError'));
    }
  };
  return (
    <header className="ui-kbn__bar" data-ai-role="nav" data-ai-component={aiId + '.sub-page-toolbar'}>
      <nav className="ui-kbn__path" aria-label={t('flat.path')}>
        <IconButton
          icon={ArrowLeft01Icon}
          label={backLabel || t('common.back')}
          onClick={() =>
            window.history.state?.idx > 0 ? navigate(-1) : navigate(breadcrumbs[0]?.to ?? '/app/issues')
          }
        />
        {breadcrumbs.map(({ label, to }, index) => (
          <span className="ordo-crumb" key={index}>
            {index > 0 && <i>/</i>}
            {to ? (
              <Link className="ui-kbn__crumb truncate" to={to}>
                {label}
              </Link>
            ) : (
              <b className="ui-kbn__crumb-issue">{label}</b>
            )}
          </span>
        ))}
        {actions}
      </nav>
      <div className="ui-kbn__tools">
        {pager && (
          <>
            <span className="ui-kbn__pos">{pager.position}</span>
            <IconButton
              icon={ArrowUp01Icon}
              label={t('flat.prev')}
              disabled={!pager.hasPrev}
              onClick={pager.onPrev}
              data-ai-action={aiId + '.pager.prev'}
            />
            <IconButton
              icon={ArrowDown01Icon}
              label={t('flat.next')}
              disabled={!pager.hasNext}
              onClick={pager.onNext}
              data-ai-action={aiId + '.pager.next'}
            />
          </>
        )}
        <IconButton icon={Link01Icon} label={t('flat.copy')} onClick={copyLink} />
        <IconButton
          icon={Delete02Icon}
          label={t('common.delete')}
          onClick={onDelete}
          data-ai-action={aiId + '.delete.click'}
        />
        {sidebar && (
          <IconButton
            icon={SidebarRightIcon}
            onClick={sidebar.onToggle}
            data-ai-component={aiId + '.sidebar-toggle'}
            pressed={sidebar.open}
            label={sidebar.open ? t('flat.hideDetail') : t('flat.showDetail')}
          />
        )}
      </div>
    </header>
  );
}

export function IssueField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

interface DetailProps {
  shortId: string;
  hidden: boolean;
  children: ReactNode;
  fields: ReactNode;
  secondary?: ReactNode;
  label: string;
  updated: string;
}

export function IssueDetailScreen({
  shortId,
  hidden,
  children,
  fields,
  secondary,
  label,
  updated,
}: DetailProps) {
  const { t } = useTranslation();
  const [collapsed, setCollapsed] = useState(false);
  const side = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!hidden && side.current && getComputedStyle(side.current).order === '-1') {
      side.current.scrollIntoView({ block: 'start' });
    }
  }, [hidden]);
  const heading = (
    <button
      className="ordo-attributes-toggle"
      type="button"
      aria-expanded={!collapsed}
      onClick={() => setCollapsed(!collapsed)}
    >
      {label}
      <HugeiconsIcon icon={ArrowDown01Icon} size={14} />
    </button>
  );
  return (
    <KanbanIssue
      label={shortId}
      sidebar={
        !hidden && (
          <div ref={side} className="ordo-issue-side">
            <KanbanProperties label={label} heading={heading} meta={t('flat.updated') + ' · ' + updated}>
              {!collapsed && fields}
            </KanbanProperties>
            {secondary}
          </div>
        )
      }
    >
      {children}
    </KanbanIssue>
  );
}

export function IssueChecklist({ items }: { items: Task['todoItems'] }) {
  const { t } = useTranslation();
  if (!items?.length) return null;
  return (
    <section className="ui-kbn-issue__section">
      <h3 className="ui-kbn-issue__head">
        {t('flat.progress')}
        <span className="ui-kbn-col__count">
          {items.filter((i) => i.completed).length}/{items.length}
        </span>
      </h3>
      {[...items]
        .sort((a, b) => a.order - b.order)
        .map((step) => (
          <div className="ui-kbn-sub ordo-task-step" data-done={step.completed || undefined} key={step.id}>
            <span className="ui-kbn-sub__ring">
              {step.completed && <HugeiconsIcon icon={Tick02Icon} size={13} />}
            </span>
            <span className="sr-only">{t(step.completed ? 'flat.checked' : 'flat.pending')}</span>
            {step.content}
          </div>
        ))}
    </section>
  );
}
