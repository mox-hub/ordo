import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, describe, expect, it } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { OrdoRefLink } from '../ordo-ref-chip';

// jsdom 无 ResizeObserver，floating-ui 定位依赖它
beforeAll(() => {
  class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;
});

// 历史注：文档退役（2026-12）前本文件 mock useDocumentDetail 断言 doc 引用的富预览卡；
// doc 引用不再有专属预览 body，resolveOrdoRefMatch 返回 null 后降级 generic 卡（含路径兜底）。
describe('OrdoRefLink hover 预览卡（v2 纪要 §13：同一 preview card）', () => {
  it('hover chip 后挂载预览卡；doc 引用降级 generic 卡并回显引用路径', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <OrdoRefLink href="ordo://ordo/doc/D17">验收门禁设计</OrdoRefLink>
      </MemoryRouter>,
    );

    await act(async () => {
      await user.hover(screen.getByText('验收门禁设计'));
      await new Promise((resolve) => setTimeout(resolve, 450));
    });

    await waitFor(() => {
      // generic 兜底卡在页脚回显 ordo:// 引用本体
      expect(screen.getAllByText('ordo://ordo/doc/D17').length).toBeGreaterThanOrEqual(1);
    });
  });
});
