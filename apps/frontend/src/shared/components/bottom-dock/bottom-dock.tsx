/**
 * BottomDock - 底部 Dock（affectui 批 6 导航壳重皮，2026-12-26）：视觉 aui 化（clean
 * 语言；--aui- token 与 Ordo 语义 token 同源，见 index.css 映射表），dock 项排布/开关
 * 交互零变化：自动显隐判定、键盘可达性、data-dock-root / data-dock-visible /
 * data-testid 契约逐字保留（e2e shell.spec 依赖）。叶子件 aui 化：Badge（计数徽章，
 * 99+ 折叠由 aui count 内建）、Separator（竖向发丝分隔线）；Tooltip 沿 aui（批前已是）。
 */
import { useState, useRef, useEffect, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion } from 'motion/react';
import { Bell, Search, Sun, Moon, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Tooltip } from '@/components/aui/tooltip';
import { Badge, type BadgeTone } from '@/components/aui/badge';
import { Separator } from '@/components/aui/separator';
import { DockUserPopover } from './dock-user-popover';
import { useAppStore, type DockItemId } from '@/infrastructure/store/app-store';
import { DOCK_ROOT_ATTR } from '@/shared/lib/floating-layers';
import { useTheme } from '@/shared/theme/theme-context';
import { useUnreadNotificationsCount } from '@/modules/notification/hooks/use-notifications';
import { OPEN_COMMAND_PALETTE_EVENT } from '@/shared/command-palette/open-command-palette-event';
import { formatComboForDisplay } from '@/shared/hotkeys/hotkey-utils';
import { getEffectiveCombo } from '@/shared/hotkeys/hotkey-store';

export interface BottomDockProps {
  /**
   * 预览态：取消 `fixed` 定位，改为随容器排布，供设置页「Dock 栏」内嵌展示。
   * 交互保持真实（所见即所得）——预览里点按钮就是真操作，便于直接试用配置结果。
   */
  preview?: boolean;
}

/**
 * Dock 功能按钮（原 ui/app-dock 的 AppDockItem 内联收编，2026-09-29 dock 清退归一）：
 * Tooltip + spring 动效 + 徽章，motion props、类名、徽章 tone 与原实现逐字等效。
 * 必须留在模块级——组件函数内定义会让每次渲染产生新组件类型，导致子树重挂载。
 */
interface DockActionButtonProps {
  label: string;
  badge?: number | string;
  badgeTone?: 'destructive' | 'primary' | 'warning';
  onClick: () => void;
  testId: string;
  children: ReactNode;
}

/** 旧 badgeTone 三档 → aui Badge tone 映射（destructive→danger；primary 旧为深底实心、
 *  aui 无对应档，就近落 info；warning 同名直落）。 */
const BADGE_TONE_MAP: Record<'destructive' | 'primary' | 'warning', BadgeTone> = {
  destructive: 'danger',
  primary: 'info',
  warning: 'warning',
};

function DockActionButton({
  label,
  badge,
  badgeTone = 'destructive',
  onClick,
  testId,
  children,
}: DockActionButtonProps) {
  return (
    <Tooltip content={label} side="top" offset={8}>
      <motion.button
        type="button"
        whileHover={{ scale: 1.12, y: -2 }}
        whileTap={{ scale: 0.92, y: 0 }}
        transition={{ type: 'spring', stiffness: 400, damping: 25 }}
        onClick={onClick}
        data-testid={testId}
        className={cn(
          'relative flex size-9 shrink-0 items-center justify-center rounded-full',
          'text-muted-foreground hover:text-foreground transition-colors',
          'hover:bg-accent/70 active:bg-accent',
        )}
      >
        {children}
        {badge !== undefined && badge !== null && (
          /* aui Badge：数字走 count（99+ 折叠内建），非数字（如文本徽章）走 children；
             绝对定位锚定按钮右上角（.ui-bdgc 未设 position，工具类可落） */
          <Badge
            tone={BADGE_TONE_MAP[badgeTone]}
            count={typeof badge === 'number' ? badge : undefined}
            className="absolute -top-1 -right-1"
          >
            {typeof badge === 'number' ? undefined : badge}
          </Badge>
        )}
      </motion.button>
    </Tooltip>
  );
}

