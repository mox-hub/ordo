import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { CapsuleField, CapsuleSelect } from './capsule-field';
import { SurfaceProvider } from './surface-context';

/**
 * moxhub CapsuleField / CapsuleSelect 契约（Phase 2 ordo-main 对齐）：
 * - 属性栏内嵌（SurfaceProvider variant="inline"）时常态无可见边框，仅 hover/focus 显 1px 边框；
 * - 粗指针 44px 热区由伪元素 class 提供，不撑大 h-6 视觉框；
 * - CapsuleSelect 弹层具备 listbox/option ARIA 语义，支持方向键移动焦点。
 */
describe('moxhub CapsuleField', () => {
  it('inline 表面下常态透明边框 + data-surface=inline + 粗指针热区 class', () => {
    render(
      <SurfaceProvider variant="inline">
        <CapsuleField active>高优先级</CapsuleField>
      </SurfaceProvider>,
    );
    const trigger = screen.getByRole('button', { name: '高优先级' });
    expect(trigger).toHaveAttribute('data-slot', 'capsule-field');
    expect(trigger).toHaveAttribute('data-surface', 'inline');
    expect(trigger.className).toContain('border-transparent');
    expect(trigger.className).toContain('pointer-coarse:after:size-11');
    expect(trigger.className).toContain('focus-visible:border-ring');
  });

  it('点击触发 onClick（受控/非受控由调用方决定）', () => {
    const onClick = vi.fn();
    render(<CapsuleField onClick={onClick}>状态</CapsuleField>);
    fireEvent.click(screen.getByRole('button', { name: '状态' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});

describe('moxhub CapsuleSelect', () => {
  const OPTIONS = [
    { value: 'todo', label: '待处理' },
    { value: 'in_progress', label: '进行中' },
    { value: 'done', label: '已完成' },
  ];

  it('打开后呈 listbox + option 语义并回传选中值', async () => {
    const onChange = vi.fn();
    render(
      <CapsuleSelect
        aria-label="状态"
        value="todo"
        options={OPTIONS}
        clearable={false}
        onChange={onChange}
      />,
    );
    const trigger = screen.getByRole('button', { name: '状态' });
    expect(trigger).toHaveAttribute('aria-haspopup', 'listbox');
    fireEvent.click(trigger);
    const listbox = await screen.findByRole('listbox');
    const options = Array.from(listbox.querySelectorAll('[role="option"]'));
    expect(options).toHaveLength(3);
    expect(options.filter((o) => o.getAttribute('aria-selected') === 'true')).toHaveLength(1);
    fireEvent.click(options[1]);
    expect(onChange).toHaveBeenCalledWith('in_progress');
  });

  it('方向键在当前选项间移动焦点', async () => {
    render(
      <CapsuleSelect
        aria-label="状态"
        defaultValue="todo"
        options={OPTIONS}
        clearable={false}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: '状态' }));
    const listbox = await screen.findByRole('listbox');
    await waitFor(() => {
      expect(document.activeElement?.getAttribute('role')).toBe('option');
    });
    fireEvent.keyDown(listbox, { key: 'ArrowDown' });
    expect((document.activeElement?.textContent ?? '')).toContain('进行中');
  });
});
