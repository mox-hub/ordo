import { Bell, CircleCheck, CircleHelp, GitPullRequest, ShieldAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { InboxRow } from '@/shared/layout/affectui/inbox';
import { formatRelativeTime } from '@/shared/lib/date-format';
import type { ActionableInboxItem } from '../types/inbox';

export function InboxItemRow({
  item,
  selected,
  tabStop,
  onSelect,
}: {
  item: ActionableInboxItem;
  selected: boolean;
  tabStop: boolean;
  onSelect: () => void;
}) {
  const { t } = useTranslation();
  const d = item.rawDecision;
  const Icon = !d
    ? Bell
    : d.kind === 'approval'
      ? ShieldAlert
      : d.kind === 'clarify'
        ? CircleHelp
        : d.kind === 'acceptance'
          ? CircleCheck
          : GitPullRequest;
  const kind = !d
    ? 'pick'
    : d.kind === 'acceptance'
      ? 'approval'
      : d.kind === 'approval' || d.kind === 'clarify'
        ? 'question'
        : 'decision';
  const task = d
    ? [
        t('flat.inTypes.' + d.kind),
        d.projectName || d.proposer?.name,
        d.riskLevel === 'high_risk' && t('decision.riskHigh'),
      ]
        .filter(Boolean)
        .join(' · ')
    : item.actionTag?.label || item.actor?.name || t('flat.inNotice');
  return (
    <InboxRow
      item={{ id: item.id, question: item.title, task, kind, unread: item.isUnread }}
      time={formatRelativeTime(item.createdAt)}
      icon={<Icon size={15} />}
      selected={selected}
      tabStop={tabStop}
      onPick={onSelect}
    />
  );
}
