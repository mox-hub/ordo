/**
 * CellSelect - 列表行单元格就地编辑下拉（通用原语）
 *
 * 「每个属性要素支持下拉框及时修改生效」的行内载体：children 是既有单元格渲染
 * （状态图标/优先级图标/头像/chip 原样保留），包一层静默触发壳，点选菜单项即回调
 * onChange（mutation 链路由调用方接入，与右键菜单同源，选择即生效）。
 *
 * - 触发壳用 -m-0.5/p-0.5 扩大命中区不挤占行布局；hover/data-[popup-open] 轻 accent
 * - onClick/onKeyDown stopPropagation：不触发行点击（打开详情）与 DataList 键盘流
 * - 候选为空时原样渲染 children（无编辑能力的字段自动退化只读）
 * - 候选项 active 可显式指定（如 assignee 的 userId/memberId 双口径匹配）
 *
 * 批 14 affectui 化：ui/menu（@mox-hub/ui）退役 → aui DropdownMenu（trigger 渲染
 * 函数 + items 数组；选择态走 checked 槽；align 收窄 start/end，全部消费方用缺省）。
 */

import { type ReactNode } from 'react';
import { DropdownMenu } from '@/components/aui/dropdown-menu';
import { cn } from '@/lib/utils';

export interface CellSelectOption {
  value: string;
  label: ReactNode;
  /** 候选图标（状态图标/彩色圆点/头像等） */
  icon?: ReactNode;
  /** 选中态高亮；缺省按 option.value === value 推导 */
  active?: boolean;
}

export interface CellSelectProps {
  /** 当前值（与 option.value 对齐推导选中态） */
  value?: string | null;
  options: CellSelectOption[];
  onChange: (value: string) => void;
  /** 触发器内容（既有单元格渲染） */
  children: ReactNode;
  /** 触发器 hover 提示（属性名） */
  title?: string;
  /** 弹层宽度类（默认 w-40） */
  menuClassName?: string;
  side?: 'bottom' | 'top';
  align?: 'start' | 'end';
  className?: string;
}

export function CellSelect({
  value,
  options,
  onChange,
  children,
  title,
  menuClassName = 'w-40',
  side = 'bottom',
  align = 'start',
  className,
}: CellSelectProps) {
  if (options.length === 0) {
    return <>{children}</>;
  }
  const currentLabel = options.find(option => option.active ?? (option.value === value))?.label;
  return (
    <DropdownMenu
      side={side}
      align={align}
      menuClassName={menuClassName}
      aria-label={title}
      className={cn(
        'inline-flex -m-0.5',
        className,
      )}
      trigger={({ triggerProps, open }) => (
        <button
          {...triggerProps}
          type="button"
          title={title}
          aria-label={title && typeof currentLabel === 'string' ? title + ' · ' + currentLabel : title}
          onClick={(e) => {
            e.stopPropagation();
            triggerProps.onClick(e);
          }}
          onKeyDown={(e) => e.stopPropagation()}
          data-popup-open={open || undefined}
          className={cn(
            'ordo-cell-trigger inline-flex min-w-0 max-w-full cursor-pointer items-center rounded-sm transition-colors',
            'p-0.5 hover:bg-accent/40 data-[popup-open]:bg-accent/40',
          )}
        >
          {children}
        </button>
      )}
      items={options.map((option) => ({
        // label 类型收窄：aui items 面为 string（图标走独立 icon 槽）；ReactNode 文本直传
        label: option.label as string,
        icon: option.icon,
        checked: option.active ?? option.value === value,
        onSelect: () => onChange(option.value),
      }))}
    />
  );
}
