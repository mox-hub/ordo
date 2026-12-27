/**
 * affectUI screens/app-shell.tsx @32459ff · AppShell 的平铺分支。
 * 保留三栏网格、拖动/键盘分隔器、窄屏抽屉与焦点恢复。
 * 页面提供受控右栏，Ordo 接管路由、工作区、搜索、标签和会话。
 */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  SidebarLeftIcon,
  SidebarRightIcon,
  Layers01Icon,
  Search01Icon,
} from '@hugeicons/core-free-icons';
import { useLocation } from 'react-router-dom';
import { useTranslation } from '@/hooks/useTranslation';
import { DockUserPopover } from '@/shared/components/bottom-dock/dock-user-popover';
import { TabBar } from '@/shared/components/tab-bar';
import { formatComboForDisplay } from '@/shared/hotkeys/hotkey-utils';
import { useEffectiveCombo } from '@/shared/hotkeys/hotkey-store';
import { OPEN_COMMAND_PALETTE_EVENT } from '@/shared/command-palette/open-command-palette-event';
import { Resizer } from './affectui/resizer';
import './affectui/app-shell.css';
import './flat-workspace.css';

export interface WorkArea {
  id: string;
  title: ReactNode;
  content: ReactNode;
  close: () => void;
}

interface AppShellProps {
  collapsed: boolean;
  onToggle: () => void;
  navigation: (rail: boolean, dismiss: () => void) => ReactNode;
  panel?: WorkArea;
  children: ReactNode;
}

