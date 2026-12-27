/**
 * useDebouncedCallback - 通用防抖 hook
 * 在 delay 毫秒内多次调用只触发最后一次。
 *
 * 默认卸载时取消。已按工单 id 隔离的详情页可选择离开时提交最后一次编辑。
 */
import { useEffect, useMemo, useRef } from 'react';

export function useDebouncedCallback<T extends (...args: never[]) => void>(
  fn: T,
  delay: number,
  { flushOnUnmount = false }: { flushOnUnmount?: boolean } = {},
): (...args: Parameters<T>) => void {
  const fnRef = useRef(fn);
  const pending = useRef<Parameters<T> | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    fnRef.current = fn;
  }, [fn]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      const args = pending.current;
      pending.current = null;
      if (flushOnUnmount && args) fnRef.current(...args);
    };
  }, [flushOnUnmount]);

  return useMemo(
    () =>
      (...args: Parameters<T>) => {
        if (timerRef.current) clearTimeout(timerRef.current);
        pending.current = args;
        timerRef.current = setTimeout(() => {
          pending.current = null;
          fnRef.current(...args);
          timerRef.current = null;
        }, delay);
      },
    [delay],
  );
}