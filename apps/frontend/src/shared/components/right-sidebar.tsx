/**
 * RightSidebar 适配器（affectui 批 6 收编，2026-12-26）：@mox-hub/patterns right-sidebar
 * 实现（dist/components/right-sidebar + chunk-7HDULL7E，版本 0.1.0-alpha.2）原样收编入主仓
 * （shared/components，cost-figure 先例），为批 14 出 patterns 依赖的前置步。
 * API 100% 兼容：RightSidebar / SidebarButtonGroup / SidebarButton / SidebarToggle +
 * RightSidebarProps 类型逐 props 对齐 dist .d.ts；props/DOM 契约不变，消费方只改 import 行
 * （semantic/right-sidebar.ts shim 物理删除）。
 * 本地化改造仅三处：
 * - className 合并：@mox-hub/ui 的 cn → @/lib/utils 的 cn；
 * - RawButton：G 类 R1 禁 shared 直取 components/raw → 文件内本地等价直通钮
 *   （type 默认 button + data-slot="raw-button" 锚点保留，与 @mox-hub/ui 实现逐字等效）；
 * - aui 化触点：发丝边/焦点环对齐 aui clean 语言——SidebarButton / capsule 变体补
 *   focus-visible 焦点环（与 SidebarToggle 既有环同款，a11y 对齐），容器 border-s
 *   border-border/60 沿用（与 --aui-border 同源）。lucide 业务图标原样保留。
 */
import type { ComponentProps, ReactNode } from 'react';
import { PanelRight, PanelRightClose, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

/** 本地直通钮（G 类 R1：shared 禁入 components/raw）——DOM 契约同 RawButton：
 *  type 默认 "button"、无样式基线、data-slot="raw-button" 锚点保留。 */
function RawButton({ type = 'button', ...props }: ComponentProps<'button'>) {
  return <button type={type} data-slot="raw-button" {...props} />;
}

/**
 * RightSidebar - 统一右侧栏容器
 *
 * 与主内容区完全左右并列（flex 行内），通过 `hidden` 实现侧边栏整体收起/展开，
 * 行为与任务详情页一致：收起时不占位（不是浮层/覆盖）。
 */
export interface RightSidebarProps extends ComponentProps<'aside'> {
  /** 是否隐藏（收起）侧边栏 */
  hidden?: boolean;
  /** 宽度，默认 360px（F 类 F4.2：全站唯一档，320 档已废除） */
  width?: number | string;
}

export function RightSidebar({ hidden, width = 360, className, children, ...rest }: RightSidebarProps) {
  return (
    <aside
      hidden={hidden}
      style={typeof width === 'number' ? { width: `${width}px` } : { width }}
      className={cn(
        'shrink-0 overflow-y-auto border-s border-border/60 bg-background/50 backdrop-blur-md',
        className,
      )}
      {...rest}
    >
      <div className="flex flex-col gap-3 px-3 py-3">{children}</div>
    </aside>
  );
}

/**
 * SidebarButtonGroup - 侧边栏顶部按钮组区域
 * 所有按钮固定在一行内显示（横向排列，不换行）。
 */
export function SidebarButtonGroup({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn('flex items-center justify-start gap-1.5 whitespace-nowrap', className)}>{children}</div>;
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
  variant,
  className,
  type,
  ...rest
}: {
  icon: LucideIcon;
  label: string;
  onClick?: () => void;
  variant?: 'icon' | 'capsule';
} & Omit<ComponentProps<'button'>, 'children'>) {
  if (variant === 'capsule') {
    return (
      <RawButton
        type={type}
        onClick={onClick}
        aria-label={label}
        title={label}
        className={cn(
          'inline-flex h-7 shrink-0 items-center gap-1 px-2.5 text-xs font-medium whitespace-nowrap rounded-full border border-border bg-transparent text-foreground transition-colors hover:bg-accent hover:text-foreground',
          'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring/40',
          className,
        )}
        {...rest}
      >
        <Icon className="size-3.5 shrink-0" />
        <span className="truncate">{label}</span>
      </RawButton>
    );
  }
  return (
    <RawButton
      type={type}
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex size-7 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground',
        'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring/40',
        className,
      )}
      {...rest}
    >
      <Icon className="size-3.5 shrink-0" />
    </RawButton>
  );
}

/**
 * SidebarToggle - 右侧栏展开/收起开关
 * 图标随状态切换：展开时显示“展开态”图标，收起时显示“收起态”图标。
 */
export function SidebarToggle({ open, onToggle, className }: { open: boolean; onToggle: () => void; className?: string }) {
  return (
    <RawButton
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
    </RawButton>
  );
}
