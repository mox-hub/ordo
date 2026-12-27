// ordo-native 自建件（o- 前缀，D3/D6 登记制）——affectui data-table 是可编辑电子表格语义，
// 与 Ordo 只读列表 + 行操作场景不符（批 1 裁决 D6）：保留 TanStack Table 内核，视觉走 affectui
// clean 语言（--aui- token、发丝行分隔、hover 洗色、吸顶表头）。
// v2 API = 原 ui/data-table 全消费面实测（批 4 收口穷举）：columns/data/getRowId/onRowClick/
// onRowContextMenu/enableSelection/selectedIds/onSelectedIdsChange/selectionActions/sorting/
// onSortingChange/manualPagination/pageSize/emptyContent/stickyHeader/maxHeight/className。
import {
  useMemo,
  useRef,
  useState,
  useEffect,
  useLayoutEffect,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { useTranslation } from 'react-i18next';
import { Columns3, X } from 'lucide-react';
import { DatabaseSort, moveDatabaseRow } from '@/shared/layout/affectui/database';
import { IconButton } from './icon-button';
import { Button } from './button';
import { Pagination } from './pagination';
import './o-data-table.css';
import {
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type OnChangeFn,
  type Row,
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

export type DataTableProps<T> = {
  columns: ColumnDef<T, unknown>[];
  data: T[];
  /** 同一筛选范围内未分页的行，或服务端跨页显式选择的快照。 */
  selectionSource?: T[];
  selectionScope?: string;
  getRowLabel?: (row: T) => string;
  caption?: string;
  /** 在窄容器默认显示的列。用户可随时恢复全部可见列。 */
  compactColumns?: string[];
  /** 数据集受后端条数上限约束时提示实际排序范围。 */
  limitedSort?: boolean;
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

/** 整行导航参考本地 affectUI accounts-database @32459ff。渲染和选择都以业务行 ID 为准。 */
export function DataTable<T>({
  columns,
  data,
  getRowId,
  onRowClick,
  onRowContextMenu,
  getRowLabel,
  enableSelection = false,
  selectedIds,
  onSelectedIdsChange,
  selectionActions,
  selectionScope,
  selectionSource,
  sorting: sortingProp,
  onSortingChange,
  manualPagination,
  pageSize = 20,
  emptyContent,
  stickyHeader = true,
  maxHeight,
  labels: labelsProp,
  className,
  compactColumns,
  limitedSort,
  caption,
}: DataTableProps<T>) {
  const { t } = useTranslation();
  const labels = {
    empty: t('tablePilot.empty'),
    range: (from: number, to: number, total: number) => t('tablePilot.range', { from, to, total }),
    prevPage: t('tablePilot.prev'),
    nextPage: t('tablePilot.next'),
    selected: (count: number) => t('tablePilot.selected', { count }),
    clearSelection: t('tablePilot.clear'),
    selectAll: t('tablePilot.allPage'),
    ...labelsProp,
  };
  const [internalSorting, setInternalSorting] = useState<SortingState>([]);
  const [internalPage, setInternalPage] = useState({ pageIndex: 0, pageSize: pageSize || 20 });
  const [cursor, setCursor] = useState<string>();
  const [expanded, setExpanded] = useState(false);
  const [notice, setNotice] = useState(false);
  const scope = useRef(selectionScope);
  const scroll = useRef<HTMLDivElement>(null);
  const table = useReactTable({
    columns,
    data,
    getRowId,
    state: {
      pagination: manualPagination
        ? { pageIndex: manualPagination.page - 1, pageSize: manualPagination.pageSize }
        : internalPage,
      sorting: sortingProp ?? internalSorting,
    },
    onSortingChange: onSortingChange ?? setInternalSorting,
    onPaginationChange: manualPagination ? undefined : setInternalPage,
    manualPagination: Boolean(manualPagination),
    pageCount: manualPagination ? Math.ceil(manualPagination.total / manualPagination.pageSize) : undefined,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: manualPagination || !pageSize ? undefined : getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    autoResetPageIndex: false,
  });
  const rows = table.getRowModel().rows;
  const rowsById = table.getCoreRowModel().rowsById;
  const total = manualPagination?.total ?? data.length;
  const { pageIndex, pageSize: currentPageSize } = table.getState().pagination;
  const pageCount = Math.max(1, Math.ceil(total / currentPageSize));
  useEffect(() => {
    if (!manualPagination && pageSize && pageIndex >= pageCount) table.setPageIndex(pageCount - 1);
  }, [pageIndex, pageCount, manualPagination, pageSize, table]);
  // 只记在当前浏览历史条目里。返回时按稳定 ID 重新定位，避免把页号套到另一种查询上。
  const [resume, setResume] = useState(() =>
    compactColumns ? window.history.state?.ordoTableReturn : undefined,
  );
  useLayoutEffect(() => {
    if (!resume || !data.length || !scroll.current || manualPagination) return;
    const { ordoTableReturn: _consumed, ...rest } = window.history.state ?? {};
    window.history.replaceState(rest, '');
    if (resume.scope === selectionScope) {
      const index = table.getPrePaginationRowModel().rows.findIndex((row) => row.id === resume.id);
      if (index >= 0) {
        const page = pageSize ? Math.floor(index / pageSize) : 0;
        if (page !== pageIndex) {
          table.setPageIndex(page);
          return;
        }
        const el =
          scroll.current.querySelectorAll<HTMLTableRowElement>('tbody tr')[
            pageSize ? index % pageSize : index
          ];
        el?.focus();
      }
    }
    setResume(undefined);
  }, [resume, data, manualPagination, table, selectionScope, pageIndex, pageSize]);
  const openRow = (row: Row<T>) => {
    if (compactColumns && onRowClick) {
      window.history.replaceState(
        { ...window.history.state, ordoTableReturn: { id: row.id, scope: selectionScope } },
        '',
      );
    }
    onRowClick?.(row.original);
  };
  const cursorId = rows.some((row) => row.id === cursor) ? cursor : rows[0]?.id;
  const allIds = [...new Set(selectedIds)];
  const selectedSet = new Set(allIds);
  const pageIds = rows.map((row) => row.id);
  const countHere = pageIds.filter((id) => selectedSet.has(id)).length;
  const allHere = countHere > 0 && countHere === pageIds.length;
  // 优先用刷新后的业务数据，只有折叠子行或服务端已翻过的页才需回退到宿主提供的数据。
  const fallback = useMemo(() => {
    const byId = new Map<string, T>();
    if (getRowId) selectionSource?.forEach((record, i) => byId.set(getRowId(record, i), record));
    return byId;
  }, [selectionSource, getRowId]);
  const selected = allIds.flatMap((id) => {
    const record = rowsById[id]?.original ?? fallback.get(id);
    return record == null ? [] : [record];
  });
  const changed = scope.current !== selectionScope;
  const unavailable = selected.length !== allIds.length;
  const clear = () => onSelectedIdsChange?.([]);
  useEffect(() => {
    if (scope.current === selectionScope) return;
    scope.current = selectionScope;
    if (allIds.length) {
      onSelectedIdsChange?.([]);
      setNotice(true);
    }
    if (!manualPagination) table.setPageIndex(0);
  }, [selectionScope, allIds.length, onSelectedIdsChange, table, manualPagination]);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(false), 3500);
    return () => window.clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    if (scroll.current && !scroll.current.contains(document.activeElement)) scroll.current.scrollTop = 0;
  }, [pageIndex]);
  const toggle = (ids: string[], remove: boolean) => {
    setNotice(false);
    const next = new Set(allIds);
    for (const id of ids) {
      if (remove) next.delete(id);
      else next.add(id);
    }
    onSelectedIdsChange?.([...next]);
  };
  const onRowKey = (e: KeyboardEvent<HTMLTableRowElement>, row: Row<T>, index: number) => {
    if (
      e.target !== e.currentTarget ||
      e.defaultPrevented ||
      e.nativeEvent.isComposing ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey
    )
      return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (e.repeat) return;
      if (e.key === ' ' && enableSelection) toggle([row.id], selectedSet.has(row.id));
      else openRow(row);
      return;
    }
    moveDatabaseRow(e,index,rows,next=>setCursor(rows[next].id));
  };
  const rowLabel = (row: Row<T>) => {
    if (getRowLabel) return getRowLabel(row.original);
    const item = row.original as { title?: string; name?: string; displayName?: string };
    return item.title || item.name || item.displayName || row.id;
  };
  const order = table.getState().sorting[0];
  const sortedTitle = order && table.getAllLeafColumns().find((c) => c.id === order.id)?.columnDef.header;
  const sortNotice = manualPagination
    ? t('tablePilot.pageSort')
    : limitedSort
      ? t('tablePilot.loadedSort')
      : '';
  const scrollArea = (
    <div className="o-dtc__scroll" ref={scroll} style={maxHeight != null ? { maxHeight } : undefined}>
      <table aria-label={caption}>
        <thead>
          {table.getHeaderGroups().map((hg) => (
            <tr key={hg.id}>
              {enableSelection && (
                <th scope="col" className="o-dtc__check">
                  <Checkbox
                    aria-label={labels.selectAll}
                    checked={allHere}
                    indeterminate={countHere > 0 && !allHere}
                    disabled={!rows.length}
                    onChange={() => toggle(pageIds, allHere)}
                  />
                </th>
              )}
              {hg.headers.map((h) => {
                const dir = h.column.getIsSorted();
                const content = flexRender(h.column.columnDef.header, h.getContext());
                return (
                  <th
                    key={h.id}
                    scope="col"
                    colSpan={h.colSpan}
                    data-col={h.column.id}
                    data-secondary={(compactColumns && !compactColumns.includes(h.column.id)) || undefined}
                    aria-sort={dir === 'asc' ? 'ascending' : dir === 'desc' ? 'descending' : undefined}
                  >
                    {h.column.getCanSort() ? (
                      <DatabaseSort label={content} dir={dir} onHead={h.column.getToggleSortingHandler()} />
                    ) : (
                      content
                    )}
                  </th>
                );
              })}
            </tr>
          ))}
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr
              key={row.id}
              className={onRowClick ? 'ui-adb-row' : undefined}
              data-o-dtc-row={row.id}
              data-clickable={onRowClick ? '' : undefined}
              data-selected={selectedSet.has(row.id) || undefined}
              tabIndex={onRowClick ? (row.id === cursorId ? 0 : -1) : undefined}
              onFocus={() => setCursor(row.id)}
              onKeyDown={onRowClick ? (event) => onRowKey(event, row, i) : undefined}
              onClick={
                onRowClick
                  ? (e) => {
                      if (
                        e.defaultPrevented ||
                        !e.currentTarget.contains(e.target as Node) ||
                        (e.target as Element).closest(
                          'a,button,input,select,textarea,label,[contenteditable],[role="button"],[role="menu"],[role^="menuitem"],[role="listbox"],[role="dialog"]',
                        )
                      )
                        return;
                      setCursor(row.id);
                      openRow(row);
                    }
                  : undefined
              }
            >
              {enableSelection && (
                <td className="o-dtc__check" onClick={(e) => e.stopPropagation()}>
                  <Checkbox
                    aria-label={t('tablePilot.row', { name: rowLabel(row) })}
                    checked={selectedSet.has(row.id)}
                    onChange={() => toggle([row.id], selectedSet.has(row.id))}
                  />
                </td>
              )}
              {row.getVisibleCells().map((cell) => (
                <td
                  key={cell.id}
                  data-col={cell.column.id}
                  data-secondary={(compactColumns && !compactColumns.includes(cell.column.id)) || undefined}
                >
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <div className="o-dtc__empty">{emptyContent ?? labels.empty}</div>}
    </div>
  );
  return (
    <div
      className={`o-dtc ${className ?? ''}`}
      data-sticky={stickyHeader || undefined}
      data-compact={compactColumns ? !expanded : undefined}
    >
      {onRowContextMenu ? (
        <ContextMenu
          items={(target) => {
            const id = target.closest<HTMLElement>('[data-o-dtc-row]')?.dataset.oDtcRow;
            return id && rowsById[id] ? onRowContextMenu(rowsById[id].original) : undefined;
          }}
          aria-label={t('tablePilot.context')}
        >
          {scrollArea}
        </ContextMenu>
      ) : (
        scrollArea
      )}
      {enableSelection && !changed && allIds.length > 0 && selectionActions ? (
        <div className="o-dtc__capsule" role="region" aria-label={t('tablePilot.batch')}>
          <span className="o-dtc__capsulecount" role="status" aria-live="polite">
            {labels.selected(allIds.length)}
            {countHere !== allIds.length && <span>{t('tablePilot.here', { count: countHere })}</span>}
          </span>
          <div className="o-dtc__capsuleactions">
            {unavailable ? (
              <span role="alert">{t('tablePilot.missing')}</span>
            ) : (
              selectionActions(selected, clear)
            )}
          </div>
          <IconButton icon={<X size={15} />} label={labels.clearSelection} onClick={clear} />
        </div>
      ) : (
        notice && (
          <div className="o-dtc__notice" role="status">
            {t('tablePilot.reset')}
          </div>
        )
      )}
      {(pageSize || manualPagination) && total > 0 ? (
        <>
          {sortNotice && (
            <div className="o-dtc__scope" role="status">
              <span>{sortNotice}</span>
              {typeof sortedTitle === 'string' && (
                <span>
                  {t('tablePilot.sortedBy', { name: sortedTitle })} ·{' '}
                  {t(order.desc ? 'tablePilot.sortDesc' : 'tablePilot.sortAsc')}
                </span>
              )}
            </div>
          )}
          <div className="o-dtc__pager">
            <Pagination
              total={total}
              page={pageIndex + 1}
              pageSize={currentPageSize}
              labels={{
                range: labels.range,
                prev: labels.prevPage,
                next: labels.nextPage,
                page: (n) => t('tablePilot.page', { count: n }),
              }}
              aria-label={t('tablePilot.paging')}
              onPageChange={(page) =>
                manualPagination ? manualPagination.onPageChange(page) : table.setPageIndex(page - 1)
              }
            />
            {compactColumns && (
              <span className="o-dtc__expand">
                <Button
                  size="sm"
                  variant="ghost"
                  icon={<Columns3 size={14} />}
                  aria-pressed={expanded}
                  onClick={() => setExpanded(!expanded)}
                >
                  {t(expanded ? 'tablePilot.fewer' : 'tablePilot.more')}
                </Button>
              </span>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
