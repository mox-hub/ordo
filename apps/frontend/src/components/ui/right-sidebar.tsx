import type { ReactNode, ComponentProps } from 'react';
import { PanelRight, PanelRightClose, X, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * RightSidebar - 统一右侧栏容器
 *
 * 桌面端（≥ md）：与主内容区完全左右并列（flex 行内），通过 `hidden` 整体收起/展开，收起不占位。
 * 移动端（< md）：作为右侧固定抽屉覆盖显示（不挤占主内容），带遮罩与关闭按钮；
 * 调用方通过 `onRequestClose` 收起（配合默认移动端隐藏初始态）。
 */
export interface RightSidebarProps extends ComponentProps<'aside'> {
  /** 是否隐藏（收起）侧边栏 */
  hidden?: boolean;
  /** 宽度，默认 320px */
  width?: number | string;
  /** 移动端抽屉关闭请求（点击遮罩 / 关闭按钮 / Esc）；不传则仅保持桌面行为 */
  onRequestClose?: () => void;
}

export function RightSidebar({
  hidden,
  width = 320,
  className,
  children,
  onRequestClose,
  ...rest
}: RightSidebarProps) {
  return (
    <>
      {!hidden && onRequestClose ? (
        <button
          type="button"
          aria-label="关闭侧栏"
          className="fixed inset-0 z-30 bg-black/30 md:hidden"
          onClick={onRequestClose}
        />
      ) : null}
      <aside
        hidden={hidden}
        style={{
          ...(typeof width === 'number' ? { width: `${width}px` } : { width }),
          maxWidth: '88vw',
        }}
        className={cn(
          'shrink-0 overflow-y-auto border-l border-border/60 bg-background/50 backdrop-blur-md',
          // 移动端抽屉：脱离文档流固定右侧，避免 320px 侧栏把主内容挤成窄条
          'max-md:fixed max-md:inset-y-0 max-md:right-0 max-md:z-40 max-md:bg-background max-md:shadow-xl',
          className,
        )}
        {...rest}
      >
        {onRequestClose ? (
          <button
            type="button"
            aria-label="关闭侧栏"
            onClick={onRequestClose}
            className="coarse-hit absolute top-2 right-2 z-10 inline-flex size-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground md:hidden"
          >
            <X className="size-4" />
          </button>
        ) : null}
        <div className="flex flex-col gap-3 px-3 py-3">{children}</div>
      </aside>
    </>
  );
}

/**
 * SidebarButtonGroup - 侧边栏顶部按钮组区域
 * 所有按钮固定在一行内显示（横向排列，不换行）。
 */
export function SidebarButtonGroup({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn('flex items-center justify-start gap-1.5 whitespace-nowrap', className)}>
      {children}
    </div>
  );
}

/**
 * SidebarButton - 侧边栏内按钮
 * - 默认形态为圆形图标按钮，固定不展开（对外只展示圆形图标）。
 * - `variant="capsule"` 为固定胶囊形按钮（如“指派 AI”主操作）。
 */
export function SidebarButton({
  icon: Icon,
  label,
  onClick,
  variant = 'icon',
  className,
  type = 'button',
  ...rest
}: {
  icon: LucideIcon;
  label: string;
  onClick?: () => void;
  variant?: 'icon' | 'capsule';
} & Omit<ComponentProps<'button'>, 'children'>) {
  if (variant === 'capsule') {
    return (
      <button
        type={type}
        onClick={onClick}
        aria-label={label}
        title={label}
        className={cn(
          'inline-flex h-7 shrink-0 items-center gap-1 px-2.5 text-xs font-medium whitespace-nowrap rounded-full border border-border bg-transparent text-foreground transition-colors hover:bg-accent hover:text-foreground pointer-coarse:min-h-11',
          className,
        )}
        {...rest}
      >
        <Icon className="size-3.5 shrink-0" />
        <span className="truncate">{label}</span>
      </button>
    );
  }
  return (
    <button
      type={type}
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex size-7 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground pointer-coarse:min-h-11 pointer-coarse:min-w-11',
        className,
      )}
      {...rest}
    >
      <Icon className="size-3.5 shrink-0" />
    </button>
  );
}

/**
 * SidebarToggle - 右侧栏展开/收起开关
 * 图标随状态切换：展开时显示“展开态”图标，收起时显示“收起态”图标。
 */
export function SidebarToggle({
  open,
  onToggle,
  className,
}: {
  /** 侧边栏当前是否展开 */
  open: boolean;
  onToggle: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={open ? '收起侧边栏' : '展开侧边栏'}
      title={open ? '收起侧边栏' : '展开侧边栏'}
      aria-pressed={open}
      className={cn(
        'inline-flex size-7 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring/40',
        className,
      )}
    >
      {open ? <PanelRightClose className="size-3.5" /> : <PanelRight className="size-3.5" />}
    </button>
  );
}
