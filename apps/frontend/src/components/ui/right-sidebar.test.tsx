import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RightSidebar } from './right-sidebar';
import { MOBILE_DRAWER_OPEN_ATTR } from '@/shared/lib/mobile-drawer-overlay';

/**
 * 复审 B1/O3 回归：
 * - 移动端抽屉打开时声明 role=dialog / aria-modal、写入共享标记（隐藏 BottomDock + 锁滚动），
 *   关闭按钮与 Esc 都能触发 onRequestClose，关闭/卸载后清理标记；
 * - 桌面（matchMedia 不匹配）不写标记、不声明模态语义，Esc 不拦截。
 */
function stubMatchMedia(matches: boolean) {
  const original = window.matchMedia;
  const mql = {
    matches,
    media: '(max-width: 767px)',
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  };
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: vi.fn(() => mql),
  });
  return () => {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: original,
    });
  };
}

afterEach(() => {
  document.documentElement.removeAttribute(MOBILE_DRAWER_OPEN_ATTR);
});

describe('RightSidebar 移动抽屉（B1/O3）', () => {
  it('移动打开态：role=dialog/aria-modal、共享标记生效，Esc 与关闭按钮均可关闭', () => {
    const restore = stubMatchMedia(true);
    try {
      const onRequestClose = vi.fn();
      const { rerender, unmount } = render(
        <RightSidebar hidden={false} onRequestClose={onRequestClose}>
          <div>属性内容</div>
        </RightSidebar>,
      );
      const aside = screen.getByRole('dialog');
      expect(aside).toHaveAttribute('aria-modal', 'true');
      expect(document.documentElement).toHaveAttribute(MOBILE_DRAWER_OPEN_ATTR, 'true');

      fireEvent.keyDown(window, { key: 'Escape' });
      expect(onRequestClose).toHaveBeenCalledTimes(1);

      const closeButtons = screen.getAllByRole('button', { name: '关闭侧栏' });
      fireEvent.click(closeButtons[closeButtons.length - 1]);
      expect(onRequestClose).toHaveBeenCalledTimes(2);

      rerender(
        <RightSidebar hidden onRequestClose={onRequestClose}>
          <div>属性内容</div>
        </RightSidebar>,
      );
      expect(document.documentElement).not.toHaveAttribute(MOBILE_DRAWER_OPEN_ATTR);
      unmount();
    } finally {
      restore();
    }
  });

  it('桌面态（matchMedia 不匹配）：不写共享标记、不声明 dialog、Esc 不触发关闭', () => {
    const restore = stubMatchMedia(false);
    try {
      const onRequestClose = vi.fn();
      render(
        <RightSidebar hidden={false} onRequestClose={onRequestClose}>
          <div>属性内容</div>
        </RightSidebar>,
      );
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(document.documentElement).not.toHaveAttribute(MOBILE_DRAWER_OPEN_ATTR);
      fireEvent.keyDown(window, { key: 'Escape' });
      expect(onRequestClose).not.toHaveBeenCalled();
    } finally {
      restore();
    }
  });
});
