import {
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
  type ComponentProps,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";
import { formatCompact, formatCurrency, formatPercent } from "@/components/moxhub/formatters";

/* ────────────────────────────── CostFigure ────────────────────────────── */

/** 成本 / 占用语义等级（与 ContextUsage 共用词表） */
export type CostLevel = "neutral" | "warning" | "danger";

/** 成本视觉色（复用 Chip tone 词表；不新增局部色板） */
export type CostTone =
  | "default"
  | "info"
  | "success"
  | "warning"
  | "danger";

export interface CostThresholds {
  /** amount ≥ warning 进入 warning 档 */
  warning: number;
  /** amount ≥ danger 进入 danger 档 */
  danger: number;
}

/** 金额阈值 → 语义等级（纯函数，导出供测试 / 消费方复用） */
export function costLevelFromAmount(
  amount: number | null | undefined,
  options: {
    thresholds?: CostThresholds;
    limit?: number | null;
    level?: CostLevel;
  } = {},
): CostLevel {
  if (options.level) return options.level;
  const value =
    amount != null && Number.isFinite(amount) ? (amount as number) : null;
  if (value === null) return "neutral";
  if (
    options.limit != null &&
    Number.isFinite(options.limit) &&
    value > options.limit
  ) {
    return "danger";
  }
  const thresholds = options.thresholds;
  if (thresholds) {
    if (value >= thresholds.danger) return "danger";
    if (value >= thresholds.warning) return "warning";
  }
  return "neutral";
}

const COST_LEVEL_TONE: Record<CostLevel, CostTone> = {
  neutral: "default",
  warning: "warning",
  danger: "danger",
};

const COST_TONE_CLASS: Record<CostTone, string> = {
  default: "",
  info: "text-accent-blue",
  success: "text-accent-green",
  warning: "text-accent-yellow",
  danger: "text-accent-red",
};

/** 运行态数字滚动时长（与旧件一致，240ms 预算） */
const ROLL_DURATION_MS = 240;
/** 里程表位数轴：0-9 加一个尾随 0，供 9→0 上滚时无缝过渡 */
const ROLL_DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0] as const;
const REDUCE_QUERY = "(prefers-reduced-motion: reduce)";

type MediaQueryLike = Pick<
  MediaQueryList,
  "matches" | "addEventListener" | "removeEventListener"
>;

function matchReduceQuery(): MediaQueryLike | null {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function")
    return null;
  return window.matchMedia(REDUCE_QUERY);
}

function subscribePrefersReducedMotion(onChange: () => void): () => void {
  const mql = matchReduceQuery();
  if (!mql) return () => {};
  mql.addEventListener("change", onChange);
  return () => mql.removeEventListener("change", onChange);
}

function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribePrefersReducedMotion,
    () => matchReduceQuery()?.matches ?? false,
    () => false,
  );
}

const COST_FIGURE_STYLE = `
@keyframes ordo-cost-figure-sweep {
  0% { transform: translateX(-160%); }
  12% { transform: translateX(260%); }
  100% { transform: translateX(260%); }
}
.ordo-cost-roll { display: inline-flex; white-space: pre; line-height: 1.1; }
.ordo-cost-roll-col { display: inline-block; height: 1.1em; overflow: hidden; }
.ordo-cost-roll-stack { display: flex; flex-direction: column; will-change: transform; }
.ordo-cost-roll-cell, .ordo-cost-roll-char { display: block; height: 1.1em; }
.ordo-cost-shine-band { animation: ordo-cost-figure-sweep 2s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) {
  .ordo-cost-shine-band { animation: none !important; opacity: 0 !important; }
}
`;

type RollPart =
  | { kind: "digit"; key: string; digit: number }
  | { kind: "char"; key: string; char: string };

