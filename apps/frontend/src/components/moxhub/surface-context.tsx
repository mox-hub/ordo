import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * SurfaceContext —— 嵌套容器（N-3）的轻量表面上下文。
 *
 * 来源：ordo-ui Phase 1 `packages/ui-next/src/components/moxhub/surface-context.tsx`（8b38c83），
 * 按 ordo-main 依赖（`@/lib/utils` 的 cn）适配，去掉与本仓 `property-panel` 重名的 PropertyRow。
 *
 * 三种表面变体：
 * - `default`：常规表单区样式（组件原有高度 / 边框 / 底色完全不变）；
 * - `inline`：表格单元格 / 属性栏内的紧凑内嵌态（h-7、常态透明无边框，
 *   hover / focus-visible 才显 1px 细边框与焦点环）；
 * - `capsule`：在 inline 基础上使用胶囊圆角（供 CapsuleField / 胶囊下拉场景）。
 */
export type SurfaceVariant = "default" | "inline" | "capsule";

export interface SurfaceContextValue {
  variant: SurfaceVariant;
}

export const SurfaceContext = React.createContext<SurfaceContextValue>({
  variant: "default",
});

export interface SurfaceProviderProps
  extends Omit<React.ComponentProps<"div">, "children"> {
  /** 表面变体；缺省 `default`（不影响子控件原有样式） */
  variant?: SurfaceVariant;
  children?: React.ReactNode;
}

/**
 * SurfaceProvider —— 显式声明子树的内嵌表面变体。
 * 渲染 `display: contents` 标记元素（`data-slot="surface"` + `data-surface`），
 * 既把变体注入上下文，也便于 CSS 祖先选择器覆盖子树内控件。
 */
export function SurfaceProvider({
  variant = "default",
  className,
  children,
  ...props
}: SurfaceProviderProps) {
  const value = React.useMemo<SurfaceContextValue>(() => ({ variant }), [variant]);
  return (
    <SurfaceContext.Provider value={value}>
      <div
        data-slot="surface"
        data-surface={variant}
        className={cn("contents", className)}
        {...props}
      >
        {children}
      </div>
    </SurfaceContext.Provider>
  );
}

/** 读取当前 SurfaceContext 变体（默认 `default`）。 */
export function useSurface(): SurfaceVariant {
  return React.useContext(SurfaceContext).variant;
}

/**
 * 解析组件的生效表面变体：显式 prop 优先于上下文。
 * 返回 `undefined` 表示「未显式声明」——交由 CSS 祖先选择器自动判定。
 */
export function resolveSurfaceVariant(
  prop: SurfaceVariant | undefined,
  context: SurfaceVariant,
): SurfaceVariant | undefined {
  if (prop !== undefined) return prop;
  return context === "default" ? undefined : context;
}
