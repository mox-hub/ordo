// ordo-native 自建件（o- 前缀，D3/D6 登记制）——affectui data-table 是可编辑电子表格语义，
// 与 Ordo 只读列表 + 行操作场景不符（批 1 裁决 D6）：保留 TanStack Table 内核，视觉走 affectui
// clean 语言（--aui- token、发丝行分隔、hover 洗色、吸顶表头）。
// v2 API = 原 ui/data-table 全消费面实测（批 4 收口穷举）：columns/data/getRowId/onRowClick/
// onRowContextMenu/enableSelection/selectedIds/onSelectedIdsChange/selectionActions/sorting/
// onSortingChange/manualPagination/pageSize/emptyContent/stickyHeader/maxHeight/className。
// 未实现（全仓零消费）：labels 覆写、initialSorting。需要时在此扩展，勿引 aui 电子表格版。
import { useMemo, useState, type ReactNode } from 'react';
import {
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type OnChangeFn,
  type Row,
  type RowSelectionState,
  type SortingState,
} from '@tanstack/react-table';
import { Checkbox } from '@/components/aui/checkbox';
import { ContextMenu, type ContextMenuItem } from '@/components/aui/context-menu';

export type { ColumnDef } from '@tanstack/react-table';
export type { ContextMenuItem };

/** 受控（服务端）分页：page 为 1-based，total 为服务端总数 */
export type DataTableManualPagination = {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
};

export type DataTableLabels = {
  empty: string;
  range: (from: number, to: number, total: number) => string;
  prevPage: string;
  nextPage: string;
  selected: (count: number) => string;
  clearSelection: string;
  selectAll: string;
};

const ZH: DataTableLabels = {
  empty: '暂无数据',
  range: (from, to, total) => `${from}–${to} / 共 ${total} 条`,
  prevPage: '上一页',
  nextPage: '下一页',
  selected: (count) => `已选 ${count} 项`,
  clearSelection: '清除选择',
  selectAll: '全选',
};

export type DataTableProps<T> = {
  columns: ColumnDef<T, unknown>[];
  data: T[];
  getRowId?: (row: T, index: number) => string;
  /** 行点击（整行可点自动 cursor-pointer） */
  onRowClick?: (row: T) => void;
  /** 行右键菜单（aui ContextMenuItem 形状；返回 undefined 显示浏览器原生菜单） */
  onRowContextMenu?: (row: T) => ContextMenuItem[] | undefined;
  /** 行选择列（checkbox），受控：选中 id 列表 + 回调 */
  enableSelection?: boolean;
  selectedIds?: string[];
  onSelectedIdsChange?: (ids: string[]) => void;
  /** 选中悬浮胶囊内的批量操作（返回任意节点；配合清除按钮） */
  selectionActions?: (selectedRows: T[], clear: () => void) => ReactNode;
  /** 受控排序；不传则组件内部自管（列有 accessor 才可排） */
  sorting?: SortingState;
  onSortingChange?: OnChangeFn<SortingState>;
  /** 受控（服务端）分页；不传则客户端分页（默认 pageSize 20；0 = 不分页） */
  manualPagination?: DataTableManualPagination;
  /** 客户端分页页大小（默认 20） */
  pageSize?: number;
  /** 空态内容；缺省内置安静空文案 */
  emptyContent?: ReactNode;
  /** 吸顶表头（默认 true） */
  stickyHeader?: boolean;
  /** 滚动容器最大高度 */
  maxHeight?: number | string;
  /** 文案覆写（缺省内置中文） */
  labels?: Partial<DataTableLabels>;
  className?: string;
};

