/**
 * DonutChart 适配器（affectui 批 5B 换芯，2026-12-26）：旧 @mox-hub/patterns donut-chart → 主仓自持。
 *
 * D5 混搭裁决（图表双引擎）：**图表内核保留 recharts**（ChartContainer + PieChart 逐字沿袭），
 * 配色 aui 化——序列色序改 --aui- token（blue/purple/teal/amber/green；teal/pink 未在
 * index.css 注册 → 按约定回落 affectui 自带字面色，禁设无值 token）。旧 API 逐 props 保留
 * （items/total/totalLabel/formatValue/legend/legendColumns/size/empty/ariaLabel），
 * 消费方只改 import：
 * - 环径档 sm=size-28 / md=size-40、内环 72%/外环 98%/paddingAngle 2/cornerRadius 3 几何不变；
 * - 环心 absolute 叠放总计（text-xl mono tabular）+ 弱化 totalLabel 行，DOM 不变；
 * - 图例网格内建（色点 + 标签 + 数值 + 占比四段式，列数 1-3）；占比 = Intl percent 1 位小数
 *   （与 @/lib/format formatPercent 缺省同口径，此处内联以免 aui 层反向依赖宿主 format）；
 * - 空数据（合计 ≤ 0）不渲染空白坐标系：empty 槽位兜底，缺省 null（与旧件一致）；
 * - data-slot="donut-chart" 保留。
 *
 * semantic/ 冻结门禁：适配器实体放 shared/components（跨模块共享组件位）。
 */
import type { ReactNode } from 'react';
import { Pie, PieChart } from 'recharts';
import { cn } from '@/lib/utils';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart';

export interface DonutChartItem {
  /** 唯一标识（同时作 recharts nameKey） */
  key: string;
  /** 系列名（tooltip 与图例） */
  label: ReactNode;
  /** 数值（正数；0 项不画扇区） */
  value: number;
}

/** 环径档：sm = size-28（卡内紧凑）/ md = size-40（默认） */
const SIZE_CLASS = { sm: 'size-28', md: 'size-40' } as const;

/** 图表系列色序（aui token，序列顺序即色序；超 5 段循环复用，与旧件 index % length 同口径） */
const SERIES_COLORS: readonly string[] = [
  'var(--aui-blue, #0190fe)',
  'var(--aui-purple, #a651f0)',
  'var(--aui-teal, #13b3a0)',
  'var(--aui-amber, #e8b000)',
  'var(--aui-green, #5fc88a)',
];

/** 占比：0.425 → 42.5%（Intl percent，1 位小数封顶） */
const formatPercent1 = (ratio: number) =>
  new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 1 }).format(ratio);

interface LegendItem {
  key: string;
  label: ReactNode;
  color: string;
  value?: ReactNode;
  percentage?: ReactNode;
}

/** 四段式图例网格（旧 chart-legend-grid 内建形态；aui 化由 series 色即 var() 引用承载） */
const LEGEND_COLS: Record<number, string> = {
  1: 'minmax(0, 1fr)',
  2: 'repeat(2, minmax(0, 1fr))',
  3: 'repeat(3, minmax(0, 1fr))',
};

function LegendGrid({ items, columns }: { items: LegendItem[]; columns: 1 | 2 | 3 }) {
  if (items.length === 0) return null;
  return (
    <div
      data-slot="chart-legend-grid"
      className="grid items-center gap-x-4 gap-y-1.5"
      style={{ gridTemplateColumns: LEGEND_COLS[columns] ?? LEGEND_COLS[2] }}
    >
      {items.map((item) => (
        <div key={item.key} data-slot="chart-legend-grid-item" className="flex min-w-0 items-center gap-1.5">
          <span aria-hidden className="size-2 shrink-0 rounded-xs" style={{ backgroundColor: item.color }} />
          <span className="min-w-0 flex-1 truncate text-xs font-medium text-foreground">{item.label}</span>
          {item.value != null && (
            <span className="shrink-0 font-mono text-xs tabular-nums text-foreground">{item.value}</span>
          )}
          {item.percentage != null && (
            <span className="w-9 shrink-0 text-end text-xs tabular-nums text-muted-foreground">
              {item.percentage}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

export function DonutChart({
  items,
  total,
  totalLabel,
  formatValue = (value) => value.toLocaleString(),
  legend = true,
  legendColumns = 2,
  size = 'md',
  empty,
  ariaLabel,
}: {
  items: DonutChartItem[];
  /** 中心主数值（已格式化节点；缺省 = 各项合计走 formatValue） */
  total?: ReactNode;
  /** 中心标签（总计下方弱化行，如「合计」） */
  totalLabel?: ReactNode;
  /** 数值格式化（图例与 tooltip 共用；缺省 toLocaleString，与旧件缺省一致） */
  formatValue?: (value: number) => string;
  /** 是否渲染图例网格（默认 true） */
  legend?: boolean;
  /** 图例列数（默认 2） */
  legendColumns?: 1 | 2 | 3;
  /** 环径档（默认 md） */
  size?: 'sm' | 'md';
  /** 合计为 0 时的空态槽位（调用方传本地化 EmptyState；缺省渲染 null） */
  empty?: ReactNode;
  /** 图表结论（role=img 的 aria-label） */
  ariaLabel?: string;
}) {
  const sum = items.reduce((acc, item) => acc + item.value, 0);
  if (sum <= 0) return <>{empty ?? null}</>;

  const config: ChartConfig = Object.fromEntries(
    items.map((item) => [item.key, { label: item.label }]),
  );
  const data = items.map((item, index) => ({
    key: item.key,
    value: item.value,
    fill: SERIES_COLORS[index % SERIES_COLORS.length],
  }));
  const legendItems = items.map((item, index) => ({
    key: item.key,
    label: item.label,
    color: SERIES_COLORS[index % SERIES_COLORS.length],
    value: item.value > 0 ? formatValue(item.value) : undefined,
    percentage: formatPercent1(item.value / sum),
  }));

  return (
    <div data-slot="donut-chart" className="flex w-full items-center gap-4">
      <div
        className={cn('relative shrink-0', SIZE_CLASS[size])}
        role={ariaLabel ? 'img' : undefined}
        aria-label={ariaLabel}
      >
        <ChartContainer config={config} className="h-full w-full">
          <PieChart>
            <ChartTooltip
              content={
                <ChartTooltipContent hideLabel formatter={(value) => formatValue(Number(value))} />
              }
            />
            <Pie
              data={data}
              dataKey="value"
              nameKey="key"
              innerRadius="72%"
              outerRadius="98%"
              paddingAngle={2}
              cornerRadius={3}
              strokeWidth={0}
              startAngle={90}
              endAngle={-270}
            />
          </PieChart>
        </ChartContainer>
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center"
        >
          <span className="font-mono text-xl font-semibold tabular-nums leading-tight text-foreground">
            {total ?? formatValue(sum)}
          </span>
          {totalLabel != null && (
            <span className="text-xs text-muted-foreground">{totalLabel}</span>
          )}
        </div>
      </div>
      {legend && (
        <div className="min-w-0 flex-1">
          <LegendGrid items={legendItems} columns={legendColumns} />
        </div>
      )}
    </div>
  );
}
