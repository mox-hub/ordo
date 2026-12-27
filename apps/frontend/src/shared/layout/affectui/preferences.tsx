/* affectUI screens/settings-general.tsx @32459ff · 由 scripts/sync-affectui-screens.mjs 生成 */
import type { ReactNode } from 'react';
import './preferences.css';
export function SettingsGroup({title, hint, children}:{title: ReactNode; hint?: ReactNode; children: ReactNode}) {
 return <section>
        <header className="ui-sg-head">
          <h2>{title}</h2>
{hint && <p>{hint}</p>}
</header><div className="ui-sg-card">{children}</div></section>
}
export function Setting({title, hint, children}:{title:ReactNode;hint?:ReactNode;children: ReactNode}) {
 return (
            <div className="ui-sg-row">
              <span className="ui-sg-label">
                <b>{title}</b>
{hint && <small>{hint}</small>}</span><div className="ui-sg-control">{children}</div></div>);}
export function MemberIdentity({name, secondary, avatar}: {name:string;secondary?: string;avatar: ReactNode}) {
 return (
                    <span role="cell" className="ui-smb-person">
{avatar}
                      <span className="ui-smb-person__text">

                        <b>
                          <span title={name}>{name}</span>

                        </b>
                        {secondary && <small title={secondary}>{secondary}</small>}
                      </span>
                    </span>
);}
