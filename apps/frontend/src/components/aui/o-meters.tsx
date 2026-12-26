// ordo-native 自建件（o- 前缀，D3 登记制）——affectui 无置信条 / 分段比例条（方案 §5.1 C 档）。
// 双导出（批 5B 数据展示语义件迁移，2026-12-26），旧 API 形状逐 props 对齐 @mox-hub/patterns：
// - ConfidenceBar：A4 口径四档信号（0=无 · 1=弱 · 2=良 · 3=强，阈值 strong .85 / fair .6 / weak .3
//   逐字移植）；轨 A（0-1 概率折算档位 + 细条 + 百分比）/ 轨 B（signal 直传四格信号计）两轨保留；
//   title=advisory、data-ai-component / data-confidence / data-confidence-signal 契约保留；
//   档位色 aui 化：无=muted · 弱=amber · 良=blue · 强=green（旧 accent-* 同源 token）。
// - ProportionBar：分段条 + 斜纹余量（repeating-linear-gradient，var(--aui-border) 描线）+
//   四段式图例网格（色点 + 标签 + 数值 + 占比）；总量大于合计时余量按斜纹呈现；
//   合计为 0 不渲染空条（empty 槽位兜底，缺省 null）；data-slot="proportion-bar" 保留。
// 视觉走 affectui clean 语言：--aui- token + hairline + reduced-motion 降级；零第三方依赖。
import type { CSSProperties, ReactNode } from 'react';

/* ---------- ConfidenceBar ---------- */

/** 组件内文案缺省（中文常量；消费方经 labels 覆写接入 i18n，与旧件同约定）。 */
interface ConfidenceBarLabels {
  advisory: string;
  estimatedProbability: string;
}

export const CONFIDENCE_BAR_DEFAULT_LABELS: ConfidenceBarLabels = {
  advisory: 'AI 快速判断 · 仅辅助参考，不改变判定权',
  estimatedProbability: 'AI 预估',
};

/** A4 口径档位阈值（与旧 ai-verdict-pill CONFIDENCE_SIGNAL_THRESHOLDS 逐字一致） */
const CONFIDENCE_SIGNAL_THRESHOLDS = { strong: 0.85, fair: 0.6, weak: 0.3 } as const;

export type ConfidenceSignal = 0 | 1 | 2 | 3;

/** 运行时防御性归一：NaN/Infinity/越界 → 无信号档 */
function normalizeConfidenceSignal(input: number | null | undefined): ConfidenceSignal {
  const n = Number(input);
  if (!Number.isFinite(n)) return 0;
  return Math.min(3, Math.max(0, Math.round(n))) as ConfidenceSignal;
}

/** 概率 → 档位；null/undefined → null（整件不渲染） */
function confidenceToSignal(value: number | null | undefined): ConfidenceSignal | null {
  if (value === null || value === undefined) return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return 0;
  if (n >= CONFIDENCE_SIGNAL_THRESHOLDS.strong) return 3;
  if (n >= CONFIDENCE_SIGNAL_THRESHOLDS.fair) return 2;
  if (n >= CONFIDENCE_SIGNAL_THRESHOLDS.weak) return 1;
  return 0;
}

/** 档位 → aui token 填充色（无=灰 · 弱=amber · 良=blue · 强=green；字面量仅作未注册 token 回落） */
const TIER_COLOR: readonly string[] = [
  'var(--aui-muted, rgba(0, 0, 0, 0.45))',
  'var(--aui-amber, #e8b000)',
  'var(--aui-blue, #0190fe)',
  'var(--aui-green, #5fc88a)',
];

export type ConfidenceBarProps = {
  /** [轨 A·兼容] 概率 0-1；内部按 A4 口径折算档位渲染。越界截断到 [0,1]；NaN/Infinity
   *  防御性归一为「无信号」档。与 signal 同传时 signal 优先。 */
  value?: number;
  /** [轨 B·新增] 四档信号直传（0=无/1=弱/2=良/3=强）：四格信号计，格数=档位，无百分比 */
  signal?: ConfidenceSignal | null;
  /** 左侧标签（如「AI 预估达成」）；缺省用 labels.estimatedProbability */
  label?: string;
  /** 隐藏右侧百分比数字（空间紧张的行内场景；仅轨 A 数值态有效） */
  hidePercent?: boolean;
  className?: string;
  /** 文案覆写（默认中文常量；主仓适配层集中传入 t() 结果） */
  labels?: Partial<ConfidenceBarLabels>;
};

