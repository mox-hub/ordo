/* affectUI screens/settings-profile.tsx @32459ff · 由 scripts/sync-affectui-screens.mjs 生成 */
import type {ReactNode} from 'react';
import './account.css';
export function ProfileRow({label,children}:{label:string;children:ReactNode}){
 return (
            <div className="ui-sp-row">
              <span className="ui-sp-label">
                <b>{label}</b>
              </span>
<span className="ui-sp-control">{children}</span></div>);}
export function IntegrationRow({name,description,logo,status,actions}:{name:string;description:string;logo:ReactNode;status:ReactNode;actions:ReactNode}) {
 return (<div className="ui-as-int-row">{logo}
      <span className="ui-as-int-row__text">
        <span className="ui-as-int-row__name">
          <span className="ui-as-int-row__label" title={name}>
            {name}
          </span>
{status}
        </span>
        {description && (
          <span className="ui-as-int-row__desc" title={description}>
            {description}
          </span>
        )}
      </span>
{actions}</div>);}