export function AppShell({ collapsed, onToggle, navigation, children, panel }: AppShellProps) {
  const { t } = useTranslation();
  const root = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const drawerClose = useRef<HTMLButtonElement>(null);
  const paneClose = useRef<HTMLButtonElement>(null);
  const [width, setWidth] = useState(() => window.innerWidth);
  const [drawer, setDrawer] = useState(false);
  const [tabs, setTabs] = useState(false);
  const [resizing, setResizing] = useState(false);
  const [sideW, setSideW] = useState(228);
  const [paneDrag, setPaneDrag] = useState(380);
  const { pathname } = useLocation();
  const narrow = width <= 900;
  const rail = collapsed && !narrow;
  const activeDrawer = narrow && drawer;
  const overlay = narrow ? (drawer ? 'side' : panel ? 'panel' : null) : null;
  const pane = { min: 300, max: Math.max(300, Math.min(620, width - (rail ? 48 : sideW) - 420)) };
  const paneW = Math.min(pane.max, paneDrag);
  const dismiss = () => setDrawer(false);
  const toggleLabel = narrow
    ? t('shell.closeSidebar')
    : rail
      ? t('shell.expandSidebar')
      : t('shell.collapseSidebar');
  const hotkey = formatComboForDisplay(useEffectiveCombo('command-palette') ?? '').join(' ');

  useLayoutEffect(() => {
    const el = root.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const measure = () => {
      setWidth(el.offsetWidth);
      if (el.offsetWidth > 900) setDrawer(false);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const previousOverlay = useRef<typeof overlay>(null);
  useLayoutEffect(() => {
    const was = previousOverlay.current;
    previousOverlay.current = overlay;
    if (overlay === 'side') drawerClose.current?.focus({ preventScroll: true });
    else if (overlay === 'panel') paneClose.current?.focus({ preventScroll: true });
    else if (was === 'side') opener.current?.focus({ preventScroll: true });
  }, [overlay]);

  const currentId = panel?.id;
  const lastPanelId = useRef<string | undefined>(undefined);
  useLayoutEffect(() => {
    const last = lastPanelId.current;
    lastPanelId.current = currentId;
    if (
      last &&
      !currentId &&
      pathname === '/app/issues' &&
      (document.activeElement === document.body ||
        document.activeElement === root.current?.querySelector('main'))
    ) {
      const row = document.getElementById('issue-row-' + last);
      (row ?? root.current?.querySelector<HTMLElement>('main'))?.focus({ preventScroll: true });
    }
  }, [currentId, pathname]);

  useEffect(() => {
    if (!activeDrawer && !panel) return;
    const escape = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.key !== 'Escape') return;
      if (
        document.querySelector(
          'dialog[open], [popover]:popover-open, [role="dialog"][aria-modal="true"]',
        )
      )
        return;
      if (activeDrawer) dismiss();
      else if (
        event.target instanceof Element &&
        !event.target.closest('input,textarea,[contenteditable="true"],[role="menu"]')
      )
        panel?.close();
    };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [activeDrawer, panel]);

  return (
    <div
      ref={root}
      className="ui-as ui-as-app ordo-workspace"
      style={{ '--side-w': sideW + 'px', '--panel-w': paneW + 'px' } as CSSProperties}
      data-collapsed={rail || undefined}
      data-drawer={activeDrawer || undefined}
      data-panel={panel ? 'open' : undefined}
      data-resizing={resizing || undefined}
      data-layout="flat"
      data-ai-component="layout.shell"
      data-ai-role="content"
    >
      <button
        ref={opener}
        type="button"
        className="ui-as-icon-btn ui-as-side-open"
        aria-label={t('shell.openSidebar')}
        aria-expanded={activeDrawer}
        inert={!!overlay || !narrow}
        onClick={() => setDrawer(true)}
      >
        <HugeiconsIcon icon={SidebarLeftIcon} size={16} />
      </button>
      <div className="ui-as-scrim" aria-hidden="true" onClick={activeDrawer ? dismiss : panel?.close} />
      <aside
        className="ui-as-side"
        aria-label={t('shell.mainNav')}
        data-ai-component="layout.sidebar"
        data-ai-role="nav"
        inert={narrow && !activeDrawer}
      >
        <header className="ui-as-side__head">
          <DockUserPopover placement="workspace" />
          <span className="ui-as-side__tools">
            <button
              ref={drawerClose}
              type="button"
              className="ui-as-icon-btn"
              aria-label={toggleLabel}
              title={toggleLabel}
              onClick={narrow ? dismiss : onToggle}
            >
              <HugeiconsIcon icon={SidebarLeftIcon} size={16} />
            </button>
          </span>
        </header>
        <button
          className="ui-as-side__search"
          type="button"
          aria-label={t('nav.search')}
          title={t('nav.search')}
          aria-haspopup="dialog"
          onClick={() => {
            dismiss();
            window.dispatchEvent(new CustomEvent(OPEN_COMMAND_PALETTE_EVENT));
          }}
        >
          <HugeiconsIcon icon={Search01Icon} size={15} />
          <span>{t('nav.search')}</span>
          {hotkey && <kbd>{hotkey}</kbd>}
        </button>
        <nav className="ui-as-side__nav" aria-label={t('shell.mainNav')}>
          {navigation(rail, dismiss)}
        </nav>
        <div className="ui-as-side__foot">
          <button
            type="button"
            className="ui-as-side__item"
            aria-pressed={tabs}
            aria-label={t('flat.tabs')}
            title={t('flat.tabs')}
            onClick={() => {
              setTabs(!tabs);
              dismiss();
            }}
          >
            <HugeiconsIcon icon={Layers01Icon} size={16} />
            <span className="ui-as-side__text">{t('flat.tabs')}</span>
          </button>
          <DockUserPopover placement="account" />
        </div>
      </aside>
      {!narrow && !rail && (
        <Resizer
          edge="left"
          label={t('flat.resizeNav')}
          value={sideW}
          default={228}
          min={200}
          max={336}
          onChange={setSideW}
          onDrag={setResizing}
          root={root}
        />
      )}
      <main className="ui-as-main" inert={!!overlay} tabIndex={-1}>
        {narrow && !/^\/app\/(issues|bugs)(\/|$)/.test(pathname) && (
          <div className="ordo-mobile-head">{t('shell.appName')}</div>
        )}
        {tabs && <TabBar className={narrow && pathname === '/app/issues' ? 'ml-12' : ''} />}
        {children}
      </main>
      {panel && !narrow && (
        <Resizer
          edge="right"
          label={t('flat.resizePanel')}
          value={paneW}
          default={380}
          {...pane}
          onChange={setPaneDrag}
          onDrag={setResizing}
          root={root}
        />
      )}
      {panel && (
        <aside className="ui-as-panel" aria-label={t('flat.preview')} data-ws="" inert={activeDrawer}>
          <header className="ui-as-panel__head">
            <div className="ui-as-panel__title">{panel.title}</div>
            <button
              ref={paneClose}
              className="ui-as-icon-btn"
              type="button"
              aria-label={t('flat.closePreview')}
              title={t('flat.closePreview')}
              onClick={panel.close}
            >
              <HugeiconsIcon icon={SidebarRightIcon} size={16} />
            </button>
          </header>
          <div key={panel.id} className="ui-as-panel__body">
            {panel.content}
          </div>
        </aside>
      )}
    </div>
  );
}