function splitRollParts(text: string): RollPart[] {
  const reversed: RollPart[] = [];
  let digitIndex = 0;
  let charIndex = 0;
  for (const char of Array.from(text).reverse()) {
    if (char >= "0" && char <= "9") {
      reversed.push({
        kind: "digit",
        key: `d${digitIndex++}`,
        digit: char.charCodeAt(0) - 48,
      });
    } else {
      reversed.push({ kind: "char", key: `s${charIndex++}`, char });
    }
  }
  return reversed.reverse();
}

const mod10 = (n: number) => ((n % 10) + 10) % 10;
const easeOutQuart = (t: number) => 1 - Math.pow(1 - t, 4);
const place = (el: HTMLElement, pos: number) => {
  el.style.transform = `translateY(${(-mod10(pos) / 11) * 100}%)`;
};

interface RollingTextProps {
  text: string;
  value: number;
  active: boolean;
}

/** odometer 式数字滚动：只动 transform，sr-only 承载稳定终值。 */
function RollingText({ text, value, active }: RollingTextProps) {
  const parts = useMemo(() => splitRollParts(text), [text]);
  const rollsRef = useRef(
    new Map<string, { pos: number; from: number; to: number }>(),
  );
  const stacksRef = useRef(new Map<string, HTMLElement>());
  const prevValueRef = useRef<number | null>(null);

  useEffect(() => {
    if (!active) {
      rollsRef.current.clear();
      prevValueRef.current = null;
      return;
    }
    const prev = prevValueRef.current;
    prevValueRef.current = value;
    if (prev === null) return;

    const upward = value >= prev;
    const keys = new Set<string>();
    for (const part of parts) {
      if (part.kind !== "digit") continue;
      keys.add(part.key);
      const roll = rollsRef.current.get(part.key);
      if (!roll) {
        const fresh = { pos: part.digit, from: part.digit, to: part.digit };
        rollsRef.current.set(part.key, fresh);
        const el = stacksRef.current.get(part.key);
        if (el) place(el, fresh.pos);
        continue;
      }
      const delta = upward
        ? mod10(part.digit - roll.pos)
        : -mod10(roll.pos - part.digit);
      roll.from = roll.pos;
      roll.to = roll.pos + delta;
    }
    for (const key of [...rollsRef.current.keys()]) {
      if (!keys.has(key)) rollsRef.current.delete(key);
    }

    const apply = () => {
      for (const [key, roll] of rollsRef.current) {
        const el = stacksRef.current.get(key);
        if (el) place(el, roll.pos);
      }
    };
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - t0) / ROLL_DURATION_MS);
      const eased = easeOutQuart(t);
      for (const roll of rollsRef.current.values()) {
        roll.pos = roll.from + (roll.to - roll.from) * eased;
      }
      apply();
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [parts, value, active]);

  if (!active) return <span>{text}</span>;

  return (
    <span className="relative">
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" data-slot="cost-figure-roll" className="ordo-cost-roll">
        {parts.map((part) =>
          part.kind === "digit" ? (
            <span key={part.key} className="ordo-cost-roll-col">
              <span
                className="ordo-cost-roll-stack"
                ref={(el) => {
                  if (!el) return;
                  stacksRef.current.set(part.key, el);
                  place(el, rollsRef.current.get(part.key)?.pos ?? part.digit);
                  return () => {
                    if (stacksRef.current.get(part.key) === el) {
                      stacksRef.current.delete(part.key);
                    }
                  };
                }}
              >
                {ROLL_DIGITS.map((n, i) => (
                  <span key={i} className="ordo-cost-roll-cell">
                    {n}
                  </span>
                ))}
              </span>
            </span>
          ) : (
            <span key={part.key} className="ordo-cost-roll-char">
              {part.char}
            </span>
          ),
        )}
      </span>
    </span>
  );
}

