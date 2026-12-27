/* affectUI screens/onboarding-website.tsx @32459ff · 由 scripts/sync-affectui-screens.mjs 生成 */
import type { ReactNode } from 'react';
import './entry.css';
export function Steps({ step, steps, label }: { step: number; steps: number;label:string }) {
  return (
    <div className="ui-obw-steps" role="img" aria-label={label}>
      {Array.from({ length: steps }, (_, i) => (
        <i key={i} data-on={i < step || undefined} />
      ))}
    </div>
  );
}
export function ReviewList({rows}:{rows:{label:string;value:ReactNode}[]}){
  return (
        <dl className="ui-obr-list">
          {rows.map((r) => (
            <div key={r.label} className="ui-obr-row">
              <dt>{r.label}</dt>
              <dd>{r.value}</dd>
</div>))}</dl>);}
