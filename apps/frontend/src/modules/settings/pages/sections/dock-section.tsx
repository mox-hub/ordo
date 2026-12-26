/**
 * Dock 栏设置子页 —— 底部协同交互面的个性化配置。
 *
 * 三部分（自上而下）：
 * ① 实时预览：内嵌**完整 Dock 栏本体**（同一个 `BottomDock`，仅切到预览定位态），
 *    下方任何配置改动即时反映在预览里，无需离开页面反复确认；
 * ② 功能按钮：勾选显示哪些全局操作，并用上下箭头调整它们在 Dock 中的排列顺序；
 * ③ 常驻 AI 助手：选择哪些 AI 同事常驻在 Dock 右侧，一个不屏蔽 = 全部展示；
 *    **默认助手（小周）固定首位且不可关闭**——它是主协同助手，必须始终在场。
 *
 * 持久化走 app-store（zustand persist），与侧边栏的 `sidebarItemVisibility` 同款机制——
 * 属设备级 UI 偏好，不进后端配置。改动即时生效并落盘，无「保存」按钮。
 *
 * 批 12 affectui 化：PageShell/SettingsHeader/SectionScrubber/SettingsSectionCard/
 * SettingsFieldRow 退役，版式 = settings-* 屏「标题+副题 + 行卡」自绘（scrubber 导航
 * 职责由设置页左侧栏承担；data-testid 契约逐字保留）。
 */
import { Button } from '@/components/aui/button';
import { Switch } from '@/components/aui/switch';
import { FavoriteToggle } from '@/shared/components/favorite-toggle';
import { useTranslation } from 'react-i18next';
import {
  Bell,
  ChevronDown,
  ChevronUp,
  Eye,
  LayoutList,
  PanelBottom,
  Plus,
  RotateCcw,
  Search,
  SunMoon,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  DOCK_ITEM_IDS,
  useAppStore,
  type DockItemId,
} from '@/infrastructure/store/app-store';
import { BottomDock } from '@/shared/components/bottom-dock';
import { GlobalCreateDialog } from '@/shared/components/global-create-dialog';

const DOCK_ITEM_ICONS: Record<DockItemId, LucideIcon> = {
  create: Plus,
  search: Search,
  notifications: Bell,
  theme: SunMoon,
};

const DOCK_ITEM_LABEL_KEYS: Record<DockItemId, string> = {
  create: 'settings.dockItemCreate',
  search: 'settings.dockItemSearch',
  notifications: 'settings.dockItemNotifications',
  theme: 'settings.dockItemTheme',
};

/** Dock 栏设置子页：功能按钮显隐与排序 */
export function DockSettingsSection() {
  const { t } = useTranslation();

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-6 py-8">
      {/* 页头（screens 安静形态） */}
      <header className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-1 flex size-6 shrink-0 items-center justify-center rounded-md bg-accent-blue/10 text-accent-blue">
            <LayoutList className="size-4" />
          </span>
          <div className="min-w-0">
            <h1 className="text-2xl font-medium leading-normal text-foreground">
              {t('settings.dock')}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">{t('settings.dockDesc')}</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <FavoriteToggle label={t('settings.dock').trim()} />
        </div>
      </header>
      <DockPreviewCard />
      <DockDisplayCard />
      <DockActionsCard />
      {/* 设置页不在 ShellLayout 内，预览里的「新建」需要一个就近的宿主 */}
      <GlobalCreateDialog />
    </div>
  );
}

/** 行卡头（屏版式 section 头：图标 + 标题 + 描述） */
function CardHead({
  icon: Icon,
  iconClass,
  title,
  description,
}: {
  icon: LucideIcon;
  iconClass: string;
  title: string;
  description?: string;
}) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-border/60 px-5 py-4">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <Icon className={cn('size-4 shrink-0', iconClass)} />
          <h2 className="text-sm font-medium text-foreground">{title}</h2>
        </div>
        {description ? (
          <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
        ) : null}
      </div>
    </div>
  );
}

/** 显示方式：常驻显示 / 自动隐藏（平时只留徽章栏贴底，鼠标靠近才浮出） */
function DockDisplayCard() {
  const { t } = useTranslation();
  const dockAlwaysVisible = useAppStore((s) => s.dockAlwaysVisible);
  const setDockAlwaysVisible = useAppStore((s) => s.setDockAlwaysVisible);

  return (
    <section id="dock-display" aria-label={t('settings.dockDisplayTitle')} className="rounded-xl border border-border bg-card">
      <CardHead
        icon={PanelBottom}
        iconClass="text-accent-green"
        title={t('settings.dockDisplayTitle')}
        description={t('settings.dockDisplayDesc')}
      />
      {/* 行卡：label 左 / control 右（screens settings 行形态） */}
      <div className="flex min-h-15 items-center justify-between gap-6 px-5 py-2.5">
        <div className="min-w-0">
          <p className="text-sm font-medium text-foreground">{t('settings.dockAlwaysVisible')}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{t('settings.dockAlwaysVisibleDesc')}</p>
        </div>
        <Switch
          checked={dockAlwaysVisible}
          onChange={(e) => setDockAlwaysVisible(e.target.checked)}
          aria-label={t('settings.dockAlwaysVisible')}
          data-testid="dock-always-visible"
        />
      </div>
    </section>
  );
}