export interface CostFigureProps extends ComponentProps<"span"> {
  /** 金额；null / undefined / 非有限数 = 无数据 */
  amount?: number | null;
  /** token 数；null / undefined / 非有限数 = 无数据 */
  tokens?: number | null;
  /** ISO 4217 币种码，默认 USD */
  currency?: string;
  /** 运行中：微光扫过；`animation="roll"` 时叠加里程表数字滚动 */
  running?: boolean;
  /** 字阶档：xs=text-2xs / sm=text-xs（默认）/ md=text-sm */
  size?: "xs" | "sm" | "md";
  emptyLabel?: string;
  /** 语义等级覆盖；优先于 thresholds / limit */
  level?: CostLevel;
  /** 按 amount 折算等级（amount 是货币主单位） */
  thresholds?: CostThresholds;
  /** amount 硬上限；超限 → danger + over-limit 标记，不截断数值 */
  limit?: number | null;
  /** 视觉色；不传时由 level 推导 */
  tone?: CostTone;
  /** 运行态动效：shine=微光（默认）/ roll=微光 + 里程表 */
  animation?: "shine" | "roll";
  /** 金额格式化逃生门（缺省 formatCurrency） */
  formatAmount?: (amount: number) => ReactNode;
  /** token 格式化逃生门（缺省 formatCompact） */
  formatTokens?: (tokens: number) => ReactNode;
  /** 超预算文案；默认「超预算」 */
  overLimitLabel?: string;
}

const COST_SIZE_CLASS = {
  xs: "text-2xs",
  sm: "text-xs",
  md: "text-sm",
} as const;

/**
 * CostFigure —— [AI] 成本一等公民承载件：金额与 token 双轨并显。
 *
 * 原始数值是主数据；`thresholds` / `limit` 只做展示层折算，`level` 可接管。
 * 缺值渲染「—」，不渲染 0、不整件消失。running 时 `aria-live="polite"`；
 * `animation="roll"` 保留旧件里程表（240ms），reduced-motion 下直出终值。
 */
export function CostFigure({
  amount,
  tokens,
  currency = "USD",
  running = false,
  size = "sm",
  emptyLabel = "—",
  level,
  thresholds,
  limit,
  tone,
  animation = "shine",
  formatAmount,
  formatTokens,
  overLimitLabel = "超预算",
  className,
  ...props
}: CostFigureProps) {
  const reduceMotion = usePrefersReducedMotion();
  const hasAmount = amount != null && Number.isFinite(amount);
  const hasTokens = tokens != null && Number.isFinite(tokens);
  const resolvedLevel = costLevelFromAmount(amount, {
    thresholds,
    limit,
    level,
  });
  const overLimit =
    limit != null && Number.isFinite(limit) && hasAmount && (amount as number) > limit;
  const resolvedTone = tone ?? COST_LEVEL_TONE[resolvedLevel];
  const animate = running && (hasAmount || hasTokens) && !reduceMotion;
  const roll = animate && animation === "roll";
  const amountText = hasAmount
    ? formatAmount
      ? formatAmount(amount as number)
      : formatCurrency(amount as number, currency, emptyLabel)
    : null;
  const tokensText = hasTokens
    ? formatTokens
      ? formatTokens(tokens as number)
      : formatCompact(tokens as number, emptyLabel)
    : null;
  // 里程表只能滚动纯文本；自定义 formatter 返回节点时退回静态直出。
  const rollAmount = roll && typeof amountText === "string";
  const rollTokens = roll && typeof tokensText === "string";

  return (
    <>
      <style href="ordo-cost-figure" precedence="default">
        {COST_FIGURE_STYLE}
      </style>
      <span
        data-slot="cost-figure"
        data-ai-component="cost-figure"
        data-running={running ? "true" : undefined}
        data-level={resolvedLevel}
        data-tone={resolvedTone}
        data-over-limit={overLimit ? "true" : undefined}
        aria-busy={running || undefined}
        aria-live={running ? "polite" : undefined}
        aria-atomic={running ? true : undefined}
        className={cn(
          "relative inline-flex max-w-full items-center gap-1 font-mono tabular-nums",
          COST_SIZE_CLASS[size],
          COST_TONE_CLASS[resolvedTone],
          animate && "overflow-hidden",
          className,
        )}
        {...props}
      >
        {hasAmount ? (
          rollAmount ? (
            <RollingText text={amountText} value={amount as number} active />
          ) : (
            <span>{amountText}</span>
          )
        ) : null}
        {hasAmount && hasTokens ? (
          <span aria-hidden="true" className="opacity-50">
            ·
          </span>
        ) : null}
        {hasTokens ? (
          rollTokens ? (
            <RollingText text={tokensText} value={tokens as number} active />
          ) : (
            <span>{tokensText}</span>
          )
        ) : null}
        {!hasAmount && !hasTokens ? (
          <span data-slot="cost-figure-empty">{emptyLabel}</span>
        ) : null}
        {overLimit ? (
          <span
            data-slot="cost-figure-over-limit"
            className="shrink-0 rounded-sm bg-accent-red-light px-1 text-2xs font-medium text-accent-red"
          >
            {overLimitLabel}
          </span>
        ) : null}
        {animate ? (
          <span
            aria-hidden="true"
            data-slot="cost-figure-shine"
            className="ordo-cost-shine-band pointer-events-none absolute inset-y-0 start-0 w-1/2 bg-gradient-to-r from-transparent via-current to-transparent opacity-20"
          />
        ) : null}
      </span>
    </>
  );
}

