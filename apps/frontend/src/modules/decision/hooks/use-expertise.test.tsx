import { describe, it, expect, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useExpertise } from './use-expertise';
import { api } from '@/infrastructure/api-client';

vi.mock('@/infrastructure/api-client', () => ({
  api: { get: vi.fn(), post: vi.fn() },
}));

const mockApi = vi.mocked(api);

describe('useExpertise（ADR-023 断供适配后的无后端档位）', () => {
  it('任意领域档位恒为 detailed，不请求已退役的 /memory/expertise', () => {
    const { result } = renderHook(() => useExpertise());

    expect(result.current.level('acceptance')).toBe('detailed');
    expect(result.current.level(undefined)).toBe('detailed');
    expect(result.current.domains).toEqual([]);
    expect(result.current.isLoading).toBe(false);
    expect(result.current.learnable).toBe(false);
    expect(mockApi.get).not.toHaveBeenCalled();
  });

  it('feedback 为空操作：不抛错、不发起请求', async () => {
    const { result } = renderHook(() => useExpertise());

    await act(async () => {
      await result.current.feedback('acceptance', 'suppress', 'decision-card:knowledge');
    });

    expect(mockApi.post).not.toHaveBeenCalled();
  });
});