export function BottomDock({ preview = false }: BottomDockProps = {}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { resolvedMode, toggleTheme } = useTheme();
  const openCreateDialog = useAppStore((s) => s.openCreateDialog);
  const dockItems = useAppStore((s) => s.dockItems);
  const { data: unreadCount = 0 } = useUnreadNotificationsCount();

  /**
   * 自动隐藏（默认）：平时只留徽章栏贴底，鼠标靠近底部区域才浮出 Dock，
   * 鼠标不脱离该区域就一直保持显示。
   *
   * - 预览态强制常显（否则设置页里看不见 Dock，预览失去意义）；
   * - 输入栏展开时不隐藏（正在输入，收起来会打断操作）；
   * - 键盘可达性：焦点进入 Dock 时同样浮出（见下方 onFocus），避免 Tab 落到不可见按钮上。
   */
  const dockAlwaysVisible = useAppStore((s) => s.dockAlwaysVisible);
  const [dockRevealed, setDockRevealed] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const autoHide = !preview && !dockAlwaysVisible;
  const dockVisible = !autoHide || dockRevealed;

  /**
   * 「靠近区域」= Dock 自身包围盒向外扩 APPROACH_PX、并向下延伸到视口底边。
   *
   * 刻意**不用透明热区元素**：那会在页面底部压出一条看不见却吞点击的条带，
   * 覆盖范围内的页面元素全部点不动。改为收起态监听 document 的 mousemove 做区域判定，
   * 页面可点区域零损失；指针一旦离开区域立即收起（含移出窗口）。
   *
   * 包围盒取自**根节点**：它的盒高就是胶囊高度，不受收起动画那层 transform 影响，
   * 因此浮出/收起不会让区域抖动。输入栏展开时胶囊变宽，区域随包围盒自动变大。
   */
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
      setDockRevealed(isInsideRegion(e.clientX, e.clientY));
    };
    const handleMouseLeaveWindow = () => setDockRevealed(false);

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseleave', handleMouseLeaveWindow);
    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseleave', handleMouseLeaveWindow);
    };
  }, [autoHide]);

  // 全局命令面板快捷触发：走命令式 CustomEvent（不伪造键位事件，
  // 天然兼容用户在设置 · 快捷键中的自定义改键）
  const handleOpenSearch = () => {
    window.dispatchEvent(new CustomEvent(OPEN_COMMAND_PALETTE_EVENT));
  };

  /**
   * Dock 功能按钮注册表：渲染由 store 的 `dockItems`（可见项 + 顺序）驱动，
   * 设置页「Dock 栏」可增删与排序（见 settings/pages/sections/dock-section.tsx）。
   */
  const dockActions: Record<
    DockItemId,
    {
      label: string;
      node: ReactNode;
      badge?: number | string;
      badgeTone?: 'destructive' | 'primary' | 'warning';
      onClick: () => void;
    }
  > = {
    create: {
      label: t('dock.new'),
      node: <Plus className="size-4" />,
      // 统一创建面板（6 类：任务/缺陷/文档/项目/里程碑/AI 创建），由 ShellLayout 全局挂载
      onClick: () => openCreateDialog({ type: 'task' }),
    },
    search: {
      label: `${t('dock.search')} (${formatComboForDisplay(getEffectiveCombo('command-palette') ?? 'mod+k').join(' ')})`,
      node: <Search className="size-4" />,
      onClick: handleOpenSearch,
    },
    notifications: {
      label: t('nav.notifications'),
      node: <Bell className="size-4" />,
      badge: unreadCount > 0 ? (unreadCount > 99 ? '99+' : unreadCount) : undefined,
      badgeTone: 'destructive',
      onClick: () => navigate('/app/notifications'),
    },
    theme: {
      label: resolvedMode === 'dark' ? t('dock.lightMode') : t('dock.darkMode'),
      node:
        resolvedMode === 'dark' ? (
          <Sun className="size-4 text-accent-yellow" />
        ) : (
          <Moon className="size-4" />
        ),
      onClick: toggleTheme,
    },
  };

  return (
    <div
      ref={rootRef}
      {...{ [DOCK_ROOT_ATTR]: '' }}
      data-dock-visible={dockVisible ? 'true' : 'false'}
      // 键盘可达性：焦点进入即浮出；焦点仍在 Dock 内部（按钮之间移动）时不收起
      onFocus={() => setDockRevealed(true)}
      onBlur={(e) => {
        const next = e.relatedTarget as Node | null;
        if (next && e.currentTarget.contains(next)) return;
        setDockRevealed(false);
      }}
      className={cn(
        'select-none',
        // 预览态需保留定位上下文：上方指标徽章以 absolute bottom-full 锚定于此
        preview
          ? 'relative mx-auto w-fit'
          : 'fixed bottom-4 left-1/2 -translate-x-1/2 z-overlay',
        // 收起态整棵子树退出命中测试：根节点盒（=胶囊布局盒，opacity-0 但仍占位）
        // 仍压在底部中央，若不关命中，这层 z-40 的隐形条带会拦截下方元素的首次点击。
        // 浮出判定走 document mousemove 坐标，不受 pointer-events 影响。
        !dockVisible && 'pointer-events-none',
      )}
    >
      {/* Dock 主体容器（收起态下沉淡出；外层包一层承载位移，
          避免与 framer-motion 的 layout 动画争夺 transform） */}
      <div
        data-testid="dock-capsule"
        className={cn(
          'transition-all duration-normal ease-out',
          !dockVisible && 'pointer-events-none translate-y-3 opacity-0',
        )}
      >
      <motion.div
        layout
        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
        className={cn(
          'relative flex h-12 items-center rounded-full border border-border/60 shadow-xs backdrop-blur-xl',
          'transition-colors duration-normal',
          'w-auto bg-popover/90 px-2.5 py-1',
        )}
      >
        <motion.div
          key="standard-dock"
          className="flex items-center gap-1 whitespace-nowrap"
        >
              {/* ① 人类控制面：定制化工作区 & 真实身份 Popover */}
              <DockUserPopover />

              {/* aui Separator 竖向发丝线（0.5px，行内 16px 高）替代自绘 1px 条 */}
              <Separator orientation="vertical" className="mx-1" />

              {/* ② 常用全局操作（可见项与顺序由「设置 · Dock 栏」决定） */}
              {dockItems.map((id) => {
                const action = dockActions[id];
                if (!action) return null;
                return (
                  <DockActionButton
                    key={id}
                    label={action.label}
                    badge={action.badge}
                    badgeTone={action.badgeTone}
                    onClick={action.onClick}
                    testId={`dock-item-${id}`}
                  >
                    {action.node}
                  </DockActionButton>
                );
              })}

              {dockItems.length > 0 && (
                <Separator orientation="vertical" className="mx-1" />
              )}

        </motion.div>
      </motion.div>
      </div>
    </div>
  );
}
