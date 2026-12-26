/**
 * TabBar - 浏览器式 Tab 栏组件（affectui 批 6 导航壳重皮，2026-12-26）
 * 参考: refers/Ordo/TABS_SYSTEM.md
 *
 * 支持：
 * - 固定标签页（pinned）：不可关闭、hover 不显示关闭按钮、固定在左侧
 * - 右键菜单：固定/取消固定、关闭、关闭其他、关闭右侧、关闭全部
 *
 * 迁移账（empty-state / cost-figure 先例）：实体自 components/semantic/tab-bar.tsx 迁入
 * shared/components（semantic/ 冻结门禁出清未迁移实体），消费方只改 import 行
 * （shell-layout / registry 路径同步登记）。
 * 重皮口径（D1：IA 不变、视觉 aui 化）——标签页 IA 与交互零变化：开/关/切换/固定/
 * 右键菜单 / route-preview 触发链逐字保留，data-pinned 契约保留。视觉走 clean 语言：
 * sidebar-* 着色降为中性 ink/muted/border（与 --aui-ink / --aui-muted / --aui-border
 * 同源的语义 token，见 index.css 映射表），发丝边 + 克制留白；叶子件 aui 化：
 * Button（滚动/新建/关闭钮）+ Tooltip（滚动/新建钮 hover 名，原 title 升级为 aui
 * 走廊 tooltip）；Badge / kbd 无候选槽（标签页无计数徽章/快捷键位），不硬造。
 */

import { useRef, useState, useEffect } from 'react';
import {
  X,
  FolderKanban,
  Pin,
  PinOff,
  XCircle,
  PanelRightClose,
  Ban,
} from 'lucide-react';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  Add01Icon,
  Cancel01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { cn } from '@/lib/utils';
import { useTabs, type Tab } from '@/shared/tabs/tabs-context';
// 从独立事件文件取常量（本文件在入口 chunk）：provider 链含 react-markdown
// 与三个模块 API，为拿一个常量把整链拖进首屏是启动提速批清掉的回退点
import { OPEN_COMMAND_PALETTE_EVENT } from '@/shared/command-palette/open-command-palette-event';
import { RoutePreviewTrigger } from '@/shared/route-preview/route-preview-trigger';
import { ContextMenu, type ContextMenuItem } from '@/components/aui/context-menu';
import { Button } from '@/components/aui/button';
import { Tooltip } from '@/components/aui/tooltip';
import { useTranslation } from '@/hooks/useTranslation';

interface TabBarProps {
  className?: string;
}

export function TabBar({ className }: TabBarProps) {
  const { t } = useTranslation();
  const {
    tabs,
    activeTabId,
    switchTab,
    closeTab,
    togglePin,
    closeOthers,
    closeRight,
    closeAll,
  } = useTabs();
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  // 固定页固定在左侧，其余保持原顺序
  const orderedTabs = [...tabs.filter((tab) => tab.pinned), ...tabs.filter((tab) => !tab.pinned)];

  // 检查滚动状态
  const checkScroll = () => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const { scrollLeft, scrollWidth, clientWidth } = container;
    setCanScrollLeft(scrollLeft > 0);
    setCanScrollRight(scrollLeft + clientWidth < scrollWidth - 1);
  };

  useEffect(() => {
    checkScroll();
    const container = scrollContainerRef.current;
    if (container) {
      container.addEventListener('scroll', checkScroll);
      window.addEventListener('resize', checkScroll);
      return () => {
        container.removeEventListener('scroll', checkScroll);
        window.removeEventListener('resize', checkScroll);
      };
    }
  }, [tabs]);

  const scroll = (direction: 'left' | 'right') => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const scrollAmount = 200;
    container.scrollBy({
      left: direction === 'left' ? -scrollAmount : scrollAmount,
      behavior: 'smooth',
    });
  };

  // 打开命令面板（模拟添加标签页功能）：provider 挂载了对应监听
  const handleAddTab = () => {
    window.dispatchEvent(new CustomEvent(OPEN_COMMAND_PALETTE_EVENT));
  };

  return (
    <div className={cn('relative flex h-10 items-center bg-transparent pl-0 gap-1', className)}>
      {/* Left scroll button */}
      {canScrollLeft && (
        <Tooltip content="向左滚动标签栏" side="bottom" delay={300}>
          <Button
            variant="ghost"
            size="sm"
            icon={<HugeiconsIcon icon={ChevronLeftIcon} size={14} />}
            className="absolute left-1 z-sticky shrink-0"
            aria-label="向左滚动标签栏"
            onClick={() => scroll('left')}
          />
        </Tooltip>
      )}

      {/* Tabs container */}
      <div
        ref={scrollContainerRef}
        className="flex h-full items-center gap-1 overflow-x-auto scrollbar-hide px-1"
        style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
      >
        {orderedTabs.length === 0 ? (
          /* Empty state - show placeholder */
          <div className="flex items-center gap-1.5 px-2 text-xs font-medium text-muted-foreground/60">
            <FolderKanban className="h-4 w-4" />
            <span>{t('shell.noTabsOpen', 'No tabs open')}</span>
          </div>
        ) : (
          orderedTabs.map((tab) => {
            const absoluteIndex = tabs.findIndex((tt) => tt.id === tab.id);
            // 右侧是否存在“可关闭（非固定）”标签
            const canCloseRight = tabs
              .slice(absoluteIndex + 1)
              .some((tt) => !tt.pinned && tt.closable);
            return (
              <TabItem
                key={tab.id}
                tab={tab}
                isActive={tab.id === activeTabId}
                onClick={() => switchTab(tab.id)}
                onClose={() => closeTab(tab.id)}
                onTogglePin={() => togglePin(tab.id)}
                onCloseOthers={() => closeOthers(tab.id)}
                onCloseRight={() => closeRight(tab.id)}
                onCloseAll={closeAll}
                canCloseRight={canCloseRight}
              />
            );
          })
        )}
      </div>

      {/* Right scroll button */}
      {canScrollRight && (
        <Tooltip content="向右滚动标签栏" side="bottom" delay={300}>
          <Button
            variant="ghost"
            size="sm"
            icon={<HugeiconsIcon icon={ChevronRightIcon} size={14} />}
            className="absolute right-10 z-sticky shrink-0"
            aria-label="向右滚动标签栏"
            onClick={() => scroll('right')}
          />
        </Tooltip>
      )}

      {/* Add tab button */}
      <Tooltip content={t('tabs.add', 'Add tab')} side="bottom" delay={300}>
        <Button
          variant="ghost"
          size="sm"
          icon={<HugeiconsIcon icon={Add01Icon} size={14} />}
          className="absolute right-1.5 z-sticky shrink-0"
          onClick={handleAddTab}
          aria-label={t('tabs.add', 'Add tab')}
        />
      </Tooltip>
    </div>
  );
}

