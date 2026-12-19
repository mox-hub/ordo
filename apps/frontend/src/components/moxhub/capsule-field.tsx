import * as React from "react";
import { Check, ChevronDown } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import {
  resolveSurfaceVariant,
  useSurface,
  type SurfaceVariant,
} from "./surface-context";

/**
 * CapsuleField / CapsuleSelect —— 属性栏与表格行内的极简胶囊触发器与下拉选择。
 *
 * 来源：ordo-ui Phase 1 `packages/ui-next/src/components/moxhub/capsule-field.tsx`（8b38c83），
 * 按 ordo-main 的 ui 原子层（@/components/ui/popover）与 cn 适配。
 *
 * 契约：
 * - 常态无可见边框、仅微弱底色；hover / focus-visible 才浮现 1px 细边框与焦点环；
 * - 粗指针设备（pointer: coarse）用居中 44×44 伪元素扩大命中热区，不撑大视觉框；
 * - CapsuleSelect 弹层 `role="listbox"` + `role="option"`，支持方向键/Home/End/Enter/Esc。
 */

export type CapsuleSize = "sm" | "default";

const SIZE_CLASS: Record<CapsuleSize, string> = {
  sm: "h-6 gap-1 px-2 text-xs",
  default: "h-7 gap-1.5 px-2.5 text-xs",
};

const CAPSULE_BASE =
  "inline-flex min-w-0 max-w-full cursor-pointer items-center rounded-full border border-transparent bg-muted/40 font-medium whitespace-nowrap text-foreground outline-none transition-colors duration-(--motion-fast) motion-reduce:transition-none hover:border-border hover:bg-muted/60 focus-visible:border-ring focus-visible:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 data-[active=true]:border-border data-[active=true]:bg-muted/60";

/** 粗指针下用居中 44×44 伪元素扩大热区，不撑大 h-6 / h-7 视觉框 */
const COARSE_HIT_AREA =
  "relative pointer-coarse:after:absolute pointer-coarse:after:top-1/2 pointer-coarse:after:left-1/2 pointer-coarse:after:size-11 pointer-coarse:after:-translate-x-1/2 pointer-coarse:after:-translate-y-1/2 pointer-coarse:after:content-['']";

export interface CapsuleFieldProps
  extends Omit<React.ComponentPropsWithRef<"button">, "children"> {
  /** sm = h-6（24px）| default = h-7（28px） */
  size?: CapsuleSize;
  /** 选中 / 打开态（data-active 同步） */
  active?: boolean;
  /** 尾部展示下拉箭头（CapsuleSelect 默认开启） */
  showChevron?: boolean;
  /** 前置图标（装饰性，aria-hidden） */
  icon?: React.ReactNode;
  /** 额外的尾部节点 */
  trailing?: React.ReactNode;
  children?: React.ReactNode;
  /** N-3 表面变体：缺省随 SurfaceContext 自动判定 */
  surface?: SurfaceVariant;
}

export function CapsuleField({
  size = "default",
  active = false,
  showChevron = false,
  icon,
  trailing,
  children,
  className,
  surface,
  type = "button",
  ref,
  ...props
}: CapsuleFieldProps) {
  const contextSurface = useSurface();
  const resolvedSurface = resolveSurfaceVariant(surface, contextSurface);
  return (
    <button
      ref={ref}
      type={type}
      data-slot="capsule-field"
      data-size={size}
      data-surface={resolvedSurface}
      data-active={active ? "true" : undefined}
      className={cn(CAPSULE_BASE, SIZE_CLASS[size], COARSE_HIT_AREA, className)}
      {...props}
    >
      {icon ? (
        <span
          data-slot="capsule-field-icon"
          aria-hidden="true"
          className="inline-flex shrink-0 items-center [&_svg:not([class*='size-'])]:size-3.5"
        >
          {icon}
        </span>
      ) : null}
      <span data-slot="capsule-field-label" className="min-w-0 truncate">
        {children}
      </span>
      {trailing}
      {showChevron ? (
        <ChevronDown
          data-slot="capsule-field-chevron"
          aria-hidden="true"
          className="size-3 shrink-0 opacity-60"
        />
      ) : null}
    </button>
  );
}

/** 兼容旧命名：只读 / 点击胶囊即 CapsuleField */
export const Capsule = CapsuleField;

export interface CapsuleSelectOption {
  value: string;
  label: React.ReactNode;
  icon?: React.ReactNode;
  disabled?: boolean;
  /** 历史字段（旧 CapsuleSelectOption 兼容），当前不参与渲染 */
  color?: string;
}

export interface CapsuleSelectProps {
  /** 受控值；空字符串表示未选择 */
  value?: string;
  /** 非受控默认值 */
  defaultValue?: string;
  options: CapsuleSelectOption[];
  /** 值变化回调（空字符串表示清除） */
  onChange?: (value: string) => void;
  /** 值变化回调别名（Base UI 风格） */
  onValueChange?: (value: string) => void;
  /** 未选择 / 清除项的文案 */
  placeholder?: string;
  /** sm = h-6 | default = h-7 */
  size?: CapsuleSize;
  active?: boolean;
  disabled?: boolean;
  surface?: SurfaceVariant;
  /** 是否在首位渲染清除项（默认 true） */
  clearable?: boolean;
  id?: string;
  "aria-label"?: string;
  className?: string;
  contentClassName?: string;
  /** 兼容旧 API：旧组件把选项面板宽度/高度通过 contentClassName 传入 */
  align?: "start" | "center" | "end";
  sideOffset?: number;
}

