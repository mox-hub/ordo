/**
 * IconMetric API 适配器（affectui 批 5B 换芯，2026-12-26）：旧 @mox-hub/ui icon-metric → aui stat-card。
 *
 * 旧 API 形状保留（icon/label/value/className 四 props），消费方只改 import。映射关系：
 * - 主路径：label/value 为 string|number 时 → 一张 aui StatCard（clean 语言：label 13px 在上、
 *   value 24px 在下、hairline 卡影）；icon: ReactNode 直入 aui icon 槽（16px 内联，旧 size-8
 *   灰底方块不再保留——视觉走查批收口）；className 直传卡根；
 * - 回退路径：ReactNode label/value aui 不收 → 回落旧版实现 DOM（逐字保留）。
 *
 * 落点说明：semantic/ 冻结门禁（check-ui-forwarding）只允许 @mox-hub 纯 shim，
 * 适配器实体放 shared/components（跨模块共享组件位）。
 */
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { StatCard as AuiStatCard } from '@/components/aui/stat-card';

interface IconMetricProps {
  icon: ReactNode;
  label: ReactNode;
  value: ReactNode;
  className?: string;
}

export function IconMetric({ icon, label, value, className }: IconMetricProps) {
  const auiReady =
    (typeof label === 'string' || typeof label === 'number') &&
    (typeof value === 'string' || typeof value === 'number');

  if (auiReady) {
    return (
      <AuiStatCard
        label={String(label)}
        value={value as string | number}
        icon={icon}
        className={className}
      />
    );
  }

  // 回退路径：ReactNode label/value → 旧版实现 DOM（逐字保留）
  return (
    <div
      data-slot="icon-metric"
      className={cn(
        'flex items-center gap-3 rounded-lg border border-border bg-background px-4 py-3',
        className,
      )}
    >
      <div
        data-slot="icon-metric-icon"
        className="flex size-8 items-center justify-center rounded-md bg-muted/50 text-accent-blue"
      >
        {icon}
      </div>
      <div className="flex flex-col">
        <span data-slot="icon-metric-label" className="text-xs font-medium text-muted-foreground">
          {label}
        </span>
        <span data-slot="icon-metric-value" className="text-sm font-semibold text-foreground tabular-nums">
          {value}
        </span>
      </div>
    </div>
  );
}