/** 实时预览：内嵌完整 Dock 栏本体，配置改动即时可见 */
function DockPreviewCard() {
  const { t } = useTranslation();

  return (
    <section id="dock-preview" aria-label={t('settings.dockPreviewTitle')} className="rounded-xl border border-border bg-card">
      <CardHead
        icon={Eye}
        iconClass="text-accent-purple"
        title={t('settings.dockPreviewTitle')}
        description={t('settings.dockPreviewDesc')}
      />
      <div className="px-5 py-4">
        <p className="mb-3 text-xs text-content-text-muted">{t('settings.dockPreviewAlwaysOn')}</p>
        {/*
          内嵌真实 Dock（preview 态仅换定位）：上方留出 pt-14 容纳悬浮指标徽章
          （它以 absolute bottom-full 锚定在 Dock 容器顶部之外）。
          不设 overflow-hidden——Dock 胶囊带投影（宪法 §3.6 唯一档 shadow-xs），裁切会削掉磨砂投影。
        */}
        <div className="rounded-xl border border-dashed border-border bg-muted/30 px-4 pb-6 pt-14">
          <BottomDock preview />
        </div>
      </div>
    </section>
  );
}

/** 功能按钮：显隐开关 + 顺序调整（顺序即 Dock 中从左到右的排列） */
function DockActionsCard() {
  const { t } = useTranslation();
  const dockItems = useAppStore((s) => s.dockItems);
  const setDockItemVisible = useAppStore((s) => s.setDockItemVisible);
  const moveDockItem = useAppStore((s) => s.moveDockItem);
  const resetDockSettings = useAppStore((s) => s.resetDockSettings);

  return (
    <section id="dock-actions" aria-label={t('settings.dockActionsTitle')} className="rounded-xl border border-border bg-card">
      <CardHead
        icon={LayoutList}
        iconClass="text-accent-blue"
        title={t('settings.dockActionsTitle')}
        description={t('settings.dockActionsDesc')}
      />
      <div className="px-5 py-4">
        <ul className="divide-y divide-border rounded-lg border border-border">
          {DOCK_ITEM_IDS.map((id) => {
            const Icon = DOCK_ITEM_ICONS[id];
            const visible = dockItems.includes(id);
            const index = dockItems.indexOf(id);
            return (
              <li key={id} className="flex items-center gap-3 p-3">
                <span
                  className={cn(
                    'flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted/60 text-muted-foreground',
                    visible && 'bg-accent-blue-light text-accent-blue',
                  )}
                >
                  <Icon className="size-4" />
                </span>
                <span
                  className={cn(
                    'flex-1 text-sm',
                    visible ? 'text-foreground' : 'text-muted-foreground',
                  )}
                >
                  {t(DOCK_ITEM_LABEL_KEYS[id])}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  className="size-7 p-0"
                  disabled={!visible || index <= 0}
                  onClick={() => moveDockItem(id, -1)}
                  title={t('settings.dockMoveUp')}
                  aria-label={t('settings.dockMoveUp')}
                  data-testid={`dock-move-up-${id}`}
                >
                  <ChevronUp className="size-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="size-7 p-0"
                  disabled={!visible || index === dockItems.length - 1}
                  onClick={() => moveDockItem(id, 1)}
                  title={t('settings.dockMoveDown')}
                  aria-label={t('settings.dockMoveDown')}
                  data-testid={`dock-move-down-${id}`}
                >
                  <ChevronDown className="size-4" />
                </Button>
                <Switch
                  checked={visible}
                  onChange={(e) => setDockItemVisible(id, e.target.checked)}
                  aria-label={`${t(DOCK_ITEM_LABEL_KEYS[id])} ${t('settings.dockVisible')}`}
                  data-testid={`dock-visible-${id}`}
                />
              </li>
            );
          })}
        </ul>

        <div className="mt-4 flex justify-end">
          <Button
            variant="secondary"
            size="sm"
            className="gap-1.5"
            onClick={resetDockSettings}
            data-testid="dock-reset"
          >
            <RotateCcw className="size-3.5" />
            {t('settings.dockReset')}
          </Button>
        </div>
      </div>
    </section>
  );
}