/* ───────────────────────────── ConfidenceBar ───────────────────────────── */

export type ConfidenceSignal = 0 | 1 | 2 | 3;

/**
 * 数值置信度 → 档位：≥0.85 强 / ≥0.60 良 / ≥0.30 弱 / 其余无信号。
 * 与旧 ai-verdict-pill 同口径（集中定义，勿在别处重复换算）。
 */
export const CONFIDENCE_SIGNAL_THRESHOLDS = {
  strong: 0.85,
  fair: 0.6,
  weak: 0.3,
} as const;

export interface ConfidenceThresholds {
  strong?: number;
  fair?: number;
  weak?: number;
}

export function normalizeConfidenceSignal(input: unknown): ConfidenceSignal {
  const n = Number(input);
  if (!Number.isFinite(n)) return 0;
  return Math.min(3, Math.max(0, Math.round(n))) as ConfidenceSignal;
}

export function confidenceToSignal(
  value: number | null | undefined,
  thresholds: ConfidenceThresholds = CONFIDENCE_SIGNAL_THRESHOLDS,
): ConfidenceSignal | null {
  if (value === null || value === undefined) return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return 0;
  const strong = thresholds.strong ?? CONFIDENCE_SIGNAL_THRESHOLDS.strong;
  const fair = thresholds.fair ?? CONFIDENCE_SIGNAL_THRESHOLDS.fair;
  const weak = thresholds.weak ?? CONFIDENCE_SIGNAL_THRESHOLDS.weak;
  if (n >= strong) return 3;
  if (n >= fair) return 2;
  if (n >= weak) return 1;
  return 0;
}

const TIER_TRACK: Record<ConfidenceSignal, string> = {
  0: "bg-muted",
  1: "bg-accent-yellow-light",
  2: "bg-accent-blue-light",
  3: "bg-accent-green-light",
};

const TIER_FILL: Record<ConfidenceSignal, string> = {
  0: "bg-muted-foreground/60",
  1: "bg-accent-yellow",
  2: "bg-accent-blue",
  3: "bg-accent-green",
};

const TIER_TEXT: Record<ConfidenceSignal, string> = {
  0: "text-content-text-muted",
  1: "text-accent-yellow",
  2: "text-accent-blue",
  3: "text-accent-green",
};

export interface ConfidenceBarLabels {
  advisory: string;
  estimatedProbability: string;
  /** 四档信号的读屏文字（0=无 / 1=弱 / 2=良 / 3=强） */
  signalLabels: readonly [string, string, string, string];
}

export const CONFIDENCE_BAR_DEFAULT_LABELS: ConfidenceBarLabels = {
  advisory: "AI 快速判断 · 仅辅助参考，不改变判定权",
  estimatedProbability: "AI 预估",
  signalLabels: ["无信号", "弱", "良", "强"],
};

