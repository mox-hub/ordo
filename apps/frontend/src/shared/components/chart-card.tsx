/**
 * ChartCard 适配器（affectui 批 5B 换芯，2026-12-26；批 14 ui/card 出清换发丝卡自绘）。
 *
 * D5 混搭裁决（图表双引擎）：图表内核（ChartContainer + recharts 配置）留在 children 由调用方
 * 组装，本件只接管卡壳与定高——aui 无 card 原语、也不硬造图表壳卡，故壳为批 12 发丝卡
 * 自绘口径（rounded-xl border-border bg-card，与 settings 列表卡同款）。
 *
 * 旧 props 面逐字保留（title/hint/action/height/footer/children），消费方只改 import：
 * - height 档位逐字沿袭：sm=h-30 / md=h-40（默认）/ lg=h-56；
 * - 壳形态基线 = 头 p-4（左标题右 hint/action，text-sm）+ 内容 px-4 pb-4（16px 单一来源
 *   内距），DOM 与 data-slot（chart-card / chart-card-plot / chart-card-footer）逐字保留；
 * - footer 来源行（lieflat 纯拉丁大写元数据签名）样式逐字保留。
 */
import type { ReactNode } from 'react';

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
    <div data-slot="chart-card" className="rounded-xl border border-border bg-card">
      <div className="flex items-center justify-between gap-2 p-4 text-sm font-medium text-foreground">
        <span className="truncate">{title}</span>
        {(hint != null || action != null) && (
          <span className="flex shrink-0 items-center gap-2">
            {hint != null && (
              <span className="text-xs font-normal text-muted-foreground">{hint}</span>
            )}
            {action}
          </span>
        )}
      </div>
      <div className="px-4 pb-4">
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
      </div>
    </div>
  );
}
