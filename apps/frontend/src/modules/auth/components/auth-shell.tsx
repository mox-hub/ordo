import {cn} from '@/lib/utils';
import '@/shared/layout/affectui/entry.css';
import './entry.css';

interface AuthShellProps {
  header?: React.ReactNode; children:React.ReactNode; footer?:React.ReactNode; visual?:React.ReactNode; className?:string; aiPage?:string;
}
export function AuthShell({header,children,footer,visual,className,aiPage}:AuthShellProps){
 return <div data-ai-page={aiPage} data-ai-role="page" className={cn("ui-obw entry-screen",className)}>
   <header className="ui-obw-top">{header}</header>
   <main className="ui-obw-main"><section className="ui-obw-step">
     {children}
     {visual&&<div className="entry-visual">{visual}</div>}
   </section></main>
   <footer className="ui-obw-foot">{footer}</footer>
 </div>
}
