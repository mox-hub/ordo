import { useEffect, useState } from 'react';
import type { SortingState } from '@tanstack/react-table';
import { useTranslation } from 'react-i18next';
import { toast } from '@/components/aui/toaster';

/** 服务端翻页会卸载表格。宿主只保留勾选行，当前页的新数据优先，查询范围不含页码。 */
export function usePagedTable<T extends { id: string }>(rows: T[], scope: string) {
  const { t } = useTranslation();
  const [sorting, onSortingChange] = useState<SortingState>([]);
  const [selection, setSelection] = useState({ scope, rows: [] as T[], notify: false });
  // 查询范围改变时，在渲染子表前重置，防止上一范围的批量按钮短暂可用。
  if (selection.scope !== scope) {
    setSelection({ scope, rows: [], notify: selection.rows.length > 0 });
  }
  const saved = selection.rows;
  useEffect(() => {
    if (selection.notify) toast.info(t('tablePilot.reset'));
  }, [selection, t]);
  return {
    sorting,
    onSortingChange,
    selectionSource: saved,
    selectedIds: saved.map((item) => item.id),
    onSelectedIdsChange: (ids: string[]) => {
      const known = new Map([...saved, ...rows].map((row) => [row.id, row]));
      setSelection({
        scope,
        notify: false,
        rows: ids.flatMap((id) => {
          const item = known.get(id);
          return item ? [item] : [];
        }),
      });
    },
  };
}
