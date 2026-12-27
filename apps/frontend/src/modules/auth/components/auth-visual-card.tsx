import {useState,type ReactNode} from 'react';
import {useTranslation} from 'react-i18next';
import {Globe, Languages, Moon, Sun, CircleHelp} from 'lucide-react';
import { Dialog } from '@/components/aui/dialog';
import { Button } from '@/components/aui/button';
import { IconButton } from '@/components/aui/icon-button';
import { Logo } from '@/components/brand/logo';
import { useTheme } from '@/shared/theme/theme-context';
import { ServerConfigDialog } from './server-config-dialog';
import { AuthShell } from './auth-shell';

interface AuthVisualCardProps {children: ReactNode; title?:string; isRegister?:boolean; aiPage?:string}
export function AuthVisualCard({children,title,isRegister=false,aiPage}:AuthVisualCardProps) {
  const {t,i18n}=useTranslation();
  const {resolvedMode,toggleTheme}=useTheme();
  const [server,setServer]=useState(false);
  const [help,setHelp]=useState(false);
  const zh=i18n.language?.startsWith('zh');
  return <AuthShell aiPage={aiPage} header={<>
    <Logo withWordmark size="md" ariaLabel="Ordo"/>
    <div className="entry-buttons">
      <Button size="sm" variant="ghost" icon={<Languages size={15}/>} aria-label={t('flat.authChangeLanguage')} onClick={()=>i18n.changeLanguage(zh?'en':'zh-CN')}>{zh?'简体中文':'English'}</Button>
      <IconButton icon={resolvedMode==='dark'?<Sun size={16}/>:<Moon size={16}/>} label={t('flat.authChangeTheme')} onClick={toggleTheme}/>
    </div>
  </>} footer={<>
    <Button variant="ghost" size="sm" icon={<Globe size={14}/>} onClick={()=>setServer(true)}>{t('flat.authEndpoint')}</Button>
    <Button variant="ghost" size="sm" icon={<CircleHelp size={14}/>} onClick={()=>setHelp(true)}>{t('flat.authHelp')}</Button>
  </>}>
    <h1 className="ui-obw-title">{title||t(isRegister?'flat.registerTitle':'flat.authTitle')}</h1>
    <p className="ui-obw-sub">{t(isRegister?'flat.registerIntro':'flat.authIntro')}</p>
    <div className="ui-obw-form">{children}</div>
    <ServerConfigDialog open={server} onOpenChange={setServer}/>
    <Dialog open={help} onOpenChange={setHelp} closeLabel={t('common.close')} title={t('flat.authGuide')}>
      <div className="space-y-4 text-sm"><p>{t('flat.authLocal')}</p><p>{t('flat.authRemote')}</p><p>{t('flat.authFirst')}</p></div>
    </Dialog>
  </AuthShell>
}
