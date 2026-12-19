import * as React from "react";
import { ContextMenuRoot, ContextMenuTrigger } from "@/components/ui/context-menu";
import { HoverCard, HoverCardTrigger } from "@/components/ui/hover-card";
import { Tooltip, TooltipTrigger } from "@/components/ui/tooltip";
import { getElementRef, mergeRefs } from "@/lib/merge-refs";
import { cn } from "@/lib/utils";

/**
 * ActionTrigger —— 多弹出层组合的标准触发器（N-4 嵌套契约）。
 *
 * 来源：ordo-ui Phase 1 `packages/ui-next/src/components/moxhub/action-trigger.tsx`（8b38c83），
 * 按 ordo-main 的 ui 原子层（context-menu / hover-card / tooltip）与 cn 适配。
 *
 * 同一个触发元素上同时挂载三类浮层，固定嵌套顺序：
 * `ContextMenuTrigger`（外）→ `HoverCardTrigger`（PreviewCard，中）→
 * `TooltipTrigger`（内）→ 实际触发元素。
 *
 * 为什么需要本组件：
 * - Base UI 的触发器通过 `render` 串联，外层 cloneElement 时若直接覆盖 ref
 *   会让内层（悬停预览 / tooltip）拿不到触发元素而失效。这里用
 *   `mergeRefs(forwardedRef, childRef)` 合并消费方 ref 与子元素自带 ref，
 *   再交给嵌套触发链；Base UI 自身会继续合并各层内部 ref。
 * - 键盘：Shift+F10 / ContextMenu 键派发一次以元素中心为坐标的 contextmenu 事件，
 *   保证菜单在触发器中心打开，Esc 关闭后焦点回到触发器。
 */
export interface ActionTriggerProps {
  /**
   * 触发元素。传 React 元素（如 `<ActionButton …>` / `<button …>` / `<div …>`）时作为
   * 真实触发器并合并其 ref；传普通节点 / 文本时渲染内置默认按钮。
   */
  children?: React.ReactNode;
  /** 默认按钮的 props（仅在 children 不是 React 元素时生效） */
  triggerProps?: Omit<React.ComponentProps<"button">, "children" | "ref">;
  /** 右键菜单内容（如 `<ContextMenuContent>…</ContextMenuContent>`） */
  contextMenu?: React.ReactNode;
  /** 悬停预览内容（如 `<HoverCardContent>…</HoverCardContent>`） */
  preview?: React.ReactNode;
  /** Tooltip 内容（如 `<TooltipContent>…</TooltipContent>`） */
  tooltip?: React.ReactNode;
  /** 禁用全部弹出层（右键 / 悬停预览 / tooltip 均不打开） */
  disabled?: boolean;
  contextMenuOpen?: boolean;
  defaultContextMenuOpen?: boolean;
  onContextMenuOpenChange?: (open: boolean) => void;
  previewOpen?: boolean;
  defaultPreviewOpen?: boolean;
  onPreviewOpenChange?: (open: boolean) => void;
  tooltipOpen?: boolean;
  defaultTooltipOpen?: boolean;
  onTooltipOpenChange?: (open: boolean) => void;
  previewDelay?: number;
  previewCloseDelay?: number;
  tooltipDelay?: number;
  tooltipCloseDelay?: number;
  ref?: React.Ref<HTMLElement>;
}

const DEFAULT_TRIGGER_CLASS =
  "inline-flex min-h-7 min-w-0 cursor-pointer items-center justify-center gap-1 rounded-md px-2 text-sm font-medium text-foreground outline-none transition-colors duration-(--motion-fast) motion-reduce:transition-none hover:bg-muted focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 pointer-coarse:min-h-11 pointer-coarse:min-w-11";

function triggerKeyDown(
  event: React.KeyboardEvent<HTMLElement>,
  originalHandler: React.KeyboardEventHandler<HTMLElement> | undefined,
  enabled: boolean,
) {
  originalHandler?.(event);
  if (!enabled || event.defaultPrevented) return;
  const isContextMenuKey =
    event.key === "ContextMenu" || (event.shiftKey && event.key === "F10");
  if (!isContextMenuKey) return;
  event.preventDefault();
  const target = event.currentTarget;
  const rect = target.getBoundingClientRect();
  target.dispatchEvent(
    new MouseEvent("contextmenu", {
      bubbles: true,
      cancelable: true,
      clientX: rect.left + rect.width / 2,
      clientY: rect.top + rect.height / 2,
    }),
  );
}

