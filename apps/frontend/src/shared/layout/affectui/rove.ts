/* affectUI screens/app-shell.tsx @32459ff · 由 scripts/sync-affectui-screens.mjs 生成 */
import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
export function rove<T extends string>(e: ReactKeyboardEvent<HTMLElement>, items: readonly T[], current: T, pick: (item: T) => void) {
  const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
  const at = items.indexOf(current);
  const next = step ? items[(at + step + items.length) % items.length] : e.key === "Home" ? items[0] : e.key === "End" ? items[items.length - 1] : undefined;
  if (next === undefined) return;
  e.preventDefault();
  pick(next);
  const buttons = [...e.currentTarget.querySelectorAll<HTMLElement>('[role="tab"], [role="radio"]')];
  buttons[items.indexOf(next)]?.focus();
}