export type ConfidenceValueScale = "ratio" | "percent";

export interface ConfidenceBarProps {
  /** 概率；0–1（默认）或 0–100（valueScale="percent"） */
  value?: number;
  /** value 的口径；默认 ratio（0–1），显式 percent 接受 0–100 */
  valueScale?: ConfidenceValueScale;
  /** 四档信号直传（0=无 / 1=弱 / 2=良 / 3=强）；与 value 同传时 level 优先 */
  level?: ConfidenceSignal | null;
  /** @deprecated 旧别名，等价于 level */
  signal?: ConfidenceSignal | null;
  /** 覆盖默认阈值（ratio 口径） */
  thresholds?: ConfidenceThresholds;
  /** 左侧标签；缺省「AI 预估」 */
  label?: string;
  /** 隐藏右侧百分比（仅数值态有效） */
  hidePercent?: boolean;
  className?: string;
  labels?: Partial<ConfidenceBarLabels>;
}

/**
 * ConfidenceBar —— [AI] 概率条：数值态（细条 + 百分比）或四档信号计（四格）。
 * 档位色：无=灰 · 弱=黄 · 良=蓝 · 强=绿；档位不只靠颜色，信号计用格数表达。
 */
export function ConfidenceBar({
  value,
  valueScale = "ratio",
  level,
  signal,
  thresholds,
  label,
  hidePercent,
  className,
  labels,
}: ConfidenceBarProps) {
  const text: ConfidenceBarLabels = {
    ...CONFIDENCE_BAR_DEFAULT_LABELS,
    ...labels,
    signalLabels:
      labels?.signalLabels ?? CONFIDENCE_BAR_DEFAULT_LABELS.signalLabels,
  };
  const directSignal = level !== null && level !== undefined ? level : signal;
  const direct = directSignal !== null && directSignal !== undefined;
  const hasValue = !direct && value !== undefined;
  const ratio =
    hasValue && Number.isFinite(value)
      ? valueScale === "percent"
        ? (value as number) / 100
        : (value as number)
      : null;
  // 非有限数值与旧件同口径：防御性归一到「无信号」档，不整件消失。
  const tier: ConfidenceSignal | null = direct
    ? normalizeConfidenceSignal(directSignal)
    : hasValue
      ? confidenceToSignal(ratio ?? Number(value), thresholds)
      : null;
  if (tier === null) return null;

  const clamped = ratio !== null ? Math.max(0, Math.min(1, ratio)) : null;
  const percent = clamped !== null ? Math.round(clamped * 100) : null;
  const resolvedLabel = label ?? text.estimatedProbability;

  return (
    <span
      title={text.advisory}
      data-slot="confidence-bar"
      data-ai-component="confidence-bar"
      data-confidence={clamped ?? undefined}
      data-confidence-scale={valueScale}
      data-confidence-signal={tier}
      className={cn("inline-flex items-center gap-1.5 select-none", className)}
    >
      {resolvedLabel ? (
        <span className="shrink-0 text-xs text-content-text-muted">
          {resolvedLabel}
        </span>
      ) : null}
      {percent !== null ? (
        <span
          role="meter"
          aria-label={resolvedLabel}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          aria-valuetext={`${percent}%`}
          className={cn(
            "relative inline-block h-1 w-14 shrink-0 overflow-hidden rounded-full",
            TIER_TRACK[tier],
          )}
        >
          <span
            className={cn(
              "absolute inset-y-0 start-0 rounded-full",
              TIER_FILL[tier],
            )}
            style={{ width: `${percent}%` }}
          />
        </span>
      ) : (
        <span
          role="meter"
          aria-label={resolvedLabel}
          aria-valuemin={0}
          aria-valuemax={3}
          aria-valuenow={tier}
          aria-valuetext={text.signalLabels[tier]}
          className="flex shrink-0 items-center gap-0.5"
        >
          {([1, 2, 3, 4] as const).map((cell) => (
            <span
              key={cell}
              aria-hidden="true"
              className={cn(
                "h-1 w-2.5 rounded-xs",
                cell <= tier ? TIER_FILL[tier] : "bg-muted",
              )}
            />
          ))}
          <span className="sr-only">{text.signalLabels[tier]}</span>
        </span>
      )}
      {!hidePercent && percent !== null ? (
        <span
          className={cn(
            "shrink-0 font-mono text-2xs tabular-nums",
            TIER_TEXT[tier],
          )}
        >
          {percent}%
        </span>
      ) : null}
    </span>
  );
}

