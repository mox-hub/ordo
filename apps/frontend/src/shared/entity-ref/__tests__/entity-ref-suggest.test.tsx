import { describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import {
  buildInsertText,
  useEntityRefSuggestions,
  type EntityRefCandidate,
} from '../entity-ref-suggest';

/**
 * 统一实体引用子系统（v2 纪要 §13.3）：成员候选 + 插入语法构造。
 * （文档候选分支已随文档模块退役移除，2026-12。）
 */

vi.mock('@/modules/team-member/api/team-member-api', () => ({
  suggestMentions: vi.fn(async () => [
    {
      id: 'm1',
      type: 'human',
      handle: 'alice',
      displayName: 'Alice',
      avatarUrl: null,
    },
  ]),
}));

function renderSuggestHook(options: Parameters<typeof useEntityRefSuggestions>[0]) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(() => useEntityRefSuggestions(options), { wrapper });
}

describe('useEntityRefSuggestions', () => {
  it('返回成员候选', async () => {
    const { result } = renderSuggestHook({ query: '', enabled: true });
    await vi.waitFor(() => {
      expect(result.current.candidates.length).toBe(1);
    });
    expect(result.current.candidates[0]).toMatchObject({
      kind: 'member',
      handle: 'alice',
    });
  });

  it('enabled=false 时不取数', () => {
    const { result } = renderSuggestHook({ query: '', enabled: false });
    expect(result.current.candidates).toEqual([]);
  });
});

describe('buildInsertText', () => {
  const member: EntityRefCandidate = {
    kind: 'member',
    id: 'm1',
    handle: 'alice',
    displayName: 'Alice',
    avatarUrl: null,
    memberType: 'human',
  };

  it('成员插入 @handle（兼容提及解析链路）', () => {
    expect(buildInsertText(member)).toBe('@alice ');
  });
});
