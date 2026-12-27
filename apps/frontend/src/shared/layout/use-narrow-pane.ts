import { useLayoutEffect, useRef, useState } from 'react';

/** 按可用工作区切换列表与阅读区，侧栏收放也会改变容器宽度。 */
export function useNarrowPane(breakpoint: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [narrow, setNarrow] = useState(() => window.innerWidth < breakpoint);
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => setNarrow(entry.contentRect.width < breakpoint));
    observer.observe(node);
    return () => observer.disconnect();
  }, [breakpoint]);
  return { ref, narrow };
}