/* ───────────────────────────── ContextUsage ───────────────────────────── */

export type ContextUsageLevel = "neutral" | "warning" | "danger";

/** 占用 <70% 中性；70%-90% warning；>90% danger */
export const CONTEXT_USAGE_WARNING_THRESHOLD = 0.7;
export const CONTEXT_USAGE_DANGER_THRESHOLD = 0.9;

export const CONTEXT_USAGE_CELLS = 24;
export const CONTEXT_USAGE_CELLS_COMPACT = 12;

export type ContextTone =
  | "neutral"
  | "blue"
  | "green"
  | "yellow"
  | "orange"
  | "purple"
  | "red";

export interface ContextSegment {
  /** 分区标识：system / tools / memory / history / files（free 由组件派生） */
  key: string;
  label: string;
  /** 该分区 token 数（负数 / NaN / Infinity 归一为 0） */
  tokens: number;
  tone?: ContextTone;
}

export interface ContextUsageLabels {
  used: string;
  overLimit: string;
  free: string;
  conclusionFree: (limit: string) => string;
  conclusionOver: (percent: string, top: string) => string;
  conclusionUsed: (percent: string, top: string) => string;
}

const CONTEXT_USAGE_DEFAULT_LABELS: ContextUsageLabels = {
  used: "已用",
  overLimit: "· 已超限",
  free: "剩余空间",
  conclusionFree: (limit) => `上下文全部空闲（0 / ${limit} tokens）`,
  conclusionOver: (percent, top) =>
    `上下文已满（${percent}），内容已超出窗口，${top}占最多`,
  conclusionUsed: (percent, top) => `上下文已用 ${percent}，${top}占最多`,
};

const CELL_TONE_CLASS: Record<ContextTone, string> = {
  neutral: "bg-muted-foreground/50",
  blue: "bg-accent-blue",
  green: "bg-accent-green",
  yellow: "bg-accent-yellow",
  orange: "bg-accent-orange",
  purple: "bg-accent-purple",
  red: "bg-accent-red",
};

const TONE_BY_KEY: Record<string, ContextTone> = {
  system: "neutral",
  tools: "blue",
  memory: "purple",
  history: "green",
  files: "orange",
};

const FALLBACK_TONES: ContextTone[] = ["blue", "green", "yellow", "orange", "purple"];

export type ContextThresholds = Partial<{
  warning: number;
  danger: number;
}>;

/**
 * 占用比 → 阈值档：默认 <70% neutral / 70–90%（含端点）warning / >90% danger。
 * 纯函数，导出供测试与消费方复用。
 */
export function contextUsageLevel(
  usedFraction: number,
  thresholds: ContextThresholds = {},
): ContextUsageLevel {
  const danger = thresholds.danger ?? CONTEXT_USAGE_DANGER_THRESHOLD;
  const warning = thresholds.warning ?? CONTEXT_USAGE_WARNING_THRESHOLD;
  if (usedFraction > danger) return "danger";
  if (usedFraction >= warning) return "warning";
  return "neutral";
}

export interface ContextAllocatedSegment {
  key: string;
  label: string;
  /** 归一后的 token 数（超限时等比收缩过） */
  tokens: number;
  /** 分到的格数（0 = 低于半格，不占格但计入已用量） */
  cells: number;
  tone: ContextTone;
}

