import type * as React from "react";

/** 可合并的 ref 形态：回调 ref / RefObject / null / undefined */
export type PossibleRef<T> = React.Ref<T> | null | undefined;

/** 把 value 写入单个 ref（回调或 RefObject），空值安全跳过。 */
export function assignRef<T>(ref: PossibleRef<T>, value: T | null): void {
  if (typeof ref === "function") {
    ref(value);
    return;
  }
  if (ref && typeof ref === "object" && "current" in ref) {
    (ref as React.RefObject<T | null>).current = value;
  }
}

/**
 * mergeRefs —— 把多个 ref 合并成一个回调 ref，避免嵌套触发器（cloneElement /
 * render 组合）时外层 ref 覆盖内层 ref。
 *
 * 来源：ordo-ui Phase 1 `packages/ui-next/src/lib/merge-refs.ts`（8b38c83）。
 * - 支持回调 ref 与 RefObject（React 19 的 ref 不一定是可变对象）；
 * - 任一 ref 为 null / undefined 时安全跳过；
 * - 多次调用幂等（React 可能重复 attach/detach）。
 */
export function mergeRefs<T>(...refs: PossibleRef<T>[]): React.RefCallback<T> {
  const active = refs.filter(Boolean) as NonNullable<PossibleRef<T>>[];
  return (value: T | null) => {
    for (const ref of active) {
      assignRef(ref, value);
    }
  };
}

/** 读取 React 元素自带的 ref（兼容 React 19 `props.ref` 与旧式 `element.ref`）。 */
export function getElementRef<T>(element: React.ReactElement): PossibleRef<T> {
  const props = element.props as { ref?: PossibleRef<T> } | null;
  if (props && props.ref !== undefined) return props.ref;
  return (element as unknown as { ref?: PossibleRef<T> }).ref;
}
