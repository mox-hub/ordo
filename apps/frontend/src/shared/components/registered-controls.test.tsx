import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { CustomFieldInput } from '@/modules/issue/components/custom-field-input';
import { formatCalendarDay, parseCalendarDay } from './day-field';
import { InlineNameCell } from './inline-name-cell';
import { TagField } from './tag-field';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string, params?: { name?: string }) => params?.name ?? key }),
}));

describe('F102 字段适配', () => {
  it('日历日不随时区偏移，拒绝不存在的日期', () => {
    for (const text of ['2028-02-29', '2026-01-01', '2026-12-31']) {
      const day = parseCalendarDay(text + 'T00:00:00.000Z')!;
      expect(day.getHours()).toBe(0);
      expect(formatCalendarDay(day)).toBe(text);
    }
    expect(parseCalendarDay('2027-02-29')).toBeNull();
    expect(parseCalendarDay('')).toBeNull();
    expect(parseCalendarDay(undefined)).toBeNull();
  });
  it('自定义数字区分零、空和小数', () => {
    const update = vi.fn();
    function Field() {
      const [value, setValue] = useState<unknown>(0);
      return (
        <CustomFieldInput
          field={{ key: 'quantity', label: '数量', type: 'number' }}
          value={value}
          onChange={(next) => {
            setValue(next);
            update(next);
          }}
        />
      );
    }
    render(<Field />);
    const input = screen.getByRole('spinbutton');
    expect(input).toHaveValue('0');
    for (const [text, next] of [
      ['', null],
      ['1.25', 1.25],
      ['0', 0],
    ] as const) {
      fireEvent.change(input, { target: { value: text } });
      fireEvent.blur(input);
      expect(update).toHaveBeenLastCalledWith(next);
    }
  });
  it('编辑期间若原值已变，禁写并允许取消', () => {
    const save = vi.fn();
    const view = (text: string) => (
      <InlineNameCell label="名称" value={text} onSave={save}>
        {text}
      </InlineNameCell>
    );
    const { rerender } = render(view('初始'));
    fireEvent.click(screen.getByRole('button'));
    fireEvent.change(screen.getByRole('textbox'), { target: { value: '我的草稿' } });
    rerender(view('远端改动'));
    expect(screen.getByRole('textbox')).toHaveValue('我的草稿');
    expect(screen.getByRole('button', { name: 'tablePilot.saveName' })).toBeDisabled();
    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Enter' });
    expect(save).not.toHaveBeenCalled();
    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Escape' });
    expect(screen.getByText('远端改动')).toBeVisible();
  });
  it('输入法确认不会写入，保存中不能再次提交', async () => {
    let finish!: () => void;
    const save = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    render(
      <InlineNameCell label="名称" value="旧值" onSave={save}>
        旧值
      </InlineNameCell>,
    );
    fireEvent.click(screen.getByRole('button'));
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: ' 新值 ' } });
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true });
    expect(save).not.toHaveBeenCalled();
    fireEvent.keyDown(input, { key: 'Enter' });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith('新值');
    finish();
    await waitFor(() => expect(screen.queryByRole('textbox')).toBeNull());
  });
  it('输入法中不拆标签，确认后按中文分号去重', () => {
    const change = vi.fn();
    render(<TagField value={[]} onChange={change} />);
    const input = screen.getByRole('textbox');
    fireEvent.input(input, { target: { value: '支付，' }, isComposing: true });
    expect(change).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: '支付；退款，支付，' } });
    expect(change).toHaveBeenCalledWith(['支付', '退款']);
  });
});