export interface ContextAllocation {
  filled: ContextAllocatedSegment[];
  freeCells: number;
  usedTokens: number;
  freeTokens: number;
  /** 0..1（超限时恰为 1） */
  usedFraction: number;
  overLimit: boolean;
}

/**
 * 上下文格场分配：总格数固定，分区按 token 占比分配整格；取整余量在超限时
 * 按小数部分从大到小补满，未超限时留作 free 虚框。低于半格的分区不占格，
 * token 仍计入已用量（诚实不丢数）。
 */
export function allocateContextSegments(
  segments: ContextSegment[],
  limit: number,
  cellCount: number = CONTEXT_USAGE_CELLS,
): ContextAllocation {
  const safeLimit = Number.isFinite(limit) && limit > 0 ? limit : 0;
  const cells = Math.max(1, Math.round(cellCount));
  if (safeLimit <= 0) {
    return {
      filled: [],
      freeCells: cells,
      usedTokens: 0,
      freeTokens: 0,
      usedFraction: 0,
      overLimit: false,
    };
  }
  const normalized = segments.map((segment, index) => {
    const tokens =
      Number.isFinite(segment.tokens) && segment.tokens > 0
        ? segment.tokens
        : 0;
    return {
      ...segment,
      tokens,
      tone:
        segment.tone ??
        TONE_BY_KEY[segment.key] ??
        FALLBACK_TONES[index % FALLBACK_TONES.length],
    };
  });
  const total = normalized.reduce((sum, segment) => sum + segment.tokens, 0);
  const overLimit = total > safeLimit;
  const scale = overLimit && total > 0 ? safeLimit / total : 1;
  const cellValue = safeLimit / cells;
  const raw = normalized.map(
    (segment) => (segment.tokens * scale) / cellValue,
  );
  const base = raw.map((value) => Math.floor(value + 1e-9));
  let allocated = base.reduce((sum, value) => sum + value, 0);

  if (overLimit) {
    // 超限时把取整余量补给小数部分最大的分区，恰好铺满（保持相对占比）
    const remainder = cells - allocated;
    const order = raw
      .map((value, index) => ({ index, fraction: value - Math.floor(value) }))
      .sort((a, b) => b.fraction - a.fraction);
    for (let i = 0; i < remainder && order.length > 0; i += 1) {
      base[order[i % order.length].index] += 1;
      allocated += 1;
    }
  }

  const filled = normalized.map((segment, index) => ({
    key: segment.key,
    label: segment.label,
    tokens: segment.tokens,
    cells: base[index],
    tone: segment.tone,
  }));
  const usedTokens = overLimit ? safeLimit : total;
  const freeCells = Math.max(0, cells - allocated);

  return {
    filled,
    freeCells,
    usedTokens,
    freeTokens: Math.max(0, safeLimit - usedTokens),
    usedFraction: safeLimit > 0 ? Math.min(1, usedTokens / safeLimit) : 0,
    overLimit,
  };
}

export interface ContextUsageFormatters {
  tokens?: (tokens: number) => string;
  percent?: (ratio: number) => string;
}

export interface ContextUsageProps extends ComponentProps<"div"> {
  segments: ContextSegment[];
  /** 上下文窗口总量（token）；非有限数或 ≤0 时整件不渲染 */
  limit: number;
  /** 紧凑档：格数减半、隐藏汇总行 */
  compact?: boolean;
  /** 点分区回调；提供时分区块渲染为 button，容器 role 改 group */
  onSegmentClick?: (key: string) => void;
  labels?: Partial<ContextUsageLabels>;
  /** 语义覆盖；优先于 thresholds */
  level?: ContextUsageLevel;
  /** 覆盖默认阈值（0–1 比值） */
  thresholds?: ContextThresholds;
  /** 格式化逃生门 */
  formatters?: ContextUsageFormatters;
  /** 流式 / 运行中播报占用变化（默认关闭） */
  live?: boolean;
}

