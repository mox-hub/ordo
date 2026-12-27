import { CommandPaletteProvider } from '@/shared/command-palette/command-palette-provider';
import { useAppCommands } from '@/shared/command-palette/use-app-commands';
import { GlobalCreateDialog } from '@/shared/components/global-create-dialog';
import { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import { Button } from '@/components/aui/button';
import { TextField as Input } from '@/components/aui/text-field';
import { Dialog } from '@/components/aui/dialog';
import { Menu } from 'lucide-react';
import '@/shared/layout/affectui/app-shell.css';
import '@/shared/layout/affectui/collection.css';
import '@/shared/layout/affectui/preferences.css';
import '@/shared/layout/affectui/account.css';
import './settings.css';
import { TONE_DOT_CLASS, type StatusTone } from '@/shared/status/status-visuals';
import { readHistoryIdx, resolveBackSteps } from '@/shared/lib/history-back';
import { useGitToolStatus } from '@/modules/git/hooks/use-git-tool';
import { ArrowLeft, Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { SETTINGS_NAV_GROUPS, type SettingsNavItem } from '../settings-nav';
import { CORE_AI_PAGE_IDS } from '@/shared/layout/ai-identifiers';

interface RenderedNavItem extends SettingsNavItem {
  label: string;
}

interface RenderedNavGroup {
  label: string;
  items: RenderedNavItem[];
}

/**
 * 业务层产出的状态点描述（批 12 affectui 化：导航状态点自绘小圆点，
 * tone → class 由 `shared/status/status-visuals` 的 TONE_DOT_CLASS 唯一词表持有）。
 *
 * 状态色链路遵 §19.5 的分工：这里只做**业务层映射**（导航状态 → tone）。
 *   loading = default（灰 + 动画）    ok = success（绿，就绪）
 *   down    = danger（红，不可用·需处理）  idle = default（灰，未接入或无人在线——中性，非错误）
 *
 * §8.5#4 要求「不得只靠颜色传达状态」，故 `label` 必填——经 title + sr-only 传导。
 * 新增状态点前先确认该状态有真实数据源（§9.1 禁假常量），再由本文件的映射块选档。
 */
interface NavDot {
  tone: StatusTone;
  label: string;
  loading?: boolean;
}

interface SettingsNavItemLinkProps {
  item: RenderedNavItem;
  dot?: NavDot;
}

function SettingsNavItemLink({ item, dot }: SettingsNavItemLinkProps) {
  const Icon = item.icon;

  return (
    <NavLink
      to={item.to}
      end
      className="ui-as-side__item"
    >
      <Icon size={16} className="shrink-0" />
      <span className="ui-as-side__text">{item.label}</span>
      {dot && (
        <span
          className="flex shrink-0 items-center"
          title={dot.label}
          data-ai-role="status"
        >
          <span
            aria-hidden="true"
            className={cn(
              'size-1.5 rounded-full',
              TONE_DOT_CLASS[dot.tone],
              dot.loading && 'animate-pulse',
            )}
          />
          <span className="sr-only">{dot.label}</span>
        </span>
      )}
    </NavLink>
  );
}

/**
 * 设置页布局：左侧分组式侧边栏（返回应用 + 搜索 + 分组导航），
 * 右侧通过 <Outlet /> 渲染各设置子路由（见 sections/ 目录）。
 */
export function SettingsPage() {
  const commands = useAppCommands();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const { data: gitStatus, isLoading: gitStatusLoading } = useGitToolStatus();

  const groups = useMemo<RenderedNavGroup[]>(
    () =>
      SETTINGS_NAV_GROUPS.map((group) => ({
        label: t(group.labelKey),
        items: group.items.map((item) => ({ ...item, label: t(item.labelKey) })),
      })),
    [t],
  );

  // 业务层映射：status → tone + 文案（§19.5 上层；tone → class 由语义组件内的 tone.ts 负责）
  const gitDot: NavDot = gitStatusLoading
    ? { tone: 'default', label: t('settings.gitChecking'), loading: true }
    : gitStatus?.available
      ? { tone: 'success', label: t('settings.gitAvailable') }
      : {
          tone: 'danger',
          label: gitStatus?.error
            ? t('settings.gitUnavailableError', { error: gitStatus.error })
            : t('settings.gitUnavailable'),
        };

  const dotByStatus: Record<'git', NavDot> = {
    git: gitDot,
  };

  // 搜索过滤：按菜单项名称 / 路径过滤，过滤后为空的分组整体隐藏
  const visibleGroups = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return groups;
    return groups
      .map((group) => ({
        ...group,
        items: group.items.filter(
          (item) =>
            item.label.toLowerCase().includes(query) || item.to.toLowerCase().includes(query),
        ),
      }))
      .filter((group) => group.items.length > 0);
  }, [groups, searchQuery]);

  // 记录进入设置页时的历史索引（布局跨子路由切换不卸载，值只记录一次）。
  // 子页切换会不断压入历史记录，navigate(-1) 只会回到上一个设置子页，
  // 故按 resolveBackSteps 的差值一次性跨出设置页（步数含跨出的那一步）。
  const entryHistoryIdxRef = useRef<number | null>(null);
  useEffect(() => {
    if (entryHistoryIdxRef.current === null) {
      entryHistoryIdxRef.current = readHistoryIdx();
    }
  }, []);

  // 返回应用：能回溯到进入前的业务页面则一步跨回，否则回到项目首页
  const handleBackToApp = () => {
    const steps = resolveBackSteps(readHistoryIdx(), entryHistoryIdxRef.current ?? 0);
    if (steps === null) {
      navigate('/app/projects');
      return;
    }
    navigate(-steps);
  };

  const {pathname}=useLocation();
  const [drawer,setDrawer]=useState(false);
  const [narrow,setNarrow]=useState(()=>window.innerWidth<=820);
  const main=useRef<HTMLElement>(null);
  const search=useRef<HTMLInputElement>(null);
  const label=groups.flatMap(g=>g.items).filter(i=>pathname===i.to||pathname.startsWith(i.to+'/')).sort((a,b)=>b.to.length-a.to.length)[0]?.label || t('nav.settings');
  useEffect(()=>{
    const onResize=()=>{setNarrow(window.innerWidth<=820); if(window.innerWidth>820)setDrawer(false);};
    window.addEventListener('resize',onResize);
    return ()=>window.removeEventListener('resize',onResize);
  },[]);
  useEffect(()=>{
    if(main.current)main.current.scrollTop=0;
  },[pathname]);
  const back=<Button icon={<ArrowLeft size={15}/>} size="sm" variant="ghost" onClick={handleBackToApp}
    data-ai-component="settings.global-settings.back" data-ai-action="settings.global-settings.back.click">{t('settings.backToApp')}</Button>;
  const directory=<div className="settings-directory">
    <Input ref={search} size="md" value={searchQuery} onChange={e=>setSearchQuery(e.target.value)}
      onKeyDown={e=>{
        if (e.nativeEvent.isComposing) return;
        if(e.key==='Escape'&&searchQuery){e.preventDefault();e.stopPropagation();setSearchQuery('')}
        if(e.key==='Enter' && visibleGroups[0]?.items[0]){e.preventDefault();navigate(visibleGroups[0].items[0].to);setSearchQuery('');setDrawer(false);}
      }}
      prefix={<Search size={15}/>} placeholder={t('settings.searchPlaceholder')} data-ai-component="settings.search"/>
    <nav className="ui-as-side__nav" aria-label={t('flat.catalog')} onClick={e=>{if((e.target as HTMLElement).closest('a')){setDrawer(false);setSearchQuery('')}}}>
      {!visibleGroups.length && <p role="status" className="settings-missing">{t('flat.settingsNone')}</p>}
      {visibleGroups.map(group=><div className="ui-as-side__group" key={group.label}>
        <h2 className="ui-as-side__label">{group.label}</h2>
        {group.items.map(item=><SettingsNavItemLink key={item.to} item={item} dot={item.status?dotByStatus[item.status]:undefined}/>)}
      </div>)}
    </nav>
  </div>;
  return <CommandPaletteProvider initialCommands={commands}>
    <GlobalCreateDialog/>
    <div className="ui-as settings-screen" data-ai-page={CORE_AI_PAGE_IDS.settings}
    data-ai-component="settings.global-settings" data-ai-role="page">
    {narrow?<header className="settings-mobile-bar">{back}
       <Button variant="secondary" size="sm" onClick={()=>setDrawer(true)} icon={<Menu size={15}/>} aria-label={t('flat.catalog')}>{label}</Button>
       {drawer && <Dialog open onOpenChange={setDrawer} title={t('flat.catalog')} closeLabel={t('common.close')} initialFocus={search}>
          <div className="ui-as settings-mobile-menu">{directory}</div>
       </Dialog>}
    </header>:<aside className="settings-rail">
      <div className="settings-back">{back}</div>{directory}
    </aside>}
    <main ref={main} className="settings-content" data-path={pathname.slice(14)}>
      <div className="settings-section"><Outlet/></div>
    </main>
  </div></CommandPaletteProvider>;
}