const OPTION_CLASS =
  "flex min-h-8 w-full cursor-pointer items-center gap-2 rounded-md px-2 text-left text-xs text-foreground outline-none transition-colors duration-(--motion-fast) motion-reduce:transition-none hover:bg-muted focus-visible:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-inset disabled:pointer-events-none disabled:opacity-50 pointer-coarse:min-h-11";

/**
 * CapsuleSelect —— 基于 Popover 的胶囊下拉选择。
 *
 * 触发器复用 CapsuleField；弹层内 `role="listbox"` + 原生 button `role="option"`。
 */
export function CapsuleSelect({
  value: valueProp,
  defaultValue = "",
  options,
  onChange,
  onValueChange,
  placeholder = "未选择",
  size = "default",
  active = false,
  disabled = false,
  surface,
  clearable = true,
  id,
  "aria-label": ariaLabel,
  className,
  contentClassName,
  align = "end",
  sideOffset = 4,
}: CapsuleSelectProps) {
  const isControlled = valueProp !== undefined;
  const [internalValue, setInternalValue] = React.useState(defaultValue);
  const value = isControlled ? valueProp : internalValue;
  const [open, setOpen] = React.useState(false);
  const contentRef = React.useRef<HTMLDivElement | null>(null);

  // Base UI 在挂载弹层后执行初始聚焦；通过 initialFocus 回调把当前选中项（无则首个可用项）
  // 交给 Base UI，避免「Enter 打开 → Enter 清空值」。
  const resolveInitialFocus = React.useCallback((): HTMLElement | null => {
    const popup = contentRef.current;
    if (!popup) return null;
    return (
      popup.querySelector<HTMLElement>(
        '[role="option"][aria-selected="true"]:not(:disabled)',
      ) ?? popup.querySelector<HTMLElement>('[role="option"]:not(:disabled)')
    );
  }, []);

  const current = options.find((option) => option.value === value);

  const selectValue = (next: string) => {
    if (disabled) return;
    if (!isControlled) setInternalValue(next);
    onChange?.(next);
    onValueChange?.(next);
    setOpen(false);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (
      event.key !== "ArrowDown" &&
      event.key !== "ArrowUp" &&
      event.key !== "Home" &&
      event.key !== "End"
    ) {
      return;
    }
    const items = Array.from(
      event.currentTarget.querySelectorAll<HTMLButtonElement>(
        '[role="option"]:not(:disabled)',
      ),
    );
    if (items.length === 0) return;
    event.preventDefault();
    const activeIndex = items.indexOf(document.activeElement as HTMLButtonElement);
    let nextIndex: number;
    if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = items.length - 1;
    } else if (event.key === "ArrowDown") {
      nextIndex = activeIndex < 0 ? 0 : (activeIndex + 1) % items.length;
    } else {
      nextIndex =
        activeIndex < 0
          ? items.length - 1
          : (activeIndex - 1 + items.length) % items.length;
    }
    items[nextIndex]?.focus();
  };

  return (
    <Popover
      open={disabled ? false : open}
      onOpenChange={(next) => {
        if (!disabled) setOpen(next);
      }}
    >
      <PopoverTrigger
        render={
          <CapsuleField
            id={id}
            size={size}
            active={active || open}
            disabled={disabled}
            surface={surface}
            showChevron
            aria-haspopup="listbox"
            aria-label={ariaLabel}
            className={className}
            data-slot="capsule-select-trigger"
            data-value={value}
          >
            {current ? (
              <>
                {current.icon ? (
                  <span
                    aria-hidden="true"
                    className="inline-flex shrink-0 items-center [&_svg:not([class*='size-'])]:size-3.5"
                  >
                    {current.icon}
                  </span>
                ) : null}
                <span className="min-w-0 truncate">{current.label}</span>
              </>
            ) : (
              <span className="min-w-0 truncate text-muted-foreground">{placeholder}</span>
            )}
          </CapsuleField>
        }
      />
      <PopoverContent
        ref={contentRef}
        initialFocus={resolveInitialFocus}
        align={align}
        sideOffset={sideOffset}
        role="listbox"
        aria-label={ariaLabel}
        onKeyDown={handleKeyDown}
        className={cn(
          "w-52 max-h-64 gap-0 overflow-y-auto rounded-lg border border-border p-1 shadow-md",
          contentClassName,
        )}
      >
        {clearable ? (
          <button
            type="button"
            role="option"
            aria-selected={!value}
            disabled={disabled}
            onClick={() => selectValue("")}
            className={cn(OPTION_CLASS, !value && "bg-muted/60")}
          >
            <span className="min-w-0 flex-1 truncate text-muted-foreground italic">
              {placeholder}
            </span>
            {!value ? (
              <Check aria-hidden="true" className="size-3.5 shrink-0 text-foreground" />
            ) : null}
          </button>
        ) : null}
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              role="option"
              aria-selected={selected}
              disabled={option.disabled}
              onClick={() => selectValue(option.value)}
              className={cn(OPTION_CLASS, selected && "bg-muted/60 font-medium")}
            >
              {option.icon ? (
                <span
                  aria-hidden="true"
                  className="inline-flex shrink-0 items-center [&_svg:not([class*='size-'])]:size-3.5"
                >
                  {option.icon}
                </span>
              ) : null}
              <span className="min-w-0 flex-1 truncate text-left">{option.label}</span>
              {selected ? (
                <Check aria-hidden="true" className="size-3.5 shrink-0" />
              ) : null}
            </button>
          );
        })}
      </PopoverContent>
    </Popover>
  );
}
