import { renderHook, act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useDebouncedCallback } from './use-debounced-callback';

describe('详情草稿提交', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());
  it('切换工单时仅提交离开前的最后一次编辑', () => {
    const save = vi.fn();
    const { result, unmount } = renderHook(() =>
      useDebouncedCallback(save, 1500, { flushOnUnmount: true }),
    );
    act(() => {
      result.current('草案');
      result.current('最终标题');
    });
    unmount();
    act(() => vi.runAllTimers());
    expect(save.mock.calls).toEqual([['最终标题']]);
  });
  it('已自动保存的内容不会再提交', () => {
    const save = vi.fn();
    const { result, unmount } = renderHook(() =>
      useDebouncedCallback(save, 1500, { flushOnUnmount: true }),
    );
    act(() => {
      result.current('保存');
      vi.advanceTimersByTime(1600);
    });
    unmount();
    expect(save).toHaveBeenCalledTimes(1);
  });
  it('默认不提交尚未触发的回调', () => {
    const save = vi.fn();
    const { result, unmount } = renderHook(() => useDebouncedCallback(save, 1500));
    act(() => result.current('输入'));
    unmount();
    act(() => vi.runAllTimers());
    expect(save).not.toHaveBeenCalled();
  });
});
