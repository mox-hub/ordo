import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { DataTable, type ColumnDef } from '@/components/aui/o-data-table';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (k: string, o?: { count?: number; name?: string }) =>
      [k, o?.name ?? o?.count].filter((v) => v != null).join(' '),
  }),
}));

const records = Array.from({ length: 62 }, (_, i) => ({ id: 'id' + i, title: 'Issue ' + (i + 1) }));
type Item = (typeof records)[number];
const columns: ColumnDef<Item>[] = [
  { accessorKey: 'title', header: 'Title' },
  { id: 'menu', cell: () => <button type="button">Edit</button> },
];
function Sample({
  data = records,
  open = vi.fn(),
  action = vi.fn(),
  scope = 'A',
}: {
  data?: Item[];
  open?: (row: Item) => void;
  action?: (rows: Item[]) => void;
  scope?: string;
}) {
  const [ids, setIds] = useState<string[]>([]);
  return (
    <DataTable
      data={data}
      columns={columns}
      getRowId={(r) => r.id}
      onRowClick={open}
      enableSelection
      selectedIds={ids}
      onSelectedIdsChange={setIds}
      pageSize={50}
      selectionScope={scope}
      selectionActions={(items) => (
        <button type="button" onClick={() => action(items)}>
          Apply
        </button>
      )}
    />
  );
}
const check = (n: number) => screen.getByLabelText('tablePilot.row Issue ' + n);
const next = () => fireEvent.click(screen.getByLabelText('tablePilot.next'));
const all = () => screen.getByLabelText('tablePilot.allPage') as HTMLInputElement;
const apply = () => fireEvent.click(screen.getByText('Apply'));

describe('表格试点', () => {
  it('跨页 2 + 1，表头半选与仅本页全选，动作以所有明确选中的 ID 为准', () => {
    const action = vi.fn();
    render(<Sample action={action} />);
    fireEvent.click(check(1));
    fireEvent.click(check(2));
    expect(all().indeterminate).toBe(true);
    next();
    expect(all().indeterminate).toBe(false);
    fireEvent.click(check(51));
    expect(screen.getByText('tablePilot.selected 3')).toBeVisible();
    expect(screen.getByText('tablePilot.here 1')).toBeVisible();
    apply();
    expect(action.mock.calls[0][0].map((item: Item) => item.id)).toEqual(['id0', 'id1', 'id50']);
    fireEvent.click(all());
    expect(all().checked).toBe(true);
    apply();
    expect(action.mock.calls[1][0]).toHaveLength(14);
    fireEvent.click(all());
    expect(all().checked).toBe(false);
    apply();
    expect(action.mock.calls[2][0]).toEqual(records.slice(0, 2));
    fireEvent.click(screen.getByRole('button', { name: 'tablePilot.clear' }));
    expect(screen.queryByText('Apply')).toBeNull();
  });

  it('编号失效不能静默少提交，切换筛选后清空', () => {
    const { rerender } = render(<Sample />);
    fireEvent.click(check(1));
    fireEvent.click(check(2));
    rerender(<Sample data={records.slice(1)} />);
    expect(screen.getByRole('alert')).toHaveTextContent('tablePilot.missing');
    expect(screen.queryByText('Apply')).toBeNull();
    rerender(<Sample scope="B" />);
    expect(check(2)).not.toBeChecked();
    expect(screen.queryByText('Apply')).toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent('tablePilot.reset');
  });

  it('行焦点移动、空格选择、Enter 打开，内层操作和复选框不冒泡', () => {
    const open = vi.fn();
    render(<Sample data={records.slice(0, 3)} open={open} />);
    const rows = screen.getAllByRole('row').slice(1);
    expect(rows[0]).toHaveAttribute('tabindex', '0');
    fireEvent.keyDown(rows[0], { key: 'End' });
    expect(rows[2]).toHaveFocus();
    fireEvent.keyDown(rows[2], { key: 'ArrowUp' });
    expect(rows[1]).toHaveFocus();
    fireEvent.keyDown(rows[1], { key: ' ' });
    expect(check(2)).toBeChecked();
    const inner = within(rows[1]).getByText('Edit');
    fireEvent.keyDown(inner, { key: 'Enter' });
    fireEvent.click(inner);
    fireEvent.click(check(1));
    expect(open).not.toHaveBeenCalled();
    fireEvent.keyDown(rows[1], { key: 'Enter' });
    expect(open).toHaveBeenCalledWith(records[1]);
    fireEvent.keyDown(rows[1], { key: 'Home' });
    expect(rows[0]).toHaveFocus();
    fireEvent.click(screen.getByRole('button', { name: 'Title' }));
    expect(screen.getByRole('columnheader', { name: 'Title' })).toHaveAttribute('aria-sort', 'ascending');
  });

  it('服务端分页优先使用当前记录并保留上页快照，页号从 1 开始', () => {
    const onPageChange = vi.fn(),
      action = vi.fn();
    const newer = { ...records[1], title: 'Fresh' };
    render(
      <DataTable
        columns={columns}
        data={[newer]}
        getRowId={(row) => row.id}
        enableSelection
        manualPagination={{ page: 2, total: 3, pageSize: 1, onPageChange }}
        selectedIds={['id0', 'id1', 'id1']}
        selectionSource={records.slice(0, 2)}
        selectionActions={(items) => (
          <button type="button" onClick={() => action(items)}>
            Apply
          </button>
        )}
        onSelectedIdsChange={vi.fn()}
      />,
    );
    apply();
    expect(action).toHaveBeenCalledWith([records[0], newer]);
    next();
    expect(onPageChange).toHaveBeenCalledWith(3);
  });
});
