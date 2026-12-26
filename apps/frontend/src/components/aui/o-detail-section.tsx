/**
 * o-detail-section —— 详情页分区（aui 自建件，D3 登记制）。
 *
 * 来源：affectui screens 视觉语言重排（批 7）——替代 @mox-hub/ui detail-section 在
 * 工单/验收详情域的消费：发丝（hairline）上分隔 + 安静小节标题（sentence-case，
 * 去 uppercase tracking），收展机制沿用旧件 grid-rows 过渡（行为零回退）。
 * API 与旧 DetailSection 对齐（icon/title/count/action/collapsed/onToggle/
 * headerClassName/contentClassName），消费方只改 import 行。
 */
import { useState, type ComponentProps, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

export type ODetailSectionProps = ComponentProps<'div'> & {
  /** 分区头图标（消费方自渲染节点，统一 size-3.5；颜色继承 muted） */
  icon?: ReactNode;
  title: ReactNode;
  /** 标题右侧计数（(N) 或 done/total），text-3xs tabular-nums */
  count?: ReactNode;
  /** 分区头右侧动作区（收缩三角之前的自定义内容，如编辑/新增钮） */
  action?: ReactNode;
  /** 是否渲染内置收缩三角与收缩动画（默认 true；描述区等常开分区传 false） */
  collapsible?: boolean;
  /** 受控：是否收起 */
  collapsed?: boolean;
  /** 受控：折叠切换回调 */
  onToggle?: () => void;
  /** 不受控：初始是否收起（默认展开） */
  defaultCollapsed?: boolean;
  /** 折叠按钮展开 aria-label（缺省「展开」） */
  expandLabel?: string;
  /** 折叠按钮收起 aria-label（缺省「收起」） */
  collapseLabel?: string;
  /** 分区头附加类（覆默认 px-6 py-2.5） */
  headerClassName?: string;
  /** 内容包裹层附加类（各区内容自带 px-6 时可不传） */
  contentClassName?: string;
  children: ReactNode;
};

export function ODetailSection({
  icon,
  title,
  count,
  action,
  collapsible = true,
  collapsed: collapsedProp,
  onToggle,
  defaultCollapsed = false,
  expandLabel = '展开',
  collapseLabel = '收起',
  className,
  headerClassName,
  contentClassName,
  children,
  ...rest
}: ODetailSectionProps) {
  const [open, setOpen] = useState(!defaultCollapsed);
  const collapsed = collapsible && collapsedProp !== undefined ? collapsedProp : collapsible ? !open : false;
  const toggle = onToggle ?? (() => setOpen((v) => !v));
  return (
    <div className={cn('shrink-0 border-t border-border/60 first:border-t-0', className)} {...rest}>
      <div
        className={cn(
          'flex items-center justify-between gap-2 py-2.5',
          headerClassName ?? 'px-6',
        )}
      >
        <div className="flex min-w-0 items-center gap-2 text-xs font-medium text-muted-foreground">
          {icon ? <span className="shrink-0">{icon}</span> : null}
          <span className="truncate">{title}</span>
          {count != null ? (
            <span className="text-3xs font-normal tabular-nums">{count}</span>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          {action}
          {collapsible && (
            <button
              type="button"
              onClick={toggle}
              aria-label={collapsed ? expandLabel : collapseLabel}
              aria-expanded={!collapsed}
              className="inline-flex size-5 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <ChevronDown className={cn('size-3 transition-transform', !collapsed && 'rotate-180')} />
            </button>
          )}
        </div>
      </div>
      {collapsible ? (
        <div
          className={cn(
            'grid transition-[grid-template-rows] duration-200 ease-out',
            collapsed ? 'grid-rows-[0fr]' : 'grid-rows-[1fr]',
          )}
        >
          <div className={cn('overflow-hidden', contentClassName)}>{children}</div>
        </div>
      ) : (
        <div className={contentClassName}>{children}</div>
      )}
    </div>
  );
}
