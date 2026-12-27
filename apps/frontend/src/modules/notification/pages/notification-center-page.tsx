import { useState, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Archive, Clock, MoreHorizontal, Search } from 'lucide-react';
import { FilterIcon, Settings02Icon } from '@hugeicons/core-free-icons';
import { Button } from '@/components/aui/button';
import { IconButton } from '@/components/aui/icon-button';
import { DropdownMenu } from '@/components/aui/dropdown-menu';
import { Skeleton } from '@/components/aui/skeleton';
import { TextField } from '@/components/aui/text-field';
import { FavoriteToggle } from '@/shared/components/favorite-toggle';
import { DecisionReader, reviewKey } from '@/shared/decision-card/decision-reader';
import { DecisionReceiptRow } from '@/shared/decision-card/decision-receipt';
import { DecisionReviewModal } from '@/shared/decision-card/decision-review-modal';
import type { DecisionReceiptData } from '@/shared/decision-card/types';
import { useNarrowPane } from '@/shared/layout/use-narrow-pane';
import { CORE_AI_PAGE_IDS } from '@/shared/layout/ai-identifiers';
import { Facts } from '@/shared/layout/affectui/inbox';
import { NotificationSettingsDialog } from '../components/notification-settings-dialog';
import { InboxItemRow } from '../components/inbox-item-row';
import { useActionableInbox } from '../hooks/use-actionable-inbox';
import type { ActionableInboxItem } from '../types/inbox';
import './notification-center-page.css';

