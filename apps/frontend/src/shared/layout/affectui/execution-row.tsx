/* affectUI screens/agent-executions.tsx @32459ff · 由 scripts/sync-affectui-screens.mjs 生成 */
import type { ReactNode, CSSProperties } from 'react';
export function ExecutionRow({index, run, agent, mark, tag, open, onPick, from, to, detail, ...rowProps}:{
  index:number;run:{id:string;title:string;status:string;start?:number;end?:number};
  agent:{name:string;color:string};mark:ReactNode;tag:string;open:boolean;onPick:(id:string)=>void;
  from:number;to:number;detail?:ReactNode;
} & React.ComponentPropsWithRef<"li">){
  const W=100;
  const x=(at:number)=>Math.max(0,Math.min(100,100*(at-from)/Math.max(1,to-from)));
  const l=run.start==null ? 0 : x(run.start);
  const r=run.end==null ? l : Math.max(l,x(run.end));
  const shown=run.start!=null && run.end!=null;
  const before=r>70;
  return (
    <li {...rowProps} data-ai-component="executions.list.run-row" className="ui-aex-row" data-open={open || undefined} data-index={index}>
      <button
        type="button"
        className="ui-aex-row__main"
        data-row="" data-ai-action="executions.list.run-row.detail"

        aria-current={open || undefined}
        aria-expanded={open}        aria-label={[run.title,agent.name,tag].join(" · ")}
        onClick={() => onPick(run.id)}

      >
        <span className="ui-aex-row__label">
          <span className="ui-aex-tile" title={agent.name}>
            {mark}
          </span>
          <span className="ui-aex-row__name" dir="auto" title={run.title}>
            {run.title}
          </span>
        </span>
        <span className="ui-aex-row__track">
          {shown && (
            <>
              <span
                className="ui-aex-gbar"
                data-state={run.status}
                style={{ left: l+"%", width: "max(3px,"+(r-l)+"%)", "--a": agent.color } as CSSProperties}
              >
              </span>
              <span
                className="ui-aex-tag ui-aex-num"
                data-state={run.status}
                style={before ? { right: "min(calc(100% - 110px), calc("+(W-l)+"% + 4px))" } : { left: "min(calc(100% - 110px), calc("+r+"% + 4px))" }}
              >
                {tag}
              </span>
            </>
          )}
{!shown && <span className="ui-aex-tag ui-aex-num" data-edge="">{tag}</span>}
        </span>
      {detail}</button>
    </li>
  );
}
