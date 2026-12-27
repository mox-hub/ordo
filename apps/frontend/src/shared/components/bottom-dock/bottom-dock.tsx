import './bottom-dock.css';
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Bell, Search, Sun, Moon, Plus } from 'lucide-react';
import { IconButton } from '@/components/aui/icon-button';
import { Button } from '@/components/aui/button';
import { Tooltip } from '@/components/aui/tooltip';
import { Badge } from '@/components/aui/badge';
import { Separator } from '@/components/aui/separator';
import { DockUserPopover } from './dock-user-popover';
import { useAppStore, type DockItemId } from '@/infrastructure/store/app-store';
import { DOCK_ROOT_ATTR } from '@/shared/lib/floating-layers';
import { useTheme } from '@/shared/theme/theme-context';
import { useUnreadNotificationsCount } from '@/modules/notification/hooks/use-notifications';
import { OPEN_COMMAND_PALETTE_EVENT } from '@/shared/command-palette/open-command-palette-event';
import { formatComboForDisplay } from '@/shared/hotkeys/hotkey-utils';
import { useEffectiveCombo } from '@/shared/hotkeys/hotkey-store';

export interface BottomDockProps {
  /** 设置预览共享操作与快捷键，仅取消固定定位。 */
  preview?: boolean;
}

function moveFocus(event: KeyboardEvent<HTMLDivElement>) {
  if (!(event.target instanceof HTMLElement) || event.target.closest('[popover]')) return;
  const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'))
    .filter(button => !button.closest('[popover]'));
  const index = buttons.indexOf(event.target as HTMLButtonElement);
  if (index < 0 || event.altKey || event.ctrlKey || event.metaKey) return;
  const targets: Record<string, number> = {
    ArrowRight: (index + 1) % buttons.length,
    ArrowLeft: (index + buttons.length - 1) % buttons.length,
    Home: 0,
    End: buttons.length - 1,
  };
  if (event.key === 'Escape') {
    event.preventDefault();
    document.querySelector<HTMLElement>('main')?.focus({ preventScroll: true });
    return;
  }
  const target = targets[event.key];
  if (target === undefined) return;
  event.preventDefault();
  buttons[target].focus({ preventScroll: true });
}

