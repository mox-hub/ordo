/* affectUI screens/inbox.tsx @32459ff · 由 scripts/sync-affectui-screens.mjs 生成 */
import type { ReactNode } from 'react';
import { rove } from './rove';

export interface InboxOption { id: string; title: string; summary?: string; recommended?: boolean; pros?: string[]; cons?: string[] }
type InboxFact = { label: string; value: string };

export function InboxRow({item, time, icon, selected, tabStop, onPick}: {
 item: { id: string; question: string; task: string; unread?:boolean; kind:string };
 time: string; icon: ReactNode; selected: boolean; tabStop: boolean; onPick:()=>void;
}){
  return (
    <div className="ui-ib-row-wrap">
      <div
        role="option"
        className="ui-ib-row"
        data-id={item.id}
        aria-selected={selected}        aria-label={[item.question,item.task,time].filter(Boolean).join(' · ')}
        tabIndex={tabStop ? 0 : -1}
        title={item.question}
        onClick={onPick}
        onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onPick()}}}
      >
        <span className="ui-ib-row__glyph" data-kind={item.kind} aria-hidden="true">{icon}</span>
        <span className="ui-ib-row__text">
          <span className="ui-ib-row__q" dir="auto">
            {item.question}
          </span>
          <span className="ui-ib-row__meta">
            <span className="ui-ib-row__task" dir="auto">
              {item.task}
            </span>
            <i aria-hidden="true">·</i>
            <span className="ui-ib-num">{time}</span>
          </span>
        </span>
        <span className="ui-ib-dot" data-on={item.unread || undefined} aria-hidden="true" />
      </div>
    </div>
  );
}
export function Options({ options, value, label, recommended, onPick }: { options: InboxOption[]; value?: string; label: string; recommended: string; onPick: (id: string) => void }) {
  const ids = options.map((o) => o.id);
  return (
    <div className="ui-ib-options" role="radiogroup" aria-label={label} onKeyDown={(e) => rove(e, ids, value ?? "", onPick)}>
      {options.map((o, i) => {
        const on = value === o.id;
        const more = [...(o.pros ?? []).slice(0, 2).map((t) => ["+", t] as const), ...(o.cons ?? []).slice(0, 2).map((t) => ["–", t] as const)];
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            className="ui-ib-opt"
            data-option={o.id}
            aria-checked={on}

            tabIndex={on || (!value && i === 0) ? 0 : -1}
            onClick={() => onPick(o.id)}
          >
            <span className="ui-ib-opt__num ui-ib-num" aria-hidden="true">
              {i + 1}
            </span>
            <span className="ui-ib-opt__body">
              <span className="ui-ib-opt__head">
                <span className="ui-ib-opt__title" dir="auto">
                  {o.title}
                </span>
                {o.recommended && (
                  <span className="ui-ib-badge" data-tone="rec">
                    {recommended}
                  </span>
                )}
              </span>
              {o.summary && (
                <span className="ui-ib-opt__sum" dir="auto">
                  {o.summary}
                </span>
              )}
              {more.length > 0 && (
                <span className="ui-ib-opt__more" data-open={on || undefined} aria-hidden={!on}>
                  <span className="ui-ib-opt__more-in">
                    {more.map(([sign, t]) => (
                      <span key={sign + t} className="ui-ib-opt__line" data-sign={sign === "+" ? "pro" : "con"}>
                        <b aria-hidden="true">{sign}</b>
                        <span className="ui-ib-sr">{sign === "+" ? "Pro: " : "Con: "}</span>
                        <span dir="auto">{t}</span>
                      </span>
                    ))}
                  </span>
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}
export function Facts({ facts }: { facts: InboxFact[] }) {
  return (
    <dl className="ui-ib-facts">
      {facts.map((f) => (
        <div key={f.label} className="ui-ib-fact">
          <dt>{f.label}</dt>
          <dd dir="auto" title={f.value}>
            {f.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
