/**
 * StatsCard API 适配器（affectui 批 5B 换芯，2026-12-26）：旧 @mox-hub/patterns stats-card → aui stat-card。
 *
 * 旧 props 面逐字保留（items/columns/responsive/layout + StatsCardItem 五槽），消费方只改 import。
 * 映射关系：
 * - 网格壳：columns/responsive 固定列 class 逐字沿袭旧实现（grid gap-3 + grid-cols-*）；
 * - 主路径：label/value 为 string|number 的 item → 一张 aui StatCard（clean 语言：label 13px 在上、
 *   value 24px 在下、hairline 卡影；数值滚动 + 读数 sr 同步由 aui 承载）。format 钉 String(n)，
 *   不引入 aui 缺省千分位（旧件原样渲染数字）；
 * - 回退路径：ReactNode 值 aui value 槽不收 → 该 item 回落旧版瓦片 DOM（逐字保留；
 *   team-stats 成员卡 ReactNode 值先例，后续批次收编）；
 * - icon: ComponentType → 实例化 <Icon size={16}/> 入 aui icon 槽；tone → 图标色 class 包裹
 *   （text-accent-*；default/gray 沿用 aui muted 色）；
 * - coloredValue → 按 tone 覆写 aui 值色变量 --ui-statc-strong（token 级覆盖，不改件内）；
 * - surface=muted → 覆写 --ui-statc-card/--ui-statc-shadow（灰底无描边瓦片，team-stats 先例）；
 * - featured：label 上 value 下与 aui 同构；hint → aui footer 槽（卡底 hairline 行，视觉重于旧
 *   mt-1 小字，视觉走查批收口）；onClick → aui 整卡 button（旧 role="button" div 等价升级）。
 *
 * 落点说明：semantic/ 门禁（check-ui-forwarding）只允许 @mox-hub 纯 shim，适配器实体放
 * shared/components（跨模块共享组件位）。
 */
