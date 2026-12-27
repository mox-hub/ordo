// ordo-native 自建件（o- 前缀，D3 登记制）——affectui 无普通表格件（方案 §5.1 C 档）。
// API 对齐原 ui/table（shadcn 复合式：Table/TableHeader/TableBody/TableRow/TableHead/
// TableCell/TableCaption + size 两档行高）以最小化消费方改动；批 5A 起为唯一表格入口。
// 视觉走 affectui clean 语言：只用 Tailwind 语义类（border-border / bg-muted /
// text-muted-foreground 等，均映射 --aui-* token）——发丝行分隔、hover 洗色、安静表头。
// 默认类经 cn() 合并：消费方 className（p-2 / text-right / [&_th]:… 等工具类覆写）总是胜出。
import { Children, createContext, useContext, type ComponentPropsWithRef } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';

/** 行高两档：dense（默认 40px）/ comfortable（py-2.5，高触达场景）；同一表只选一档 */
export type TableSize = 'dense' | 'comfortable';

const TableSizeContext = createContext<TableSize>('dense');

export type TableProps = ComponentPropsWithRef<'table'> & { size?: TableSize };

export function Table({ className, size = 'dense', ref, children, ...rest }: TableProps) {
  return (
    <TableSizeContext.Provider value={size}>
      <div data-slot="table-container" className="relative w-full overflow-x-auto">
        <table
          ref={ref}
          data-slot="table"
          data-size={size}
          className={cn('w-full caption-bottom text-sm', className)}
          {...rest}
        >
          {children}
        </table>
      </div>
    </TableSizeContext.Provider>
  );
}

export function TableHeader({ className, ref, ...rest }: ComponentPropsWithRef<'thead'>) {
  return (
    <thead
      ref={ref}
      data-slot="table-header"
      className={cn('[&_tr]:border-b', className)}
      {...rest}
    />
  );
}

export function TableBody({ className, ref, children, ...rest }: ComponentPropsWithRef<'tbody'>) {
  const { t } = useTranslation();
  return (
    <tbody
      ref={ref}
      data-slot="table-body"
      className={cn('[&_tr:last-child]:border-0', className)}
      {...rest}
    >
      {Children.toArray(children).length > 0 ? children : (
        <TableRow>
          <TableCell colSpan={1000} className="py-6 text-center text-muted-foreground">
            <span role="status">{t('tablePilot.empty')}</span>
          </TableCell>
        </TableRow>
      )}
    </tbody>
  );
}

export function TableRow({ className, ref, ...rest }: ComponentPropsWithRef<'tr'>) {
  return (
    <tr
      ref={ref}
      data-slot="table-row"
      className={cn(
        'border-b border-border transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted',
        className,
      )}
      {...rest}
    />
  );
}

export function TableHead({ className, ref, ...rest }: ComponentPropsWithRef<'th'>) {
  return (
    <th
      ref={ref}
      data-slot="table-head"
      className={cn(
        'h-9 px-2 text-start align-middle font-medium whitespace-nowrap text-muted-foreground [&:has([role=checkbox])]:pe-0',
        className,
      )}
      {...rest}
    />
  );
}

export function TableCell({ className, ref, ...rest }: ComponentPropsWithRef<'td'>) {
  const size = useContext(TableSizeContext);
  return (
    <td
      ref={ref}
      data-slot="table-cell"
      className={cn(
        'h-10 px-2 py-1.5 align-middle whitespace-nowrap [&:has([role=checkbox])]:pe-0',
        size === 'comfortable' && 'py-2.5',
        className,
      )}
      {...rest}
    />
  );
}

export function TableCaption({ className, ref, ...rest }: ComponentPropsWithRef<'caption'>) {
  return (
    <caption
      ref={ref}
      data-slot="table-caption"
      className={cn('mt-4 text-sm text-muted-foreground', className)}
      {...rest}
    />
  );
}

/** TableCaption 的别名（清单口径叫 Caption） */
export const Caption = TableCaption;