export function ActionTrigger({
  children,
  triggerProps,
  contextMenu,
  preview,
  tooltip,
  disabled = false,
  contextMenuOpen,
  defaultContextMenuOpen,
  onContextMenuOpenChange,
  previewOpen,
  defaultPreviewOpen,
  onPreviewOpenChange,
  tooltipOpen,
  defaultTooltipOpen,
  onTooltipOpenChange,
  previewDelay,
  previewCloseDelay,
  tooltipDelay,
  tooltipCloseDelay,
  ref,
}: ActionTriggerProps) {
  const hasContextMenu = contextMenu != null;
  const hasPreview = preview != null && !disabled;
  const hasTooltip = tooltip != null;

  const triggerElement: React.ReactElement = React.isValidElement(children) ? (
    children
  ) : (
    <button
      type="button"
      data-slot="action-trigger"
      {...triggerProps}
      disabled={disabled || triggerProps?.disabled || undefined}
      className={cn(DEFAULT_TRIGGER_CLASS, triggerProps?.className)}
    >
      {children}
    </button>
  );

  // 合并消费方 ref 与子元素自带 ref（React 19: props.ref；旧式 element.ref 兜底）
  const childRef = getElementRef<HTMLElement>(triggerElement);
  const mergedRef = React.useMemo(
    // eslint-disable-next-line react-hooks/refs -- 与 ordo-ui Phase 1 同源：mergeRefs 只保存 ref 并在提交阶段写入，不在渲染期读取 .current
    () => (ref || childRef ? mergeRefs<HTMLElement>(ref, childRef) : undefined),
    [ref, childRef],
  );

  const originalOnKeyDown = (
    triggerElement.props as {
      onKeyDown?: React.KeyboardEventHandler<HTMLElement>;
    }
  ).onKeyDown;

  const triggerWithRef = React.cloneElement(triggerElement, {
    ref: mergedRef,
    "data-action-trigger": "",
    onKeyDown: (event: React.KeyboardEvent<HTMLElement>) =>
      triggerKeyDown(event, originalOnKeyDown, hasContextMenu && !disabled),
  } as Record<string, unknown>);

  // 触发链：ContextMenuTrigger 在外，HoverCardTrigger 居中，TooltipTrigger 在内。
  let triggerNode: React.ReactElement = triggerWithRef;
  if (hasTooltip) {
    triggerNode = (
      <TooltipTrigger
        render={triggerNode}
        delay={tooltipDelay}
        closeDelay={tooltipCloseDelay}
        disabled={disabled}
      />
    );
  }
  if (hasPreview) {
    triggerNode = (
      <HoverCardTrigger
        render={triggerNode}
        delay={previewDelay}
        closeDelay={previewCloseDelay}
      />
    );
  }
  if (hasContextMenu) {
    triggerNode = <ContextMenuTrigger render={triggerNode} />;
  }

  let tree: React.ReactNode = triggerNode;
  if (hasTooltip) {
    tree = (
      <Tooltip
        open={tooltipOpen}
        defaultOpen={defaultTooltipOpen}
        onOpenChange={(next) => onTooltipOpenChange?.(next)}
        disabled={disabled}
      >
        {tree}
        {tooltip}
      </Tooltip>
    );
  }
  if (hasPreview) {
    tree = (
      <HoverCard
        open={previewOpen}
        defaultOpen={defaultPreviewOpen}
        onOpenChange={(next) => onPreviewOpenChange?.(next)}
      >
        {tree}
        {preview}
      </HoverCard>
    );
  }
  if (hasContextMenu) {
    tree = (
      <ContextMenuRoot
        open={contextMenuOpen}
        defaultOpen={defaultContextMenuOpen}
        onOpenChange={(next) => onContextMenuOpenChange?.(next)}
        disabled={disabled}
      >
        {tree}
        {contextMenu}
      </ContextMenuRoot>
    );
  }

  return <>{tree}</>;
}