export function DataTable<T>({
  columns,
  data,
  getRowId,
  onRowClick,
  onRowContextMenu,
  enableSelection = false,
  selectedIds,
  onSelectedIdsChange,
  selectionActions,
  sorting: sortingProp,
  onSortingChange,
  manualPagination,
  pageSize = 20,
  emptyContent,
  stickyHeader = true,
  maxHeight,
  labels: labelsProp,
  className,
}: DataTableProps<T>) {
  const labels = { ...ZH, ...labelsProp };
  const [internalSorting, setInternalSorting] = useState<SortingState>([]);
  const [internalPage, setInternalPage] = useState({ pageIndex: 0, pageSize: pageSize || 20 });

  const table = useReactTable({
    columns,
    data,
    getRowId: getRowId ? (row, i) => getRowId(row, i) : undefined,
    state: {
      pagination: manualPagination ? { pageIndex: manualPagination.page - 1, pageSize: manualPagination.pageSize } : internalPage,
      sorting: sortingProp ?? internalSorting,
    },
    onSortingChange: onSortingChange ?? setInternalSorting,
    onPaginationChange: manualPagination ? undefined : setInternalPage,
    manualPagination: Boolean(manualPagination),
    pageCount: manualPagination ? Math.ceil(manualPagination.total / manualPagination.pageSize) : undefined,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: manualPagination || !pageSize ? undefined : getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    autoResetPageIndex: true,
  });

  const rows = table.getRowModel().rows;
  const rowsById = new Map(rows.map((r) => [r.id, r.original as T]));
  const total = manualPagination ? manualPagination.total : data.length;
  const { pageIndex, pageSize: currentPageSize } = table.getState().pagination;
  const from = manualPagination
    ? manualPagination.total === 0
      ? 0
      : (manualPagination.page - 1) * manualPagination.pageSize + 1
    : total === 0
      ? 0
      : pageIndex * currentPageSize + 1;
  const to = Math.min(total, manualPagination ? manualPagination.page * manualPagination.pageSize : (pageIndex + 1) * currentPageSize);
  const canPrev = manualPagination ? manualPagination.page > 1 : table.getCanPreviousPage();
  const canNext = manualPagination
    ? manualPagination.page < Math.ceil(manualPagination.total / manualPagination.pageSize)
    : table.getCanNextPage();
  const goPrev = () => (manualPagination ? manualPagination.onPageChange(manualPagination.page - 1) : table.previousPage());
  const goNext = () => (manualPagination ? manualPagination.onPageChange(manualPagination.page + 1) : table.nextPage());

  // ---- 选择（受控：selectedIds 真相源在消费方）----
  const idOf = (row: Row<T>, i: number) => getRowId?.(row.original, i) ?? String(i);
  const selectedSet = useMemo(() => new Set(selectedIds ?? []), [selectedIds]);
  const selectedRows = useMemo(
    () => rows.filter((r) => selectedSet.has(idOf(r, r.index))).map((r) => r.original as T),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- rows/selectedSet 变化即重算；idOf 为纯函数
    [rows, selectedSet],
  );
  const toggleRow = (row: Row<T>) => {
    if (!onSelectedIdsChange) return;
    const id = idOf(row, row.index);
    const next = selectedSet.has(id) ? (selectedIds ?? []).filter((x) => x !== id) : [...(selectedIds ?? []), id];
    onSelectedIdsChange(next);
  };
  const pageIds = rows.map((r) => idOf(r, r.index));
  const allOnPageSelected = pageIds.length > 0 && pageIds.every((id) => selectedSet.has(id));
  const someOnPageSelected = pageIds.some((id) => selectedSet.has(id));
  const toggleAllOnPage = () => {
    if (!onSelectedIdsChange) return;
    if (allOnPageSelected) {
      onSelectedIdsChange((selectedIds ?? []).filter((id) => !pageIds.includes(id)));
    } else {
      onSelectedIdsChange([...new Set([...(selectedIds ?? []), ...pageIds])]);
    }
  };
  const clearSelection = () => onSelectedIdsChange?.([]);
  const showCapsule = enableSelection && selectionActions && (selectedIds?.length ?? 0) > 0;

  const scrollArea = (
    <div className="o-dtc__scroll" style={maxHeight != null ? { maxHeight } : undefined}>
      <table role="table">
        <thead>
          {table.getHeaderGroups().map((hg) => (
            <tr key={hg.id}>
              {enableSelection && (
                <th className="o-dtc__check">
                  <Checkbox
                    aria-label={labels.selectAll}
                    checked={allOnPageSelected ? true : someOnPageSelected ? false : undefined}
                    onChange={toggleAllOnPage}
                  />
                </th>
              )}
              {hg.headers.map((h) => {
                const canSort = h.column.getCanSort();
                const dir = h.column.getIsSorted();
                return (
                  <th key={h.id} colSpan={h.colSpan}>
                    {canSort ? (
                      <button
                        type="button"
                        className="o-dtc__sortbtn"
                        onClick={h.column.getToggleSortingHandler()}
                        aria-label={`${String(h.column.columnDef.header ?? h.id)}${dir === 'asc' ? '，升序' : dir === 'desc' ? '，降序' : '，未排序'}`}
                      >
                        {flexRender(h.column.columnDef.header, h.getContext())}
                        <span className="o-dtc__sortmark" data-dir={dir || undefined}>
                          {dir === 'desc' ? '▼' : '▲'}
                        </span>
                      </button>
                    ) : (
                      flexRender(h.column.columnDef.header, h.getContext())
                    )}
                  </th>
                );
              })}
            </tr>
          ))}
        </thead>
        <tbody>
          {rows.map((row: Row<T>) => {
            const rid = idOf(row, row.index);
            return (
              <tr
                key={row.id}
                data-o-dtc-row={row.id}
                data-clickable={onRowClick ? '' : undefined}
                data-selected={selectedSet.has(rid) || undefined}
                onClick={onRowClick ? () => onRowClick(row.original) : undefined}
              >
                {enableSelection && (
                  <td className="o-dtc__check" onClick={(e) => e.stopPropagation()}>
                    <Checkbox
                      aria-label={labels.selectAll}
                      checked={selectedSet.has(rid)}
                      onChange={() => toggleRow(row)}
                    />
                  </td>
                )}
                {row.getVisibleCells().map((cell) => (
                  <td key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
      {total === 0 && <div className="o-dtc__empty">{emptyContent ?? labels.empty}</div>}
    </div>
  );

  return (
    <>
      <style href="o-data-table" precedence="default">
        {css}
      </style>
      <div className={`o-dtc ${className ?? ''}`} data-sticky={stickyHeader || undefined}>
        {onRowContextMenu ? (
          <ContextMenu
            items={(target) => {
              const tr = target.closest('[data-o-dtc-row]');
              if (!tr) return undefined;
              const row = rowsById.get((tr as HTMLElement).dataset.oDtcRow ?? '');
              return row ? onRowContextMenu(row) : undefined;
            }}
            aria-label="行操作菜单"
          >
            {scrollArea}
          </ContextMenu>
        ) : (
          scrollArea
        )}
        {pageSize || manualPagination ? (
          <div className="o-dtc__pager">
            <span className="o-dtc__range">{labels.range(from, to, total)}</span>
            <div className="o-dtc__pagerbtns">
              <button
                type="button"
                className="o-dtc__pagebtn"
                aria-label={labels.prevPage}
                disabled={!canPrev}
                onClick={goPrev}
              >
                {labels.prevPage}
              </button>
              <button
                type="button"
                className="o-dtc__pagebtn"
                aria-label={labels.nextPage}
                disabled={!canNext}
                onClick={goNext}
              >
                {labels.nextPage}
              </button>
            </div>
          </div>
        ) : null}
        {showCapsule && (
          <div className="o-dtc__capsule" role="status" aria-live="polite">
            <span className="o-dtc__capsulecount">{labels.selected(selectedIds?.length ?? 0)}</span>
            <div className="o-dtc__capsuleactions">
              {selectionActions?.(selectedRows, clearSelection)}
            </div>
            <button type="button" className="o-dtc__capsuleclear" aria-label={labels.clearSelection} onClick={clearSelection}>
              ✕
            </button>
          </div>
        )}
      </div>
    </>
  );
}

// 行右键查表（ContextMenu items 闭包用 rowsById，组件内构建）

const css = /* css */ `
.o-dtc {
  position: relative;
  border-radius: var(--aui-radius-lg, 8px);
  background: var(--aui-surface, #fff);
  box-shadow:
    0 0 0 0.5px var(--aui-border, rgba(0, 0, 0, 0.12)),
    0 1px 2px rgba(0, 0, 0, 0.04);
  overflow: hidden;
}
.o-dtc__scroll { overflow: auto; max-height: 100%; }
.o-dtc table { width: 100%; border-collapse: collapse; font-size: 13px; color: var(--aui-ink, #17171c); }
.o-dtc thead th {
  position: sticky; top: 0; z-index: 1;
  text-align: left;
  padding: 8px 12px;
  font-size: 12px; font-weight: 600;
  color: var(--aui-muted, #6c6c75);
  background: var(--aui-surface, #fff);
  box-shadow: 0 0.5px 0 var(--aui-border, rgba(0, 0, 0, 0.12));
  white-space: nowrap;
}
.o-dtc:not([data-sticky]) thead th { position: static; }
.o-dtc__check { width: 36px; padding-right: 0 !important; text-align: center; }
.o-dtc__sortbtn {
  display: inline-flex; align-items: center; gap: 4px;
  border: 0; background: transparent; padding: 0;
  font: inherit; color: inherit; cursor: pointer;
}
.o-dtc__sortbtn:hover { color: var(--aui-ink, #17171c); }
.o-dtc__sortmark { font-size: 9px; opacity: 0.5; }
.o-dtc__sortmark[data-dir] { opacity: 1; color: var(--aui-primary, #17171c); }
.o-dtc tbody td {
  padding: 9px 12px;
  vertical-align: middle;
  box-shadow: inset 0 -0.5px 0 var(--aui-border, rgba(0, 0, 0, 0.08));
}
.o-dtc tbody tr { transition: background 120ms var(--aui-ease, cubic-bezier(0.2, 0, 0, 1)); }
.o-dtc tbody tr[data-clickable] { cursor: pointer; }
.o-dtc tbody tr:hover { background: color-mix(in srgb, var(--aui-ink, #000) 4%, transparent); }
.o-dtc tbody tr[data-selected] { background: color-mix(in srgb, var(--aui-primary, #17171c) 6%, transparent); }
@supports not (color-mix(in srgb, red 10%, transparent)) {
  .o-dtc tbody tr:hover { background: var(--aui-subtle, rgba(0, 0, 0, 0.04)); }
  .o-dtc tbody tr[data-selected] { background: var(--aui-subtle, rgba(0, 0, 0, 0.06)); }
}
.o-dtc__empty {
  padding: 28px 16px;
  text-align: center;
  font-size: 12.5px;
  color: var(--aui-muted, #6c6c75);
}
.o-dtc__pager {
  display: flex; align-items: center; justify-content: space-between;
  padding: 8px 12px;
  font-size: 12px;
  color: var(--aui-muted, #6c6c75);
  box-shadow: 0 -0.5px 0 var(--aui-border, rgba(0, 0, 0, 0.1));
}
.o-dtc__pagerbtns { display: flex; gap: 8px; }
.o-dtc__pagebtn {
  padding: 4px 10px;
  border: 0; border-radius: var(--aui-radius-sm, 6px);
  background: transparent;
  color: var(--aui-ink, #17171c);
  font-size: 12px; font-family: inherit;
  cursor: pointer;
  transition: background 120ms var(--aui-ease, cubic-bezier(0.2, 0, 0, 1));
}
.o-dtc__pagebtn:hover:not(:disabled) { background: var(--aui-subtle, rgba(0, 0, 0, 0.06)); }
.o-dtc__pagebtn:disabled { opacity: 0.4; cursor: default; }
.o-dtc__capsule {
  position: absolute; left: 50%; bottom: 12px; transform: translateX(-50%);
  display: flex; align-items: center; gap: 12px;
  padding: 8px 12px;
  border-radius: var(--aui-radius-lg, 8px);
  background: var(--aui-overlay, #fff);
  box-shadow:
    0 0 0 0.5px var(--aui-border-strong, rgba(0, 0, 0, 0.2)),
    0 8px 24px rgba(0, 0, 0, 0.18);
  font-size: 12.5px; color: var(--aui-ink, #17171c);
}
.o-dtc__capsulecount { font-weight: 600; white-space: nowrap; }
.o-dtc__capsuleactions { display: flex; align-items: center; gap: 8px; }
.o-dtc__capsuleclear {
  border: 0; background: transparent; cursor: pointer;
  color: var(--aui-muted, #6c6c75);
  font-size: 12px; padding: 2px 4px; border-radius: var(--aui-radius-sm, 6px);
}
.o-dtc__capsuleclear:hover { color: var(--aui-danger, #d5455c); }

:where(.dark, [data-theme='dark']) .o-dtc { background: var(--aui-surface, #1c1c22); color: var(--aui-ink, #f0f0f2); }
:where(.dark, [data-theme='dark']) .o-dtc thead th { background: var(--aui-surface, #1c1c22); }
:where(.dark, [data-theme='dark']) .o-dtc tbody td { box-shadow: inset 0 -0.5px 0 var(--aui-border, rgba(255, 255, 255, 0.1)); }
:where(.dark, [data-theme='dark']) .o-dtc__capsule { background: var(--aui-overlay, #26262e); }

@media (prefers-reduced-motion: reduce) {
  .o-dtc tbody tr, .o-dtc__pagebtn { transition-duration: 1ms; }
}
`;
