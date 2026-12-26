/**
 * CostFigure 适配器（affectui 批 5B 换芯，2026-12-26）：旧 @mox-hub/patterns cost-figure 实现
 * 原样收编入主仓（shared/components），仅换两处依赖：
 * - 格式化：@mox-hub/ui/format 的 formatCurrency / formatCompact → @/lib/format 同名函数
 *   （两实现同源同口径：currency 默认 USD 两位小数、compact 大数缩写 1 位小数）；
 * - className 合并：@mox-hub/ui 的 cn → @/lib/utils 的 cn。
 * aui 无对应内联金额件（aui stat-card 是整卡，不收行内 span 场景）——不硬造，保留原实现：
 * 240ms 数字滚动（RollingText 列式滚动）+ running 微光扫过 + reduced-motion 降级 +
 * 无数据显「—」诚实降级（§22.2）契约逐字保留；data-slot="cost-figure"、
 * data-ai-component="cost-figure"、data-running 契约保留。
 * semantic/ 冻结门禁：适配器实体放 shared/components，消费方只改 import 行。
 */
import { useEffect, useMemo, useRef, useSyncExternalStore, type ComponentProps } from 'react';
import { cn } from '@/lib/utils';
import { formatCompact, formatCurrency } from '@/lib/format';

export interface CostFigureProps extends ComponentProps<'span'> {
  /** 金额（币值口径由消费方保证）；null / undefined / 非有限数 = 无数据 */
  amount?: number | null;
  /** token 数（formatCompact 大数缩写）；null / undefined / 非有限数 = 无数据 */
  tokens?: number | null;
  /** ISO 4217 币种码，默认 'USD' */
  currency?: string;
  /** 运行中：数字滚动 + 微光扫过；终态省略即静默 */
  running?: boolean;
  /** 字阶档：xs=11px（明细行）/ sm=12px（属性值行）/ md=14px（统计格） */
  size?: 'xs' | 'sm' | 'md';
  className?: string;
}

const ROLL_DURATION_MS = 240;
const ROLL_DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0];
const REDUCE_QUERY = '(prefers-reduced-motion: reduce)';

function matchReduceQuery() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return null;
  return window.matchMedia(REDUCE_QUERY);
}

function subscribePrefersReducedMotion(onChange: () => void) {
  const mql = matchReduceQuery();
  if (!mql) return () => {};
  mql.addEventListener('change', onChange);
  return () => mql.removeEventListener('change', onChange);
}

function usePrefersReducedMotion() {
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

function splitRollParts(text: string) {
  const reversed: Array<{ kind: 'digit'; key: string; digit: number } | { kind: 'char'; key: string; char: string }> = [];
  let digitIndex = 0;
  let charIndex = 0;
  for (const char of Array.from(text).reverse()) {
    if (char >= '0' && char <= '9') {
      reversed.push({ kind: 'digit', key: `d${digitIndex++}`, digit: char.charCodeAt(0) - 48 });
    } else {
      reversed.push({ kind: 'char', key: `s${charIndex++}`, char });
    }
  }
  return reversed.reverse();
}

const mod10 = (n: number) => (n % 10 + 10) % 10;
const easeOutQuart = (t: number) => 1 - Math.pow(1 - t, 4);
const place = (el: HTMLElement, pos: number) => {
  el.style.transform = `translateY(${(-mod10(pos) / 11) * 100}%)`;
};

type RollPart =
  | { kind: 'digit'; key: string; digit: number }
  | { kind: 'char'; key: string; char: string };

function RollingText({ text, value, active }: { text: string; value: number; active: boolean }) {
  const parts = useMemo<RollPart[]>(() => splitRollParts(text), [text]);
  const rollsRef = useRef(new Map<string, { pos: number; from: number; to: number }>());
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
      if (part.kind !== 'digit') continue;
      keys.add(part.key);
      const roll = rollsRef.current.get(part.key);
      if (!roll) {
        const fresh = { pos: part.digit, from: part.digit, to: part.digit };
        rollsRef.current.set(part.key, fresh);
        const el = stacksRef.current.get(part.key);
        if (el) place(el, fresh.pos);
        continue;
      }
      const delta = upward ? mod10(part.digit - roll.pos) : -mod10(roll.pos - part.digit);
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
          part.kind === 'digit' ? (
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

const SIZE_CLASS = {
  xs: 'text-2xs',
  sm: 'text-xs',
  md: 'text-sm',
} as const;

export function CostFigure({
  amount,
  tokens,
  currency = 'USD',
  running = false,
  size = 'sm',
  className,
  ...rest
}: CostFigureProps) {
  const reduceMotion = usePrefersReducedMotion();
  const hasAmount = amount != null && Number.isFinite(amount);
  const hasTokens = tokens != null && Number.isFinite(tokens);
  const animate = running && (hasAmount || hasTokens) && !reduceMotion;
  const amountText = hasAmount ? formatCurrency(amount, { currency }) : '';
  const tokensText = hasTokens ? formatCompact(tokens) : '';
  return (
    <>
      <style href="ordo-cost-figure" precedence="default">
        {COST_FIGURE_STYLE}
      </style>
      <span
        data-slot="cost-figure"
        data-ai-component="cost-figure"
        data-running={running ? 'true' : undefined}
        className={cn(
          'relative inline-flex max-w-full items-center gap-1 font-mono tabular-nums',
          SIZE_CLASS[size],
          animate && 'overflow-hidden',
          className,
        )}
        {...rest}
      >
        {hasAmount ? <RollingText text={amountText} value={amount} active={animate} /> : null}
        {hasAmount && hasTokens ? (
          <span aria-hidden="true" className="opacity-50">
            ·
          </span>
        ) : null}
        {hasTokens ? <RollingText text={tokensText} value={tokens} active={animate} /> : null}
        {!hasAmount && !hasTokens ? (
          // 诚实降级占位：无数据显「—」，不渲染 0、不整件消失（§22.2 禁造假数）
          <span data-slot="cost-figure-empty">—</span>
        ) : null}
        {animate ? (
          // 微光扫过：每 2s 周期一次（扫过段占 240ms），只动 transform；reduced-motion 不渲染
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