export function NotificationCenterPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const linked = params.get('decision');
  const { ref, narrow } = useNarrowPane(760);
  const inbox = useActionableInbox();
  const { items, activeTab, isLoading, isError, busyDecisionId, handleDecisionAction } = inbox;
  const [selectedId, select] = useState<string>();
  const [settings, setSettings] = useState(false);
  const [review, setReview] = useState(false);
  const [receipt, setReceipt] = useState<DecisionReceiptData>();
  const [cursor, setCursor] = useState<string>();
  const linkedItem = linked ? inbox.allItems.find((i) => i.rawDecision?.id === linked) : undefined;
  const item =
    receipt || isError || isLoading
      ? undefined
      : linked
        ? linkedItem
        : (items.find((i) => i.id === selectedId) ?? (!narrow ? items[0] : undefined));
  const tabStop = items.find((i) => i.id === cursor) ?? items.find((i) => i.id === item?.id) ?? items[0];
  const showReader = !!(receipt || item || linked) && !isError && !isLoading;
  const decisions = items.flatMap((i) => (i.rawDecision ? [i.rawDecision] : []));
  const choose = (id?: string) => {
    if (linked)
      setParams(
        (prev) => {
          prev.delete('decision');
          return prev;
        },
        { replace: true },
      );
    select(id);
    setReceipt(undefined);
  };
  const move = (e: KeyboardEvent<HTMLDivElement>) => {
    const at = items.indexOf(tabStop);
    const next = { ArrowUp: at - 1, ArrowDown: at + 1, Home: 0, End: items.length - 1 }[e.key];
    if (next === undefined || !items.length || busyDecisionId) return;
    e.preventDefault();
    const index = (next + items.length) % items.length;
    setCursor(items[index].id);
    e.currentTarget.querySelectorAll<HTMLElement>('[role=option]')[index]?.focus();
    if (!narrow) choose(items[index].id);
  };
  const resolved = (r: DecisionReceiptData) => {
    choose();
    setReceipt(r);
  };
  const busy = !!busyDecisionId;
  const panel = item?.rawDecision;
  return (
    <div
      ref={ref}
      className="ui-ib ordo-inbox"
      data-narrow={narrow || undefined}
      data-ai-page={CORE_AI_PAGE_IDS.notificationCenter}
      data-ai-component="notification.notification-center.shell"
      data-ai-role="page"
    >
      {(!narrow || !showReader) && (
        <aside className="ui-ib-list">
          <header className="ui-ib-list__head">
            <h1 className="ui-ib-list__title">
              {t('notification.title')}
              <FavoriteToggle label={t('notification.title')} />
            </h1>
            <div className="flex items-center gap-1">
              {decisions.length > 0 && (
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={busy || isError}
                  onClick={() => setReview(true)}
                  data-ai-action="decision.quick-review"
                >
                  {t('flat.inQuick')} · {decisions.length}
                </Button>
              )}
              <IconButton
                size="sm"
                icon={Settings02Icon}
                label={t('flat.inSettings')}
                data-ai-component="notification.settings-button"
                onClick={() => setSettings(true)}
              />
              <DropdownMenu
                align="end"
                trigger={({ triggerProps }) => (
                  <IconButton
                    {...triggerProps}
                    size="sm"
                    icon={<MoreHorizontal size={16} />}
                    label={t('flat.inMore')}
                  />
                )}
                items={[
                  { label: t('flat.inAllRead'), onSelect: inbox.markAllRead },
                  {
                    label: t('flat.inClearAll'),
                    disabled: !items.length || busy || activeTab === 'cleared',
                    onSelect: () => {
                      inbox.clearAllCurrent();
                      choose();
                    },
                  },
                  { label: t('flat.inRefetch'), onSelect: inbox.refetch },
                ]}
              />
            </div>
          </header>
          <div className="ordo-inbox-search">
            <TextField
              size="sm"
              value={inbox.searchQuery}
              disabled={busy}
              onChange={(e) => {
                choose();
                inbox.setSearchQuery(e.target.value);
              }}
              placeholder={t('flat.inSearch')}
              prefix={<Search size={14} />}
              className="min-w-0 flex-1"
            />
            <DropdownMenu
              align="end"
              trigger={({ triggerProps }) => (
                <IconButton
                  {...triggerProps}
                  size="sm"
                  icon={FilterIcon}
                  disabled={busy}
                  pressed={inbox.typeFilter !== 'all'}
                  label={t('flat.inFilter.' + inbox.typeFilter)}
                />
              )}
              items={(['all', 'decision', 'agent', 'issue'] as const).map((type) => ({
                label: t('flat.inFilter.' + type),
                checked: inbox.typeFilter === type,
                onSelect: () => {
                  choose();
                  inbox.setTypeFilter(type);
                },
              }))}
            />
          </div>
          <div className="ui-ib-seg" role="group" aria-label={t('notification.title')}>
            {(['important', 'other', 'snoozed', 'cleared'] as const).map((tab) => (
              <Button
                key={tab}
                size="sm"
                variant="ghost"
                aria-pressed={tab === activeTab}
                disabled={busy}
                onClick={() => {
                  choose();
                  inbox.setActiveTab(tab);
                }}
              >
                <span>{t('flat.inTabs.' + tab)}</span>
                {inbox.counts[tab] > 0 && <span className="ui-ib-num">{inbox.counts[tab]}</span>}
              </Button>
            ))}
          </div>
          {isLoading ? (
            <div className="space-y-4 p-4">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} height={36} />
              ))}
            </div>
          ) : isError ? (
            <div className="ui-ib-rows__empty" role="alert">
              {t('flat.inError')}{' '}
              <Button size="sm" variant="secondary" onClick={inbox.refetch}>
                {t('common.retry')}
              </Button>
            </div>
          ) : (
            <div
              className="ui-ib-rows"
              role="listbox"
              aria-label={t('notification.title')}
              onKeyDown={move}
              aria-disabled={busy}
            >
              {items.map((i) => (
                <InboxItemRow
                  key={i.id}
                  item={i}
                  selected={item?.id === i.id}
                  tabStop={tabStop?.id === i.id}
                  onSelect={() => {
                    if (!busy) {
                      setCursor(i.id);
                      choose(i.id);
                    }
                  }}
                />
              ))}
              {!items.length && <p className="ui-ib-rows__empty">{t('flat.inEmpty')}</p>}
            </div>
          )}
        </aside>
      )}
      {(!narrow || showReader) && (
        <section
          key={item?.id || receipt?.decision.id}
          className="ui-ib-detail"
          aria-label={item?.title || t('flat.inDecision')}
        >
          <header className="ordo-inbox-tools">
            {narrow ? (
              <IconButton
                label={t('decision.review.backToInbox')}
                icon={<ArrowLeft size={16} />}
                disabled={busy}
                onClick={() => choose()}
              />
            ) : (
              <span>{t(panel || receipt ? 'flat.inDecision' : 'flat.inNotice')}</span>
            )}
            {item && <ItemTools item={item} inbox={inbox} done={() => choose()} />}
          </header>
          {receipt ? (
            <div className="ui-ib-col" role="status">
              <h2 className="ui-ib-q mb-5">{receipt.decision.title}</h2>
              <DecisionReceiptRow receipt={receipt} />
              <Button className="mt-5" variant="secondary" onClick={() => choose()}>
                {t(narrow ? 'decision.review.backToInbox' : 'flat.inNext')}
              </Button>
            </div>
          ) : panel ? (
            <DecisionReader
              key={reviewKey(panel)}
              decision={panel}
              busy={busy || review}
              onAction={handleDecisionAction}
              onResolved={resolved}
              onVisit={navigate}
              onRefresh={inbox.refetch}
            />
          ) : item ? (
            <article className="ui-ib-col ordo-reader">
              <p className="ui-ib-meta">{item.actionTag?.label || t('flat.inNotice')}</p>
              <h2 className="ui-ib-q">{item.title}</h2>
              {item.subtitle && <p className="ui-ib-context">{item.subtitle}</p>}
              <div className="ui-ib-answer">
                <Facts
                  facts={[{ label: t('flat.inReceived'), value: new Date(item.createdAt).toLocaleString() }]}
                />
              </div>
              <div className="ui-ib-foot">
                {item.issueId && (
                  <Button onClick={() => navigate('/app/issues/' + item.issueId)}>{t('flat.inIssue')}</Button>
                )}
                {item.isUnread && item.rawNotification && (
                  <Button
                    variant="secondary"
                    onClick={() => {
                      select(item.id);
                      inbox.markRead(item.rawNotification!.id);
                    }}
                  >
                    {t('flat.inRead')}
                  </Button>
                )}
              </div>
            </article>
          ) : (
            !isLoading &&
            !isError && (
              <div className="ui-ib-center">
                <div className="ui-ib-caught">
                  <p className="ui-ib-caught__title">{t(linked ? 'flat.inMissing' : 'flat.inEmpty')}</p>
                  {linked && (
                    <Button variant="ghost" onClick={() => choose()}>
                      {t('decision.review.backToInbox')}
                    </Button>
                  )}
                </div>
              </div>
            )
          )}
        </section>
      )}
      <NotificationSettingsDialog open={settings} onOpenChange={setSettings} />
      <DecisionReviewModal
        open={review}
        onClose={() => setReview(false)}
        decisions={decisions}
        busyId={busyDecisionId}
        onAction={handleDecisionAction}
        onVisit={navigate}
        onRefresh={inbox.refetch}
        onReceipt={resolved}
      />
    </div>
  );
}

