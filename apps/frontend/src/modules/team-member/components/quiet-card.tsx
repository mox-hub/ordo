/**
 * QuietCardSection —— clean 发丝卡分区（批 13 aui 化本地件）。
 *
 * 替代 @mox-hub/patterns SectionCard 在本模块的消费（semantic/section-card 冻结，
 * 领地零残留）：卡壳 = 批 8 clean 发丝描边口径（border + shadow-xs），标题/描述
 * 安静句式小节头（sentence-case，去 uppercase tracking），actions 右贴齐。
 * API 对齐 SectionCard 子集（title/description/actions/children/className），
 * header 在 title/description/actions 全空时不渲染（旧件同口径）。
 */
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** clean 卡壳（批 8 口径：0.5px 发丝描边由 border 承载 + 柔和抬升 shadow-xs） */
export const QUIET_CARD = 'rounded-xl border border-border bg-card shadow-xs';

export function QuietCardSection({
  title,
  description,
  actions,
  className,
  contentClassName,
  children,
}: {
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
  contentClassName?: string;
  children: ReactNode;
}) {
  const hasHeader = title != null || description != null || actions != null;
  return (
    <section className={cn(QUIET_CARD, className)}>
      {hasHeader ? (
        <div className="flex items-start justify-between gap-2 border-b border-border/60 px-4 py-2.5">
          <div className="min-w-0">
            {title != null ? (
              <h3 className="text-sm font-medium text-foreground">{title}</h3>
            ) : null}
            {description != null ? (
              <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
            ) : null}
          </div>
          {actions != null ? (
            <div className="flex shrink-0 items-center gap-1.5">{actions}</div>
          ) : null}
        </div>
      ) : null}
      <div className={cn('p-4', contentClassName)}>{children}</div>
    </section>
  );
}
