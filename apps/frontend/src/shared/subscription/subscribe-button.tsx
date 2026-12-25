/**
 * SubscribeButton - 页面订阅按钮（收藏按钮右侧，参考 Linear 订阅者交互）。
 * 收起态：订阅者头像栈（无订阅者时人形加号图标）；点击弹出订阅者管理浮层：
 * 搜索过滤 + 成员/智能体两组勾选（图1），勾选即全量替换订阅者集合。
 * 作用域按当前路由自动推导（详情页/项目页），无法推导时不渲染。
 */
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Search, UserRoundPlus } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { cn } from '@/lib/utils';
import { Avatar } from '@/components/aui/avatar';
import { Checkbox } from '@/components/aui/checkbox';
import { Popover } from '@/components/aui/popover';
import { TextField as Input } from '@/components/aui/text-field';
import { listMembers } from '@/modules/team-member/api/team-member-api';
import type { Member } from '@/shared/member/types';
import {
  useMySubscriptions,
  useRouteSubscriptionScope,
  useSetSubscribers,
  useSubscribers,
} from './use-subscription';

interface SubscribeButtonProps {
  className?: string;
}

export function SubscribeButton({ className }: SubscribeButtonProps) {
  const { t } = useTranslation();
  const scope = useRouteSubscriptionScope();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');

  const { data } = useSubscribers(scope);
  const { data: my } = useMySubscriptions();
  const setMutation = useSetSubscribers(scope ?? { entityType: '-', entityId: '-' });

  // 弹层打开时拉取全量成员（人类 + 智能体），勾选即替换订阅者集合
  const { data: allMembers } = useQuery({
    queryKey: ['members', 'for-subscribe'],
    queryFn: () => listMembers({ status: 'active', limit: 200 }),
    enabled: open,
    staleTime: 60 * 1000,
  });

  if (!scope) return null;

  const subscribers = data?.items ?? [];
  const myMemberId = my?.memberId ?? null;
  const subscribed = myMemberId ? subscribers.some((m) => m.memberId === myMemberId) : false;
  const checkedIds = new Set(subscribers.map((m) => m.memberId));

  const toggle = (memberId: string) => {
    const next = checkedIds.has(memberId)
      ? subscribers.filter((m) => m.memberId !== memberId).map((m) => m.memberId)
      : [...subscribers.map((m) => m.memberId), memberId];
    setMutation.mutate(next);
  };

  const all = (allMembers?.items ?? []) as Member[];
  const keyword = search.trim().toLowerCase();
  const match = (m: Member) =>
    !keyword || m.displayName.toLowerCase().includes(keyword) || (m.handle ?? '').toLowerCase().includes(keyword);
  const humans = all.filter((m) => m.type !== 'ai_agent' && match(m));
  const agents = all.filter((m) => m.type === 'ai_agent' && match(m));

  const renderRow = (m: Member) => {
    const checked = checkedIds.has(m.id);
    return (
      <button
        key={m.id}
        type="button"
        onClick={() => toggle(m.id)}
        className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors hover:bg-accent hover:text-foreground"
        data-ai-component="ui.subscribe-row"
        data-checked={checked}
      >
        <Checkbox checked={checked} aria-hidden="true" className="pointer-events-none size-3.5" />
        <Avatar size={20} name={m.displayName} src={m.avatarUrl} />
        <span className="min-w-0 flex-1 truncate">{m.displayName}</span>
      </button>
    );
  };

  return (
    /* aui Popover 纯受控：触发钮与浮层同包裹层（anchor=父元素），外点/ESC 由 aui 自管 */
    <span className="relative inline-flex">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="dialog"
        aria-expanded={open}
        // 订阅文案键位于 assistant.subscribe 命名空间（勿写裸 subscribe.*，会渲染出裸键）
        aria-label={t(subscribed ? 'assistant.subscribe.subscribed' : 'assistant.subscribe.title')}
        title={t(subscribed ? 'assistant.subscribe.subscribed' : 'assistant.subscribe.title')}
        data-ai-component="ui.subscribe-button"
        data-subscribed={subscribed}
        className={cn(
          'flex size-6 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors [transition-duration:var(--motion-fast)] outline-hidden hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/45',
          className,
        )}
      >
        {subscribers.length > 0 ? (
          <span className="flex items-center">
            {subscribers.slice(0, 3).map((m, i) => (
              <Avatar
                key={m.memberId}
                size={20}
                className={cn(
                  'ring-1 ring-background',
                  i > 0 && '-ml-1.5',
                  subscribed && 'ring-accent-purple/60',
                )}
                name={m.displayName}
                src={m.avatarUrl}
              />
            ))}
            {subscribers.length > 3 ? (
              <span className="-ml-1.5 rounded-full bg-muted px-1 text-3xs leading-relaxed ring-1 ring-background">
                +{subscribers.length - 3}
              </span>
            ) : null}
          </span>
        ) : (
          <UserRoundPlus className="size-3.5" strokeWidth={1.75} />
        )}
      </button>
      <Popover
        open={open}
        onClose={() => {
          setOpen(false);
          setSearch('');
        }}
        align="end"
        offset={6}
        width={240}
      >
        <div className="p-2">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('assistant.subscribe.searchPlaceholder')}
            size="sm"
            prefix={<Search className="size-3.5 text-muted-foreground" />}
          />
        </div>
        <div className="px-2 pb-2">
          {humans.length > 0 ? (
            <div className="mb-1">
              <p className="px-2 py-1 text-3xs font-semibold uppercase tracking-wider text-muted-foreground">
                {t('assistant.subscribe.members')}
              </p>
              {humans.map(renderRow)}
            </div>
          ) : null}
          {agents.length > 0 ? (
            <div>
              <p className="px-2 py-1 text-3xs font-semibold uppercase tracking-wider text-muted-foreground">
                {t('assistant.subscribe.agents')}
              </p>
              {agents.map(renderRow)}
            </div>
          ) : null}
          {humans.length === 0 && agents.length === 0 ? (
            <p className="px-2 py-3 text-center text-xs text-muted-foreground">
              {t('assistant.subscribe.empty')}
            </p>
          ) : null}
        </div>
      </Popover>
    </span>
  );
}