// Single Tab Item - 胶囊样式（clean 语言：中性 ink + 发丝边，激活态浮起）
interface TabItemProps {
  tab: Tab;
  isActive: boolean;
  onClick: () => void;
  onClose: () => void;
  onTogglePin: () => void;
  onCloseOthers: () => void;
  onCloseRight: () => void;
  onCloseAll: () => void;
  canCloseRight: boolean;
}

function TabItem({
  tab,
  isActive,
  onClick,
  onClose,
  onTogglePin,
  onCloseOthers,
  onCloseRight,
  onCloseAll,
  canCloseRight,
}: TabItemProps) {
  const { t } = useTranslation();
  const Icon = tab.statusIcon ?? tab.icon;
  const translatedTitle = tab.titleKey ? t(tab.titleKey) : tab.title;
  const fullTitle = translatedTitle;

  // 右键菜单项（针对当前标签页动态生成；aui ContextMenuItem：separatorAfter→divider、destructive→danger、onClick→onSelect）
  const menuItems: ContextMenuItem[] = [
    {
      label: tab.pinned ? t('tabs.unpin') : t('tabs.pin'),
      icon: tab.pinned ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />,
      onSelect: onTogglePin,
      divider: true,
    },
    {
      label: t('tabs.close'),
      icon: <X className="h-4 w-4" />,
      disabled: !tab.closable || !!tab.pinned,
      onSelect: onClose,
    },
    {
      label: t('tabs.closeOthers'),
      icon: <XCircle className="h-4 w-4" />,
      onSelect: onCloseOthers,
    },
    {
      label: t('tabs.closeRight'),
      icon: <PanelRightClose className="h-4 w-4" />,
      disabled: !canCloseRight,
      onSelect: onCloseRight,
    },
    {
      label: t('tabs.closeAll'),
      icon: <Ban className="h-4 w-4" />,
      danger: true,
      onSelect: onCloseAll,
    },
  ];

  return (
    <ContextMenu items={menuItems}>
      {/* 嵌套顺序：ContextMenu（外层 cloneElement）→ RoutePreviewTrigger（透传 props 给
          base-ui Trigger 组合）→ 胶囊 div。若把 hover props 直接展开在 div 上再交给
          ContextMenu 克隆，其 config.ref 会覆盖 PreviewCard 的触发 ref，卡片不弹。 */}
      <RoutePreviewTrigger
        path={tab.path}
        title={fullTitle}
        icon={Icon ?? undefined}
        side="bottom"
      >
        <div
          className={cn(
            'group/tab flex h-7 max-w-50 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors',
            'border',
            tab.pinned
              ? 'border-border/60 bg-accent/40'
              : 'border-transparent',
            'hover:border-border/60 hover:bg-accent/50',
            isActive
              ? 'bg-background/95 border-border/70 shadow-xs text-foreground backdrop-blur-xs dark:bg-background/80 dark:border-border/80'
              : 'text-muted-foreground/80',
          )}
          onClick={onClick}
          data-pinned={tab.pinned ? 'true' : undefined}
        >
          {tab.pinned && (
            <Pin className="h-3 w-3 shrink-0 text-muted-foreground/60" />
          )}
          {Icon && (
            <Icon
              className={cn(
                'h-3.5 w-3.5 shrink-0 transition-colors',
                isActive
                  ? 'text-foreground'
                  : 'text-muted-foreground/60 group-hover/tab:text-muted-foreground'
              )}
            />
          )}
          <span
            className={cn(
              'max-w-35 truncate transition-colors text-center',
              isActive
                ? 'text-foreground'
                : 'text-muted-foreground group-hover/tab:text-foreground'
            )}
          >
            {translatedTitle}
          </span>
          {tab.closable && !tab.pinned && (
            <Button
              variant="ghost"
              size="sm"
              icon={<HugeiconsIcon icon={Cancel01Icon} size={14} />}
              className="shrink-0"
              aria-label="关闭标签页"
              onClick={(e) => {
                e.stopPropagation();
                onClose();
              }}
            />
          )}
        </div>
      </RoutePreviewTrigger>
    </ContextMenu>
  );
}
