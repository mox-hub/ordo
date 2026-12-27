/* affectUI screens/agent-run-detail.tsx @32459ff · 由 scripts/sync-affectui-screens.mjs 生成 */
import type { ReactNode } from 'react';
export function RunStats({stats}:{stats:[string, ReactNode][]}){
 return <dl className="ui-ard-stats">{stats.map(([k,v])=>(
                <div key={k} className="ui-ard-stat">
                  <dt>{k}</dt>
                  <dd className="ui-ard-num">{v ?? "—"}</dd>
                </div>
              ))}
            </dl>
}
export function RunStep({s,opened,show,mark,range,time}: {
  s:{id:string;label:string;start:number;end:number;failed:boolean;running:boolean;kind:string;timed:boolean};
  opened:string|null;show:(id:string)=>void;mark:ReactNode;range:number;time:string;
}){
  const running=s.running, end=s.end, len=Math.max(0,end-s.start);
  const pct=(x:number)=>100*x/range+'%';
  const side=end/range>.78?'before':'after';
  return (
                        <li key={s.id} className="ui-ard-row ui-ard-row--step" data-open={opened === s.id || undefined}>
                          <button
                            type="button"
                            className="ui-ard-row__main"
                            data-step={s.id}
                            aria-current={opened === s.id || undefined}
                            aria-label={s.label+" · "+time}
                            onClick={() => show(s.id)}
                          >
                            <span className="ui-ard-row__label">
                              {mark}
                              <span className="ui-ard-row__name" dir="auto" title={s.label}>
                                {s.label}
                              </span>
                            </span>
                            <span className="ui-ard-row__track">
                              {s.timed && <span className="ui-ard-bar" data-kind={s.failed ? "error" : s.kind} data-running={running || undefined} style={{ left: pct(s.start), width: `max(3px, ${pct(len)})` }} />}
                              <span className="ui-ard-tag ui-ard-num" data-side={side} data-kind={s.failed ? "error" : s.kind} style={side === "after" ? { left: `calc(${pct(end)} + 4px)` } : { right: `calc(${100 - (s.start / range) * 100}% + 4px)` }}>
                                {time}
                              </span>
                            </span>
                          </button>
                        </li>
);
}
