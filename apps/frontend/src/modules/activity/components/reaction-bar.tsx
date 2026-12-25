/**
 * ReactionBar - 评论/活动表情回应条（图1 Linear 风格 chips + 添加表情按钮）
 */
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SmilePlusIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Button } from '@/components/aui/button';
import { Popover } from '@/components/aui/popover';
import { cn } from '@/lib/utils';
import { EmojiPicker } from '@/shared/components/emoji-picker/emoji-picker';
import type { ActivityItem, ActivityReactionGroup } from '../api/activity-api';
import { useToggleReaction } from '../hooks/use-activity';

export function ReactionBar({
  activity,
  entityId,
}: {
  activity: ActivityItem;
  entityId: string;
}) {
  const { t } = useTranslation();
  const toggleReaction = useToggleReaction(entityId);
  const [pickerOpen, setPickerOpen] = useState(false);

  const toggle = (emoji: string) => {
    toggleReaction.mutate(
      { activityId: activity.id, emoji },
      {
        onSuccess: () => setPickerOpen(false),
      },
    );
  };

  const hasReactions = activity.reactions.length > 0;

  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-1">
      {activity.reactions.map((group) => (
        <ReactionChip
          key={group.emoji}
          group={group}
          onToggle={() => toggle(group.emoji)}
        />
      ))}
      {/* aui Popover 挂在父元素上：trigger 与 Popover 包进同一 inline 容器 */}
      <span className="relative inline-flex">
        <Button
          variant="ghost"
          size="sm"
          icon={<HugeiconsIcon icon={SmilePlusIcon} size={14} />}
          aria-label={t('activity.reaction.add')}
          title={t('activity.reaction.add')}
          aria-haspopup="dialog"
          aria-expanded={pickerOpen}
          onClick={() => setPickerOpen((o) => !o)}
          className={cn(!hasReactions && 'opacity-0 transition-opacity group-hover/comment:opacity-100', hasReactions && 'opacity-100')}
        />
        <Popover
          open={pickerOpen}
          onClose={() => setPickerOpen(false)}
          align="start"
          width={300}
        >
          <EmojiPicker onSelect={toggle} />
        </Popover>
      </span>
    </div>
  );
}

function ReactionChip({
  group,
  onToggle,
}: {
  group: ActivityReactionGroup;
  onToggle: () => void;
}) {
  const { t } = useTranslation();
  const names = group.users.map((u) => u.displayName).join(', ');
  return (
    <button
      type="button"
      onClick={onToggle}
      title={names || undefined}
      className={cn(
        'inline-flex h-6 items-center gap-1 rounded-full border px-2 text-xs transition-colors',
        group.reactedByMe
          ? 'border-accent-blue/40 bg-accent-blue-light text-accent-blue'
          : 'border-border bg-muted/40 text-muted-foreground hover:bg-muted',
      )}
    >
      <span className="text-sm leading-none">{group.emoji}</span>
      {group.count > 1 && <span className="text-2xs font-medium">{group.count}</span>}
      <span className="sr-only">{t('activity.reaction.reacted', { count: group.count })}</span>
    </button>
  );
}
