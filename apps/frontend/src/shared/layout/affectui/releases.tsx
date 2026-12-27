/* affectUI screens/agent-releases.tsx @32459ff · 由 scripts/sync-affectui-screens.mjs 生成 */
import type { ReactNode } from 'react';
import './releases.css';
export function ReleaseScreen({title,actions,children}:{title:string;actions:ReactNode;children:ReactNode}){
  return (
      <div className="ui-arl">
        <header className="ui-arl-head">
          <h1 className="ui-arl-head__title" dir="auto" title={title}>
            {title}
          </h1>
          <span className="ui-arl-head__acts">
{actions}
          </span>
        </header>

        <div className="ui-arl__scroll">
          <div className="ui-arl__in">
{children}</div></div></div>);}
export function ReleaseRow({version,summary,meta,status,date,mark,onOpen}:{
 version:string;summary:string;meta:ReactNode;status:ReactNode;date:ReactNode;mark:ReactNode;onOpen:()=>void;
}) {
 return (<li className="ui-arl-row">
                        <button
                          type="button"
                          className="ui-arl-row__main"
                          data-row="" onClick={onOpen}
                        >
                          <span className="ui-arl-row__label">{mark}
                            <span className="ui-arl-ver ui-arl-num" title={version}>
                              {version}
                            </span>
                            <span className="ui-arl-row__summary" dir="auto" title={summary} data-none={!summary || undefined}>
                              {summary || "—"}
                            </span>
                          </span>
<span className="ui-arl-c-author ui-arl-row__author">{meta}</span><span>{status}</span>
                          <span className="ui-arl-r ui-arl-row__ago ui-arl-num">{date}</span>
                        </button>
                      </li>
);}
export function ReleaseHeading({title,children}:{title:string;children:ReactNode}){
  return (
      <div className="ui-arl-panel__head">
        <h2 className="ui-arl-panel__name" dir="auto">
          {title}
        </h2>
        <p className="ui-arl-panel__meta">
{children}</p></div>);}