import type { ComponentType, CSSProperties, ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { StatCard as AuiStatCard } from '@/components/aui/stat-card';

/** 可替换图标组件签名——lucide 图标与 status-visuals 自绘大符号图标的公共子集（旧 patterns IconComponent 同型） */
export type IconComponent = ComponentType<{
  className?: string;
  strokeWidth?: number | string;
  style?: CSSProperties;
  size?: number | string;
}>;

/** 装饰色档（accent 点缀，非状态语义） */
export type StatsTone = 'default' | 'green' | 'blue' | 'yellow' | 'red' | 'purple' | 'orange' | 'gray';
/** 卡底档：card＝描边瓦片（默认）/ muted＝灰底无描边（team-stats 项目汇总先例） */
export type StatsSurface = 'card' | 'muted';
/** 形态变种：compact 横排瓦片 / featured 竖排摘要大卡 */
export type StatsCardLayout = 'compact' | 'featured';

export interface StatsCardItem {
  /** 唯一标识 */
  key: string;
  /** 数值（string|number 走 aui；ReactNode 回落旧版瓦片） */
  value: ReactNode;
  /** 标签（compact 在数值下、featured 在数值上） */
  label: ReactNode;
  /** 图标组件（aui icon 槽内以 size-16 渲染） */
  icon?: IconComponent;
  /** 装饰色档（图标着色 + coloredValue 值色；default 不加点缀） */
  tone?: StatsTone;
  /** 数值随 tone 着色（acceptance KPIStats 先例；default/gray 无色效不染） */
  coloredValue?: boolean;
  /** 卡底档，默认 card */
  surface?: StatsSurface;
  /** featured：数值下方补充说明（→ aui footer 槽） */
  hint?: ReactNode;
  /** featured：整卡可点（下钻） */
  onClick?: () => void;
}

export interface StatsCardProps {
  /** 统计项列表 */
  items: StatsCardItem[];
  /** 网格列数（固定列，默认 4） */
  columns?: 2 | 3 | 4 | 5 | 6;
  /** 窄屏降档：md 断点以下 3 列及以上降为 2 列（默认关） */
  responsive?: boolean;
  /** 形态变种，默认 compact */
  layout?: StatsCardLayout;
}

const GRID_CLASS: Record<number, string> = {
  2: 'grid-cols-2',
  3: 'grid-cols-3',
  4: 'grid-cols-4',
  5: 'grid-cols-5',
  6: 'grid-cols-6',
};

const GRID_RESPONSIVE_CLASS: Record<number, string> = {
  2: 'grid-cols-2',
  3: 'grid-cols-2 md:grid-cols-3',
  4: 'grid-cols-2 md:grid-cols-4',
  5: 'grid-cols-2 md:grid-cols-5',
  6: 'grid-cols-2 md:grid-cols-6',
};

/**
 * 图标点缀色（accent 装饰映射，非 §19.5 状态链路——旧 patterns stats-card 头注同口径裁定：
 * 「装饰色词表留在视觉层组件内；§19.5 状态 tone 链路 ui/tone.ts 管业务状态语义，不承接此处
 * accent 点缀色」。default/gray = 不染，沿用 aui muted 色）。
 */
const ICON_ACCENT_TEXT = {
  default: undefined,
  gray: undefined,
  green: 'text-accent-green',
  blue: 'text-accent-blue',
  yellow: 'text-accent-yellow',
  red: 'text-accent-red',
  purple: 'text-accent-purple',
  orange: 'text-accent-orange',
} satisfies Record<StatsTone, string | undefined>;

/** coloredValue 的值色（aui --ui-statc-strong 覆写值；default/gray 不染） */
const VALUE_ACCENT_VAR: Partial<Record<StatsTone, string>> = {
  green: 'hsl(var(--accent-green))',
  blue: 'hsl(var(--accent-blue))',
  yellow: 'hsl(var(--accent-yellow))',
  red: 'hsl(var(--accent-red))',
  purple: 'hsl(var(--accent-purple))',
  orange: 'hsl(var(--accent-orange))',
};

/** 组装 aui StatCard 的 token 级覆盖（coloredValue 值色 / muted 灰底无描边） */
function auiStyleOverride(item: StatsCardItem, tone: StatsTone): CSSProperties | undefined {
  const style: Record<string, string> = {};
  if (item.coloredValue && tone !== 'default' && tone !== 'gray') {
    style['--ui-statc-strong'] = VALUE_ACCENT_VAR[tone] ?? '';
  }
  if (item.surface === 'muted') {
    style['--ui-statc-card'] = 'hsl(var(--muted) / 0.5)';
    style['--ui-statc-shadow'] = 'none';
  }
  return Object.keys(style).length > 0 ? (style as CSSProperties) : undefined;
}

export function StatsCard({ items, columns = 4, responsive = false, layout = 'compact' }: StatsCardProps) {
  return (
    <div
      data-slot="stats-card"
      className={cn('grid gap-3', (responsive ? GRID_RESPONSIVE_CLASS : GRID_CLASS)[columns])}
    >
      {items.map((item) => {
        const Icon = item.icon;
        const tone = item.tone ?? 'default';
        const valueTone =
          item.coloredValue && tone !== 'default' && tone !== 'gray' ? ICON_ACCENT_TEXT[tone] : undefined;
        const auiReady =
          (typeof item.value === 'number' || typeof item.value === 'string') &&
          typeof item.label === 'string';

        if (auiReady) {
          return (
            <AuiStatCard
              key={item.key}
              label={item.label as string}
              value={item.value as number | string}
              format={(n) => String(n)}
              icon={
                Icon ? (
                  // 点缀色在 aui icon 槽内保色：内层 span 携带 tone class，svg currentColor 跟随
                  <span className={ICON_ACCENT_TEXT[tone]}>
                    <Icon size={16} />
                  </span>
                ) : undefined
              }
              onClick={layout === 'featured' ? item.onClick : undefined}
              footer={layout === 'featured' ? item.hint : undefined}
              style={auiStyleOverride(item, tone)}
            />
          );
        }

        // 回退路径：ReactNode 值 → 旧版瓦片 DOM（逐字保留，仅紧凑/摘要两形态）
        const clickable = layout === 'featured' && !!item.onClick;
        const surfaceClass =
          item.surface === 'muted'
            ? 'bg-muted/50'
            : 'border border-border/70 bg-card shadow-xs transition-colors hover:border-border';
        if (layout === 'featured') {
          return (
            <div
              key={item.key}
              data-slot="stats-card-item"
              className={cn(
                'rounded-lg p-4 text-card-foreground transition-colors',
                surfaceClass,
                clickable && 'cursor-pointer hover:bg-muted/50',
              )}
              onClick={item.onClick}
              role={clickable ? 'button' : undefined}
              tabIndex={clickable ? 0 : undefined}
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs font-medium text-muted-foreground">{item.label}</p>
                {Icon && (
                  <div
                    className={cn(
                      'flex size-8 shrink-0 items-center justify-center rounded-md border border-border/40 bg-muted/40',
                      ICON_ACCENT_TEXT[tone],
                    )}
                  >
                    <Icon size={16} />
                  </div>
                )}
              </div>
              <p
                className={cn(
                  'mt-1 text-xl font-semibold font-mono tabular-nums leading-tight text-foreground',
                  valueTone,
                )}
              >
                {item.value}
              </p>
              {item.hint != null && <p className="mt-1 text-xs text-muted-foreground">{item.hint}</p>}
            </div>
          );
        }
        return (
          <div
            key={item.key}
            data-slot="stats-card-item"
            className={cn('flex items-center gap-3 rounded-lg px-3.5 py-2.5', surfaceClass)}
          >
            {Icon && (
              <div
                className={cn(
                  'flex size-8 shrink-0 items-center justify-center rounded-md border border-border/40 bg-muted/40',
                  ICON_ACCENT_TEXT[tone],
                )}
              >
                <Icon size={16} />
              </div>
            )}
            <div className="flex min-w-0 flex-col">
              <span
                className={cn(
                  'truncate text-xl font-semibold font-mono tabular-nums leading-tight text-foreground',
                  valueTone,
                )}
              >
                {item.value}
              </span>
              <span className="mt-0.5 truncate text-xs text-muted-foreground">{item.label}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
