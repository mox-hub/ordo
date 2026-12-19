import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Button } from './button';

/**
 * Button sizing / loading 契约（Phase 2 ordo-main 对齐）：
 * - loading 时按钮保持原宽度（子节点保留占位），并声明 aria-busy + disabled；
 * - 新增 md / icon-2xs / icon-md 尺寸档，供页面用 size 取代手写高度宽度类覆写；
 * - 粗指针热区由 coarse-hit + pointer-coarse:min-h-11/min-w-11 提供，桌面视觉尺寸不变。
 */
describe('Button', () => {
  it('loading 时禁用、aria-busy，并保留子节点占位防止宽度跳变', () => {
    render(<Button loading>保存任务</Button>);
    const btn = screen.getByRole('button', { name: /保存任务/ });
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute('aria-busy', 'true');
    // 子节点文本仍在 DOM 中，只是 invisible 占位
    const label = screen.getByText('保存任务');
    expect(label).toHaveClass('invisible');
    // Spinner 存在且 aria-hidden
    const spinner = btn.querySelector('[role="status"], [data-slot="spinner"]');
    expect(spinner).not.toBeNull();
  });

  it('size 档位输出对应高度 class，并带粗指针热区 class', () => {
    const { container } = render(
      <>
        <Button size="md">md</Button>
        <Button size="icon-2xs" aria-label="微缩图标" />
        <Button size="icon-md" aria-label="图标按钮" />
      </>,
    );
    const buttons = container.querySelectorAll('button');
    expect(buttons[0].className).toContain('h-7');
    expect(buttons[0].className).toContain('coarse-hit');
    expect(buttons[0].className).toContain('pointer-coarse:min-h-11');
    expect(buttons[1].className).toContain('size-5');
    expect(buttons[2].className).toContain('size-7');
  });

  it('variant=danger 输出危险语义色（取代 destructive + 手写红底覆写）', () => {
    render(<Button variant="danger">删除</Button>);
    const btn = screen.getByRole('button', { name: '删除' });
    expect(btn.className).toContain('bg-destructive');
  });
});
