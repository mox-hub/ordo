import * as React from "react";
import { cn } from "@/lib/utils";
import {
  resolveSurfaceVariant,
  useSurface,
  type SurfaceVariant,
} from "./surface-context";

/**
 * InlineInput / AutoSizeTextarea —— 属性栏与详情页热编辑文本框。
 *
 * 来源：ordo-ui Phase 1 `packages/ui-next/src/components/moxhub/inline-input.tsx`（8b38c83），
 * 按 ordo-main 的 cn 适配。不使用带框的 ui/textarea，直接以原生 `<textarea>` 声明无外框语义：
 * - 常态：透明 1px 边框 + 极弱灰底；hover / focus-visible 才浮现 1px 细边框与焦点环；
 * - 高度随内容自动增长（field-sizing-content + scrollHeight 精确夹紧），超过 maxRows 内部滚动；
 * - 受控 / 非受控均可用；粗指针下最小高度 44px；长连续字符自动换行不撑破容器。
 */

export type InlineInputSize = "sm" | "default";

export interface InlineInputProps
  extends Omit<React.ComponentPropsWithRef<"textarea">, "rows"> {
  /** 高度档：sm = 紧凑单行（h-6 / text-xs）| default = h-7 / text-sm */
  size?: InlineInputSize;
  /** 至少展示的行数（默认取 rows，未传为 1） */
  minRows?: number;
  /** 最多展示的行数；超出后固定高度并在内部滚动（默认不限） */
  maxRows?: number;
  /** 是否随内容自动增高（默认 true）；false 时按 minRows 固定高度 */
  autoSize?: boolean;
  /** 兼容 textarea 的 rows：作为 minRows 的缺省值 */
  rows?: number;
  /** 值变化回调（wrapper 风格便捷别名） */
  onValueChange?: (value: string) => void;
  /** N-3 表面变体：缺省随 SurfaceContext 自动判定 */
  surface?: SurfaceVariant;
}

const SIZE_CLASS: Record<InlineInputSize, string> = {
  sm: "min-h-6 px-1.5 py-0.5 text-xs leading-4",
  default: "min-h-7 px-2 py-0.5 text-sm leading-5",
};

const FALLBACK_LINE_HEIGHT: Record<InlineInputSize, number> = {
  sm: 16,
  default: 20,
};

const INLINE_BASE =
  "block w-full min-w-0 resize-none rounded-md border border-transparent bg-muted/25 text-foreground outline-none transition-colors duration-(--motion-fast) motion-reduce:transition-none placeholder:text-muted-foreground hover:border-border hover:bg-muted/40 focus-visible:border-ring focus-visible:bg-background focus-visible:ring-2 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 [overflow-wrap:anywhere] pointer-coarse:min-h-11";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? React.useLayoutEffect : React.useEffect;

export function InlineInput({
  size = "default",
  minRows,
  maxRows,
  autoSize = true,
  rows,
  surface,
  className,
  onChange,
  onValueChange,
  value,
  defaultValue,
  ref,
  ...props
}: InlineInputProps) {
  const innerRef = React.useRef<HTMLTextAreaElement | null>(null);
  const contextSurface = useSurface();
  const resolvedSurface = resolveSurfaceVariant(surface, contextSurface);
  const resolvedMinRows = Math.max(1, Math.trunc(minRows ?? rows ?? 1) || 1);
  const resolvedMaxRows =
    maxRows === undefined || maxRows === null
      ? undefined
      : Math.max(resolvedMinRows, Math.trunc(maxRows));

  const setRefs = React.useCallback(
    (node: HTMLTextAreaElement | null) => {
      innerRef.current = node;
      if (typeof ref === "function") {
        ref(node);
      } else if (ref) {
        ref.current = node;
      }
    },
    [ref],
  );

  const resize = React.useCallback(() => {
    const element = innerRef.current;
    if (!element) return;
    if (!autoSize) {
      element.style.height = "";
      element.style.overflowY = "";
      return;
    }
    const computed = window.getComputedStyle(element);
    const parsedLineHeight = Number.parseFloat(computed.lineHeight);
    const lineHeight = Number.isFinite(parsedLineHeight)
      ? parsedLineHeight
      : FALLBACK_LINE_HEIGHT[size];
    const paddingY =
      (Number.parseFloat(computed.paddingTop) || 0) +
      (Number.parseFloat(computed.paddingBottom) || 0);
    const borderY = 2; // border 1px（常态透明，避免 hover 抖动）
    const minHeight = lineHeight * resolvedMinRows + paddingY + borderY;
    const maxHeight =
      resolvedMaxRows !== undefined
        ? lineHeight * resolvedMaxRows + paddingY + borderY
        : Number.POSITIVE_INFINITY;

    element.style.height = "auto";
    const contentHeight = element.scrollHeight + borderY;
    const nextHeight = Math.min(Math.max(contentHeight, minHeight), maxHeight);
    element.style.height = `${nextHeight}px`;
    element.style.overflowY = contentHeight > maxHeight ? "auto" : "hidden";
  }, [autoSize, resolvedMaxRows, resolvedMinRows, size]);

  useIsomorphicLayoutEffect(() => {
    resize();
  }, [resize, value]);

  React.useEffect(() => {
    const element = innerRef.current;
    if (!element || !autoSize) return;
    resize();
    if (typeof ResizeObserver === "undefined") return;
    let lastWidth = element.getBoundingClientRect().width;
    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width ?? 0;
      if (Math.abs(width - lastWidth) < 0.5) return;
      lastWidth = width;
      resize();
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [autoSize, resize]);

  const handleChange = (event: React.ChangeEvent<HTMLTextAreaElement>) => {
    onChange?.(event);
    onValueChange?.(event.target.value);
    if (autoSize) resize();
  };

  return (
    <textarea
      {...props}
      ref={setRefs}
      rows={resolvedMinRows}
      value={value}
      defaultValue={defaultValue}
      onChange={handleChange}
      data-slot="inline-input"
      data-size={size}
      data-surface={resolvedSurface}
      data-auto-size={autoSize ? "true" : "false"}
      className={cn(INLINE_BASE, autoSize && "field-sizing-content", SIZE_CLASS[size], className)}
    />
  );
}

/** 兼容旧命名：AutoSizeTextarea 即 InlineInput */
export const AutoSizeTextarea = InlineInput;
