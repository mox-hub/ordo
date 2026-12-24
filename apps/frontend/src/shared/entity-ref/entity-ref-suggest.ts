'use client';

import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { suggestMentions } from '@/modules/team-member/api/team-member-api';

/**
 * 统一实体引用子系统——候选源（契约与文档知识层 v2 纪要 §13.3）。
 *
 * 同一触发符 `@`、同一候选列表、同一插入语法；
 * 渲染侧与 ordo-ref-chip 共用同一 chip 形态与 preview card。
 * @人 = ordo:// 引用中 kind=member 的语法糖：成员插入 `@handle `
 * （兼容后端提及解析链路）。
 * 历史注：文档候选分支已随文档模块退役移除（2026-12），存量评论中的
 * ordo://doc 引用仍由 ordo-ref-chip 降级渲染。
 */

export interface MemberCandidate {
  kind: 'member';
  id: string;
  handle: string;
  displayName: string;
  avatarUrl: string | null;
  memberType: string;
}

export type EntityRefCandidate = MemberCandidate;

export interface EntityRefSuggestOptions {
  query: string;
  enabled: boolean;
  memberLimit?: number;
}

export function useEntityRefSuggestions(options: EntityRefSuggestOptions) {
  const { query, enabled, memberLimit = 6 } = options;

  const membersQuery = useQuery({
    queryKey: ['entity-ref-members', query],
    queryFn: () => suggestMentions(query, memberLimit),
    enabled,
    staleTime: 30 * 1000,
  });

  const candidates = useMemo<EntityRefCandidate[]>(() => {
    const members: EntityRefCandidate[] = (membersQuery.data ?? [])
      .filter((m) => m.handle)
      .map((m) => ({
        kind: 'member' as const,
        id: m.id,
        handle: m.handle,
        displayName: m.displayName,
        avatarUrl: m.avatarUrl,
        memberType: m.type,
      }));
    return members;
  }, [membersQuery.data]);

  return {
    candidates,
    isLoading: membersQuery.isLoading,
  };
}

/** 插入文本构造：成员 `@handle `。 */
export function buildInsertText(
  candidate: EntityRefCandidate,
  _ctx: { projectCode?: string } = {},
): string {
  return `@${candidate.handle} `;
}
