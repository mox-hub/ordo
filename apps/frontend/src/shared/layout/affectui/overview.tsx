/* affectUI screens/analytics.tsx @32459ff · 由 scripts/sync-affectui-screens.mjs 生成 */
import type { ReactNode } from 'react';
import './overview.css';

export function AnalyticsContent({stats, main, side, children}: {stats:ReactNode;main:ReactNode;side:ReactNode;children?:ReactNode}) {
  return (
      <div className="ui-as-rev">

        <div className="ui-as-rev__content">

            <div className="ui-as-rev__stats">
{stats}
</div>
          <div className="ui-as-rev__row ui-as-rev__row--main">
{main}{side}
</div>
{children}
</div>
</div>);
}
export function Distribution({title, rows}: {title:string;rows:Array<{id:string;label:string;value:string|number;share:number}>}){
 const share=(s:number)=>Math.min(100,Math.max(0,s));
 return (
            <div className="ui-as-rev__card ui-as-rev__products">
              <span className="ui-as-rev__cap">{title}</span>

              {rows.map((p) => (
                <div key={p.id} className="ui-as-rev__product">
                  <span>
                    <span className="ui-as-rev__product-name" title={p.label}>
                      {p.label}
                    </span>
<b>{p.value}</b>
                  </span>
                  <i style={{ width: `${share(p.share)}%` }} />
                </div>
              ))}
            </div>
);}