export function ConfidenceBar({
  value,
  signal,
  label,
  hidePercent,
  className,
  labels,
}: ConfidenceBarProps) {
  const D = { ...CONFIDENCE_BAR_DEFAULT_LABELS, ...labels };
  const direct = signal !== null && signal !== undefined;
  const tier = direct ? normalizeConfidenceSignal(signal) : confidenceToSignal(value);
  if (tier === null) return null;
  const level = tier;
  const numeric = !direct && value !== undefined && Number.isFinite(value);
  const pct = numeric ? Math.max(0, Math.min(1, value)) : null;
  const pct100 = pct !== null ? Math.round(pct * 100) : null;
  const resolvedLabel = label ?? D.estimatedProbability;
  const color = TIER_COLOR[level];
  const trackColor =
    level === 0
      ? 'var(--aui-subtle, rgba(0, 0, 0, 0.06))'
      : `color-mix(in srgb, ${color} 18%, transparent)`;

  return (
    <>
      <style href="o-meters-confidence" precedence="default">
        {confidenceCss}
      </style>
      <span
        title={D.advisory}
        data-ai-component="confidence-bar"
        data-confidence={pct ?? undefined}
        data-confidence-signal={level}
        className={className ? `o-mcf ${className}` : 'o-mcf'}
      >
        {resolvedLabel ? <span className="o-mcf__label">{resolvedLabel}</span> : null}
        {numeric ? (
          <span className="o-mcf__track" style={{ background: trackColor }}>
            <span className="o-mcf__fill" style={{ background: color, width: `${pct100}%` }} />
          </span>
        ) : (
          <span aria-hidden className="o-mcf__cells">
            {[1, 2, 3, 4].map((cell) => (
              <span
                key={cell}
                className="o-mcf__cell"
                style={{ background: cell <= level ? color : 'var(--aui-subtle, rgba(0, 0, 0, 0.06))' }}
              />
            ))}
          </span>
        )}
        {!hidePercent && pct100 !== null && (
          <span className="o-mcf__pct" style={{ color }}>
            {pct100}%
          </span>
        )}
      </span>
    </>
  );
}

const confidenceCss = /* css */ `
.o-mcf {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  user-select: none;
  color: var(--aui-muted, rgba(0, 0, 0, 0.61));
}
.o-mcf__label {
  flex: none;
  font-size: 11px;
  line-height: 14px;
}
.o-mcf__track {
  position: relative;
  display: inline-block;
  flex: none;
  width: 56px;
  height: 4px;
  border-radius: 999px;
  overflow: hidden;
}
.o-mcf__fill {
  position: absolute;
  inset-block: 0;
  inset-inline-start: 0;
  border-radius: inherit;
}
.o-mcf__cells {
  display: flex;
  flex: none;
  align-items: center;
  gap: 2px;
}
.o-mcf__cell {
  width: 10px;
  height: 4px;
  border-radius: 2px;
}
.o-mcf__pct {
  flex: none;
  font-family: var(--aui-font-mono, ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace);
  font-size: 11px;
  line-height: 14px;
  font-variant-numeric: tabular-nums;
}
@media (prefers-reduced-motion: reduce) {
  .o-mcf { transition: none; }
}
`;

/* ---------- ProportionBar ---------- */

export interface ProportionBarSegment {
  /** 唯一标识 */
  key: string;
  /** 段名（图例） */
  label: ReactNode;
  /** 数值（正数；0 段不画） */
  value: number;
}

export interface ProportionBarProps {
  segments: ProportionBarSegment[];
  /** 总量（分母；缺省 = 各段合计。大于合计时余量以斜纹呈现） */
  total?: number;
  /** 数值格式化（图例用；缺省 toLocaleString，与旧件缺省一致） */
  formatValue?: (value: number) => string;
  /** 是否渲染图例网格（默认 true） */
  legend?: boolean;
  /** 图例列数（默认 2） */
  legendColumns?: 1 | 2 | 3;
  /** 总量为 0 时的空态槽位（调用方传本地化节点；缺省渲染 null） */
  empty?: ReactNode;
  /** 图表结论（role=img 的 aria-label） */
  ariaLabel?: string;
}

/** 分段色序（aui token：序列顺序即色序；超 5 段循环复用，与旧件 index % length 同口径） */
const AUI_SERIES_COLORS: readonly string[] = [
  'var(--aui-blue, #0190fe)',
  'var(--aui-purple, #a651f0)',
  'var(--aui-teal, #13b3a0)',
  'var(--aui-amber, #e8b000)',
  'var(--aui-green, #5fc88a)',
];

