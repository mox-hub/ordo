import { useMemo } from 'react';
import { EmptyState } from '@/shared/components/empty-state';
import { useQuery } from '@tanstack/react-query';

import { cn } from '@/lib/utils';
import { Badge } from '@/components/aui/badge';
import { Bot, User } from 'lucide-react';
import { listTeamMembers } from '../api/team-member-api';
import { MemberAvatar } from './member-avatar';
import { MemberCardPopover } from './member-card-popover';
import { TrustLevelBadge } from './trust-level-badge';

/** clean 卡壳（批 8 口径：0.5px 发丝描边由 border 承载 + 柔和抬升 shadow-xs） */
const QUIET_CARD = 'rounded-xl border border-border bg-card shadow-xs';

const ROLE_ORDER = ['owner', 'maintainer', 'member', 'guest'] as const;
const ROLE_LABEL: Record<string, string> = {
  owner: '负责人',
  maintainer: '管理员',
  member: '成员',
  guest: '访客',
};

interface TeamMemberRow {
  id: string;
  teamId: string;
  memberId: string;
  role: string;
  joinedAt: string;
  member?: {
    id: string;
    shortId: string;
    type: string;
    displayName: string;
    handle: string;
    avatarUrl: string | null;
    title: string | null;
    description: string | null;
    trustLevel: number | null;
  };
}

/** 从工作流 definition Json 中尽力提取步骤名 */
/**
 * 团队层级视图：按团队角色分组的成员卡层级。
 * （平台工作流只读展示已随工作流入口隐藏摘除，2026-12）
 */
export function TeamHierarchySection({ teamId }: { teamId: string }) {
  const { data: members } = useQuery({
    queryKey: ['team-members', teamId],
    queryFn: () => listTeamMembers(teamId),
  });

  const groups = useMemo(() => {
    const rows = (members ?? []) as unknown as TeamMemberRow[];
    const map = new Map<string, TeamMemberRow[]>();
    for (const row of rows) {
      const role = ROLE_ORDER.includes(row.role as (typeof ROLE_ORDER)[number])
        ? row.role
        : 'member';
      if (!map.has(role)) map.set(role, []);
      map.get(role)!.push(row);
    }
    return [...map.entries()].sort(
      ([a], [b]) => ROLE_ORDER.indexOf(a as never) - ROLE_ORDER.indexOf(b as never),
    );
  }, [members]);

  return (
    <div className="space-y-3">
      {groups.map(([role, rows]) => (
        <section key={role} className={cn(QUIET_CARD, 'p-4')}>
          <div className="mb-3 flex items-center gap-2 border-b border-border/60 pb-2">
            <h3 className="flex items-center gap-2 text-sm font-medium text-foreground">
              {ROLE_LABEL[role] ?? role}
              <Badge tone="neutral" className="text-3xs">{rows.length}</Badge>
            </h3>
          </div>
          <div>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2">
              {rows.map((row) => (
                <div
                  key={row.id}
                  className="flex items-start gap-2.5 rounded-md border border-border p-2.5 transition-colors hover:border-accent-blue/50"
                >
                  <MemberCardPopover
                    memberId={row.memberId}
                    side="right"
                    trigger={
                      <MemberAvatar
                        member={{
                          type: row.member?.type === 'ai_agent' ? 'ai_agent' : 'human',
                          displayName: row.member?.displayName ?? row.memberId,
                          handle: row.member?.handle ?? '',
                          avatarUrl: row.member?.avatarUrl ?? null,
                          isOnline: false,
                        }}
                        size="md"
                      />
                    }
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-medium">
                        {row.member?.displayName ?? '未知成员'}
                      </span>
                      {row.member?.type === 'ai_agent' ? (
                        <Bot className="h-3.5 w-3.5 shrink-0 text-accent-purple" />
                      ) : (
                        <User className="h-3.5 w-3.5 shrink-0 text-accent-blue" />
                      )}
                    </div>
                    <p className="truncate text-2xs text-muted-foreground">
                      @{row.member?.handle || '—'}
                      {row.member?.title ? ` · ${row.member.title}` : ''}
                    </p>
                    <div className="mt-1 flex items-center gap-1.5">
                      <TrustLevelBadge level={row.member?.trustLevel ?? null} />
                      <span className="font-mono text-3xs text-muted-foreground/70">
                        {row.member?.shortId}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      ))}
      {groups.length === 0 && (
        <EmptyState title="暂无成员" description="先在「成员」页签添加" />
      )}
    </div>
  );
}
