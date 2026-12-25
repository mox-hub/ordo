/**
 * EmptyState API 适配器（affectui 批 2 换芯，2026-12-26）：旧 @mox-hub/ui EmptyState API → aui EmptyState。
 *
 * 两 API 不同形，映射关系：
 * - title / action / className 直传
 * - description → text
 * - icon: ComponentType → 实例化为 ReactNode（aui tile 内 svg 统一 18px，近似旧 size-6 圆块）
 * - visual（IconStack 等距插画）→ 直入 aui icon 槽（tile 42px 收损，视觉走查批收口）
 * - variant：page → tall（撑满父高居中）；card → 默认（带框）；compact → 保留旧单行渲染
 *   （aui bare 为纵向居中块，与旧单行形态不符，留主线程裁决是否 o- 自建 compact 变体）
 * - 未传 icon 时显式 icon={null}（防 aui 默认 FILE 图标出现，对齐旧件无图标行为）
 *
 * 落点说明：semantic/ 门禁（check-ui-forwarding）只允许 @mox-hub 纯 shim / 冻结白名单，
 * 适配器实体放 shared/components（跨模块共享组件位），消费方仅改一行 import。
 */
import { createElement, type ComponentType, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { EmptyState as AuiEmptyState } from '@/components/aui/empty-state';

interface EmptyStateProps {
  /** 可选图标组件：aui tile 内实例化（svg 统一 18px） */
  icon?: ComponentType<{ className?: string }>;
  /** 可选自定义视觉块：整体替换图标 tile（如 IconStack 等距插画） */
  visual?: ReactNode;
  /** page=整页主体空态（tall 撑满父内容区）；card=紧凑卡形态（默认）；compact=单行空态 */
  variant?: 'page' | 'card' | 'compact';
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({
  icon: Icon,
  visual,
  variant = 'card',
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  if (variant === 'compact') {
    // 旧 compact = 横向单行（icon + title + action，muted）；aui 无对应形态，保留旧渲染零回退
    return (
      <div
        className={cn(
          'flex items-center gap-2 rounded-md px-2 py-1.5 text-xs text-muted-foreground',
          className,
        )}
      >
        {Icon ? <Icon className="size-3.5 shrink-0" /> : null}
        <span className="min-w-0 flex-1 truncate">{title}</span>
        {action ? <span className="flex shrink-0 items-center">{action}</span> : null}
      </div>
    );
  }
  return (
    <AuiEmptyState
      title={title}
      text={description}
      action={action}
      className={className}
      tall={variant === 'page' || undefined}
      icon={visual ?? (Icon ? createElement(Icon) : null)}
    />
  );
}
