/* affectUI screens/accounts-database.tsx @32459ff · 由 scripts/sync-affectui-screens.mjs 生成 */
import type { ReactNode, KeyboardEvent, MouseEventHandler } from 'react';
import { HugeiconsIcon as Icon } from '@hugeicons/react';
import { ArrowUp01Icon, ArrowDown01Icon } from '@hugeicons/core-free-icons';
import './database.css';

export function DatabaseSort({label, dir, onHead}: {
  label: ReactNode; dir: false | 'asc' | 'desc'; onHead?: MouseEventHandler<HTMLButtonElement>;
}) {
  return (
      <button type="button" className="ui-adb-sort" data-on={dir || undefined} onClick={onHead}>
        {label}
        <Icon aria-hidden="true" icon={dir === "asc" ? ArrowUp01Icon : ArrowDown01Icon} size={12} />
      </button>
  );
}

export function moveDatabaseRow(e: KeyboardEvent<HTMLTableRowElement>, i:number, shown: readonly unknown[], setCursor:(index:number)=>void) {
    const to = e.key === "ArrowDown" ? i + 1 : e.key === "ArrowUp" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? shown.length - 1 : -2;
    if (to === -2) return;
    e.preventDefault();
    const next = Math.max(0, Math.min(shown.length - 1, to));
    setCursor(next);
    (e.currentTarget.parentElement?.children[next] as HTMLElement | undefined)?.focus();
}
