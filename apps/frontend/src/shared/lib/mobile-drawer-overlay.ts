import { useEffect, useSyncExternalStore } from 'react';

/**
 * 移动端抽屉（左侧导航 / 右侧属性栏）打开态共享标记。
 *
 * 作用：
 * 1. 在 <html> 上维护 `data-mobile-drawer-open="true"`，供全局 CSS 在 < md 下
 *    隐藏 BottomDock（z-40 且 DOM 在抽屉之后，否则会叠压抽屉底部导航项/内容）
 *    并锁定背景滚动；
 * 2. 多抽屉用引用集合计数，关闭后自动移除标记，BottomDock 恢复正常显示。
 *
 * jsdom 测试环境无 window.matchMedia 时安全降级为 false（不设置标记、不抛错）。
 */
export const MOBILE_DRAWER_OPEN_ATTR = 'data-mobile-drawer-open';
const MOBILE_QUERY = '(max-width: 767px)';
const openDrawers = new Set<string>();

function syncDrawerAttr(): void {
  if (typeof document === 'undefined') return;
  if (openDrawers.size > 0) {
    document.documentElement.setAttribute(MOBILE_DRAWER_OPEN_ATTR, 'true');
  } else {
    document.documentElement.removeAttribute(MOBILE_DRAWER_OPEN_ATTR);
  }
}

function getMobileMatch(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia(MOBILE_QUERY).matches
  );
}

function subscribeMobile(onChange: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {};
  }
  const mql = window.matchMedia(MOBILE_QUERY);
  mql.addEventListener?.('change', onChange);
  return () => mql.removeEventListener?.('change', onChange);
}

/**
 * @param id 抽屉唯一标识（同页多实例用 useId）
 * @param open 抽屉是否处于打开态
 * @returns 当前是否以移动端模态抽屉形态打开（用于 role=dialog / aria-modal / 焦点管理 / Esc）
 */
export function useMobileDrawerOverlay(id: string, open: boolean): boolean {
  const isMobile = useSyncExternalStore(subscribeMobile, getMobileMatch, () => false);

  useEffect(() => {
    if (!open || !isMobile) return;
    openDrawers.add(id);
    syncDrawerAttr();
    return () => {
      openDrawers.delete(id);
      syncDrawerAttr();
    };
  }, [id, open, isMobile]);

  return open && isMobile;
}