/**
 * ContextUsage —— [AI] 模型上下文占用格场：分区按占比填充，尾部虚框为剩余空间。
 * 阈值色只落在汇总读数上（默认 <70% 中性 / 70-90% warning / >90% danger），
 * `level` 可接管；`live` 时根节点 aria-live。
 */
export function ContextUsage({
  segments,
  limit,
  compact = false,
  onSegmentClick,
  labels,
  level,
  thresholds,
  formatters,
  live = false,
  className,
  ...props
}: ContextUsageProps) {
  if (!Number.isFinite(limit) || limit <= 0) return null;
  const text: ContextUsageLabels = {
    ...CONTEXT_USAGE_DEFAULT_LABELS,
    ...labels,
  };
  const formatTokens =
    formatters?.tokens ?? ((value: number) => formatCompact(value));
  const formatPercentText =
    formatters?.percent ??
    ((ratio: number) => formatPercent(ratio, { maximumFractionDigits: 1 }));
  const cellCount = compact
    ? CONTEXT_USAGE_CELLS_COMPACT
    : CONTEXT_USAGE_CELLS;
  const allocation = allocateContextSegments(segments, limit, cellCount);
  const resolvedLevel: ContextUsageLevel =
    level ?? contextUsageLevel(allocation.usedFraction, thresholds);
  const percentText = formatPercentText(allocation.usedFraction);
  const top = allocation.filled
    .slice()
    .sort((a, b) => b.tokens - a.tokens)[0];
  const conclusion =
    allocation.usedTokens === 0
      ? text.conclusionFree(formatTokens(limit))
      : allocation.overLimit
        ? text.conclusionOver(percentText, top?.label ?? "")
        : text.conclusionUsed(percentText, top?.label ?? "");

  return (
    <div
      data-slot="context-usage"
      data-ai-component="context-usage"
      data-usage-level={resolvedLevel}
      data-over-limit={allocation.overLimit ? "true" : undefined}
      role={onSegmentClick ? "group" : "img"}
      aria-label={conclusion}
      aria-live={live ? "polite" : undefined}
      aria-atomic={live ? true : undefined}
      className={cn("flex min-w-0 flex-col gap-1.5", className)}
      {...props}
    >
      <div className="flex min-w-0 items-center gap-1 overflow-x-auto">
        {allocation.filled.map((segment) => {
          if (segment.cells === 0) return null;
          const cells = Array.from({ length: segment.cells }, (_, index) => (
            <span
              key={index}
              title={`${segment.label} · ${formatTokens(segment.tokens)} tokens`}
              className={cn(
                "h-2 w-1.5 shrink-0 rounded-xs",
                CELL_TONE_CLASS[segment.tone],
              )}
            />
          ));
          return onSegmentClick ? (
            <button
              key={segment.key}
              type="button"
              aria-label={`${segment.label} ${formatTokens(segment.tokens)} tokens`}
              onClick={() => onSegmentClick(segment.key)}
              className="flex shrink-0 gap-0.5 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
            >
              {cells}
            </button>
          ) : (
            <span key={segment.key} className="flex shrink-0 gap-0.5">
              {cells}
            </span>
          );
        })}
        {Array.from({ length: allocation.freeCells }, (_, index) => (
          <span
            key={`free-${index}`}
            title={text.free}
            className="h-2 w-1.5 shrink-0 rounded-xs border border-dashed border-border"
          />
        ))}
      </div>
      {!compact ? (
        <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 text-2xs text-content-text-muted">
          <span className="tabular-nums">
            {text.used} {formatTokens(allocation.usedTokens)} /{" "}
            {formatTokens(limit)}
          </span>
          <span
            className={cn(
              "font-medium tabular-nums",
              resolvedLevel === "danger" && "text-accent-red",
              resolvedLevel === "warning" && "text-accent-yellow",
              resolvedLevel === "neutral" && "text-content-text-secondary",
            )}
          >
            {percentText}
          </span>
          {allocation.overLimit ? (
            <span className="text-accent-red">{text.overLimit}</span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
