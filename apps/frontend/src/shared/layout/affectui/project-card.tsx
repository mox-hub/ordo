/* affectUI screens/../components/project-card-clean.tsx @32459ff · 由 scripts/sync-affectui-screens.mjs 生成 */
import type { ReactNode } from 'react';
import './project-card.css';
function arc(from: number, to: number, r: number, c: number) {
  const point = (t: number) => {
    const a = t * Math.PI * 2 - Math.PI / 2;
    return `${(c + r * Math.cos(a)).toFixed(2)} ${(c + r * Math.sin(a)).toFixed(2)}`;
  };
  return `M ${point(from)} A ${r} ${r} 0 ${to - from > 0.5 ? 1 : 0} 1 ${point(to)}`;
}
export function ProjectCardHead({title, subtitle, mark, children}: {title:string; subtitle:ReactNode; mark:ReactNode; children?:ReactNode}){
 return <div className="ui-pcc">
        <div className="ui-pcc__head">
{mark}
          <span className="ui-pcc__titles">
            <span className="ui-pcc__name" dir="auto" title={title}>
              {title}
            </span>
            <span className="ui-pcc__sub">
{subtitle}</span></span>{children}</div></div>
}
export function ProjectRing({list}:{list:{key:string;done:boolean}[]}) {
 const doneCount=list.filter(t=>t.done).length;
  const SIZE = 32;
  const R = 12.5;
  // The gap shrinks with the slices, so a long list never turns a segment inside out
  const gap = list.length > 1 ? Math.min(0.055, (1 / list.length) * 0.35) : 0;
  const slice = 1 / Math.max(list.length, 1);
return (
          <span
            className="ui-pcc__progress"

          >
            <svg
              width={SIZE}
              height={SIZE}
              viewBox={`0 0 ${SIZE} ${SIZE}`}
              fill="none"
              aria-hidden="true"

            >
              {list.length === 1 ? (
                <circle
                  className="ui-pcc__seg"
                  cx={SIZE / 2}
                  cy={SIZE / 2}
                  r={R}
                  data-done={list[0].done ? "" : undefined}



                />
              ) : (
                list.map((t, i) => (
                  <path
                    key={t.key}
                    className="ui-pcc__seg"
                    d={arc(
                      i * slice + gap / 2,
                      (i + 1) * slice - gap / 2,
                      R,
                      SIZE / 2,
                    )}
                    data-done={t.done ? "" : undefined}




                  />
                ))
              )}
            </svg>
            <span className="ui-pcc__num" key={doneCount}>
              {doneCount}
            </span>
          </span>
);}