export function BottomDock({ preview = false }: BottomDockProps = {}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { resolvedMode, toggleTheme } = useTheme();
  const openCreateDialog = useAppStore((s) => s.openCreateDialog);
  const dockItems = useAppStore((s) => s.dockItems);
  const { data: unread = 0 } = useUnreadNotificationsCount();
  const createKey = formatComboForDisplay(useEffectiveCombo('create-dialog') ?? '').join(' ');
  const paletteKey = formatComboForDisplay(useEffectiveCombo('command-palette') ?? '').join(' ');
  const dockAlwaysVisible = useAppStore((s) => s.dockAlwaysVisible);
  const [dockRevealed, setDockRevealed] = useState(false);
  const [focused, setFocused] = useState(false);
  const [touch, setTouch] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const autoHide = !preview && !dockAlwaysVisible && !touch;
  const dockVisible = !autoHide || dockRevealed || focused;

  useEffect(() => {
    const media = window.matchMedia?.('(hover: none) and (pointer: coarse)');
    if (!media || preview) return;
    const update = () => setTouch(media.matches);
    update();
    media.addEventListener?.('change', update);
    return () => media.removeEventListener?.('change', update);
  }, [preview]);

  // 原生 dialog 关闭时浏览器在 React 提交期间还焦，React onFocus 可能收不到这次通知。
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const syncFocus = () => queueMicrotask(() => {
      if (root.isConnected) setFocused(root.contains(document.activeElement));
    });
    root.addEventListener('focusin', syncFocus);
    root.addEventListener('focusout', syncFocus);
    return () => {
      root.removeEventListener('focusin', syncFocus);
      root.removeEventListener('focusout', syncFocus);
    };
  }, []);

  // 直接从鼠标坐标计算靠近区域。收起态不占用点击区域，键盘焦点单独保持显示。
  useEffect(() => {
    if (!autoHide) return;
    const APPROACH_PX = 32;

    const isInsideRegion = (x: number, y: number): boolean => {
      const rect = rootRef.current?.getBoundingClientRect();
      if (!rect) return false;
      return (
        x >= rect.left - APPROACH_PX &&
        x <= rect.right + APPROACH_PX &&
        y >= rect.top - APPROACH_PX &&
        y <= window.innerHeight
      );
    };

    const handleMouseMove = (e: MouseEvent) => {
      // 看板卡片可拖动到列底。指针尚在列里或拖动尚未结束时，不要让 Dock 抢走按下事件。
      // 离开列到达底部留白时照常唤出，键盘及常驻模式不受影响。
      const inBoard = e.target instanceof Element && e.target.closest('[data-board-column-body]');
      setDockRevealed(!inBoard && e.buttons === 0 && isInsideRegion(e.clientX, e.clientY));
    };
    const handleMouseLeaveWindow = () => setDockRevealed(false);

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseleave', handleMouseLeaveWindow);
    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseleave', handleMouseLeaveWindow);
    };
  }, [autoHide]);

  const themeLabel = resolvedMode === 'dark' ? t('dock.lightMode') : t('dock.darkMode');
  const notificationLabel = unread ? t('flat.dockNotify', { count: unread }) : t('nav.notifications');
  const actions: Record<DockItemId, ReactNode> = {
    create: (
      <Tooltip content={t('dock.new') + ' · ' + createKey} side="top" offset={10}>
        <IconButton variant="primary" data-testid="dock-item-create" icon={<Plus size={17}/>}
          label={t('dock.new')} title="" onClick={() => openCreateDialog({type:'task'})}/>
      </Tooltip>
    ),
    search: (
      <Button data-testid="dock-item-search" variant="ghost" icon={<Search size={16}/>}
        aria-label={t('dock.search')+' '+paletteKey} title={t('dock.search')+' '+paletteKey}
        iconRight={<kbd>{paletteKey}</kbd>}
        onClick={() => window.dispatchEvent(new CustomEvent(OPEN_COMMAND_PALETTE_EVENT))}>
        {t('flat.dockJump')}
      </Button>
    ),
    notifications: (
      <Tooltip content={notificationLabel} side="top" offset={10}>
        <IconButton data-testid="dock-item-notifications" icon={<Bell size={17}/>}
          label={notificationLabel} title="" onClick={() => navigate('/app/notifications')}/>
      </Tooltip>
    ),
    theme: (
      <Tooltip content={themeLabel} side="top" offset={10}>
        <IconButton data-testid="dock-item-theme" icon={resolvedMode === 'dark' ? <Sun size={17}/> : <Moon size={17}/>}
          label={themeLabel} title="" onClick={toggleTheme}/>
      </Tooltip>
    ),
  };

  return (
    <div ref={rootRef} {...{ [DOCK_ROOT_ATTR]: '' }}
      data-dock-visible={dockVisible ? 'true' : 'false'}
      data-pinned={!autoHide && !preview ? '' : undefined}
      role="toolbar" aria-label={t('flat.dockA11y')}
      onKeyDown={moveFocus}
      onFocus={() => setFocused(true)}
      onBlur={e => {
        if (e.relatedTarget instanceof Node && e.currentTarget.contains(e.relatedTarget)) return;
        setFocused(false);
        setDockRevealed(false);
      }}
      className={['ordo-dock', preview ? 'dock-preview' : 'dock-fixed z-overlay', !dockVisible && 'pointer-events-none'].filter(Boolean).join(' ')}>
      <div data-testid="dock-capsule" className={'dock-tools' + (dockVisible ? '' : ' pointer-events-none opacity-0')}>
        <DockUserPopover/>
        {dockItems.length > 0 && <Separator orientation="vertical" className="mx-1"/>}
        {dockItems.map(id => (
          <div className="dock-action" key={id}>
            {actions[id]}
            {id === 'notifications' && unread > 0 && <span className="dock-count" aria-hidden="true"><Badge tone="danger" count={unread}/></span>}
          </div>
        ))}
      </div>
    </div>
  );
}