/** 占比：0.425 → 42.5%（1 位小数封顶，与 @/lib/format formatPercent 缺省同口径） */
const formatPercent1 = (ratio: number) =>
  new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 1 }).format(ratio);

const LEGEND_COLS: Record<number, string> = {
  1: 'minmax(0, 1fr)',
  2: 'repeat(2, minmax(0, 1fr))',
  3: 'repeat(3, minmax(0, 1fr))',
};

export function ProportionBar({
  segments,
  total,
  formatValue = (value) => value.toLocaleString(),
  legend = true,
  legendColumns = 2,
  empty,
  ariaLabel,
}: ProportionBarProps) {
  const sum = segments.reduce((acc, segment) => acc + segment.value, 0);
  const denom = total ?? sum;
  if (denom <= 0) return <>{empty ?? null}</>;
  const filled = segments.map((segment, index) => ({
    ...segment,
    color: AUI_SERIES_COLORS[index % AUI_SERIES_COLORS.length],
    pct: Math.max(segment.value / denom, 0),
  }));
  const remainderPct = Math.min(Math.max(1 - filled.reduce((acc, s) => acc + s.pct, 0), 0), 1);

  return (
    <>
      <style href="o-meters-proportion" precedence="default">
        {proportionCss}
      </style>
      <div
        data-slot="proportion-bar"
        className="o-mtb"
        role={ariaLabel ? 'img' : undefined}
        aria-label={ariaLabel}
      >
        <div aria-hidden className="o-mtb__bar">
          {filled.map((segment) =>
            segment.pct > 0 ? (
              <div
                key={segment.key}
                className="o-mtb__seg"
                style={{ width: `${segment.pct * 100}%`, background: segment.color }}
              />
            ) : null,
          )}
          {remainderPct > 0 && <div className="o-mtb__rest" />}
        </div>
        {legend && (
          <div
            className="o-mtb__legend"
            style={{ gridTemplateColumns: LEGEND_COLS[legendColumns] ?? LEGEND_COLS[2] } as CSSProperties}
          >
            {filled.map((segment) => (
              <div key={segment.key} className="o-mtb__item">
                <span aria-hidden className="o-mtb__dot" style={{ background: segment.color }} />
                <span className="o-mtb__label" title={typeof segment.label === 'string' ? segment.label : undefined}>
                  {segment.label}
                </span>
                {segment.value > 0 && (
                  <span className="o-mtb__value">{formatValue(segment.value)}</span>
                )}
                <span className="o-mtb__pct">{formatPercent1(segment.pct)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

const proportionCss = /* css */ `
.o-mtb {
  width: 100%;
}
.o-mtb__bar {
  display: flex;
  width: 100%;
  height: 10px;
  margin-bottom: 10px;
  overflow: hidden;
  border-radius: 999px;
  background: color-mix(in srgb, var(--aui-subtle, rgba(0, 0, 0, 0.06)) 60%, transparent);
}
.o-mtb__seg {
  height: 100%;
}
.o-mtb__rest {
  flex: 1;
  height: 100%;
  background-image: repeating-linear-gradient(
    45deg,
    var(--aui-border, rgba(0, 0, 0, 0.1)) 0 1px,
    transparent 1px 4px
  );
}
.o-mtb__legend {
  display: grid;
  align-items: center;
  column-gap: 16px;
  row-gap: 6px;
}
.o-mtb__item {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 6px;
}
.o-mtb__dot {
  flex: none;
  width: 8px;
  height: 8px;
  border-radius: 2px;
}
.o-mtb__label {
  min-width: 0;
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
  line-height: 16px;
  font-weight: 500;
  color: var(--aui-ink, rgba(0, 0, 0, 0.88));
}
.o-mtb__value {
  flex: none;
  font-family: var(--aui-font-mono, ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace);
  font-size: 12px;
  line-height: 16px;
  font-variant-numeric: tabular-nums;
  color: var(--aui-ink, rgba(0, 0, 0, 0.88));
}
.o-mtb__pct {
  flex: none;
  min-width: 36px;
  text-align: end;
  font-size: 12px;
  line-height: 16px;
  font-variant-numeric: tabular-nums;
  color: var(--aui-muted, rgba(0, 0, 0, 0.61));
}
:where(.dark, [data-theme='dark']) .o-mtb__rest {
  background-image: repeating-linear-gradient(
    45deg,
    var(--aui-border, rgba(255, 255, 255, 0.12)) 0 1px,
    transparent 1px 4px
  );
}
`;
