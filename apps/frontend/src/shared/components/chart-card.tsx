/**
 * ChartCard 适配器（affectui 批 5B 换芯，2026-12-26）：旧 @mox-hub/patterns chart-card → 主仓自持。
 *
 * D5 混搭裁决（图表双引擎）：图表内核（ChartContainer + recharts 配置）留在 children 由调用方
 * 组装，本件只接管卡壳与定高——aui 无 card 原语、也不硬造图表壳卡，故壳沿 `@/components/ui/card`
 * （bg-card/border-border 与 --aui-surface/--aui-border 在 index.css 同源映射，配色即 aui 化）。
 *
 * 旧 props 面逐字保留（title/hint/action/height/footer/children），消费方只改 import：
 * - height 档位逐字沿袭：sm=h-30 / md=h-40（默认）/ lg=h-56；
 * - 壳形态基线 = Card py-0 gap-0 + CardHeader p-4 + CardTitle text-sm（左标题右 hint/action）
 *   + CardContent px-4 pb-4（16px 单一来源内距），DOM 与 data-slot（chart-card /
 *   chart-card-plot / chart-card-footer）逐字保留；
 * - footer 来源行（lieflat 纯拉丁大写元数据签名）样式逐字保留。
 *
 * semantic/ 冻结门禁：适配器实体放 shared/components（跨模块共享组件位）。
 */
import type { ReactNode } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

type ChartCardHeight = 'sm' | 'md' | 'lg';

const HEIGHT_CLASS: Record<ChartCardHeight, string> = {
  sm: 'h-30',
  md: 'h-40',
  lg: 'h-56',
};

export function ChartCard({
  title,
  hint,
  action,
  height = 'md',
  footer,
  children,
}: {
  /** 卡头左侧标题（text-sm font-medium 基线；lieflat 语法=标题写结论不写图型名） */
  title: ReactNode;
  /** 卡头右侧说明文字（text-xs font-normal text-muted-foreground 基线；lieflat 语法=编码说明/图例放这里） */
  hint?: ReactNode;
  /** 卡头右侧动作区（按钮等，排在 hint 之后） */
  action?: ReactNode;
  /** 图表区定高档：sm=h-30 / md=h-40（默认）/ lg=h-56 */
  height?: ChartCardHeight;
  /** 卡底来源行（lieflat 四件套签名，text-3xs tracking-widest）。不传不渲染 */
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card data-slot="chart-card" className="py-0 gap-0">
      <CardHeader className="p-4">
        <CardTitle className="flex items-center justify-between gap-2 text-sm font-medium">
          <span className="truncate">{title}</span>
          {(hint != null || action != null) && (
            <span className="flex shrink-0 items-center gap-2">
              {hint != null && (
                <span className="text-xs font-normal text-muted-foreground">{hint}</span>
              )}
              {action}
            </span>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="px-4 pb-4">
        <div data-slot="chart-card-plot" className={HEIGHT_CLASS[height]}>
          {children}
        </div>
        {footer != null && (
          <div
            data-slot="chart-card-footer"
            className="mt-3 pt-2.5 border-t border-border text-3xs font-medium tracking-widest text-muted-foreground"
          >
            {footer}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