function ItemTools({
  item,
  inbox,
  done,
}: {
  item: ActionableInboxItem;
  inbox: ReturnType<typeof useActionableInbox>;
  done: () => void;
}) {
  const { t } = useTranslation();
  const busy = !!inbox.busyDecisionId;
  return (
    <div className="flex items-center gap-1">
      {item.isSnoozed || item.isCleared ? (
        <Button
          size="sm"
          disabled={busy}
          variant="secondary"
          onClick={() => {
            inbox.restoreItem(item.id);
            done();
          }}
        >
          {t('flat.inRestore')}
        </Button>
      ) : (
        <DropdownMenu
          align="end"
          trigger={({ triggerProps }) => (
            <Button {...triggerProps} disabled={busy} size="sm" variant="ghost" icon={<Clock size={14} />}>
              {t('flat.inLater')}
            </Button>
          )}
          items={[1, 3, 24].map((n) => ({
            label: t('flat.inHours', { n }),
            onSelect: () => {
              inbox.snoozeItem(item.id, n * 3600000);
              done();
            },
          }))}
        />
      )}
      {!item.isCleared && (
        <IconButton
          size="sm"
          disabled={busy}
          label={t('flat.inClear')}
          icon={<Archive size={15} />}
          onClick={() => {
            inbox.clearItem(item.id);
            done();
          }}
        />
      )}
    </div>
  );
}
