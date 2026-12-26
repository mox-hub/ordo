/**
 * o-subpage-toolbar —— 详情页顶部工具栏（aui 自建件，D3 登记制）。
 *
 * 来源：affectui screens 视觉语言重排（批 7）——替代 semantic/sub-page-toolbar
 * （@mox-hub/patterns SubPageToolbar）在工单/验收详情页的消费。合同保持：
 * 三段网格（返回+面包屑 | 中段 | 页码器+动作+侧栏开关）；data-ai 协议原位保留
 * （sub-page-toolbar / back-button / pager / sidebar-toggle）。改进：面包屑
 * 链接由缺省 <a href> 升级为 react-router Link（SPA 导航，无整页刷新）。
 */
import { Link } from 'react-router-dom';
import { ArrowLeft, ChevronLeft, ChevronRight, ChevronDown, PanelRight, PanelRightClose } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface OSubPageBreadcrumb {
  label: React.ReactNode;
  to?: string;
}

export interface OSubPageToolbarProps {
  aiId?: string;
  className?: string;
  /** 最左返回按钮；缺省回落浏览器 history.back()（不依赖 router 实例） */
  onBack?: () => void;
  backLabel?: string;
  /** 层级面包屑，ChevronRight 分隔，可点项为 Link，末项高亮 */
  breadcrumbs?: OSubPageBreadcrumb[];
  /** 面包屑末项实体图标（icon 必须取自 entity-icons 唯一源） */
  titleIcon?: React.ReactNode;
  actions?: React.ReactNode;
  pager?: {
    hasPrev: boolean;
    hasNext: boolean;
    onPrev: () => void;
    onNext: () => void;
    /** 当前位置计数，如 "3/12"，缺省显示 "—" */
    position?: React.ReactNode;
  };
  sidebar?: {
    open: boolean;
    onToggle: () => void;
  };
}

function QuietIconButton({
  label,
  disabled,
  onClick,
  children,
  ...rest
}: React.ComponentProps<'button'> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
      {...rest}
    >
      {children}
    </button>
  );
}

export function OSubPageToolbar({
  aiId,
  className,
  onBack,
  backLabel = '返回',
  breadcrumbs,
  titleIcon,
  actions,
  pager,
  sidebar,
}: OSubPageToolbarProps) {
  const handleBack = onBack ?? (() => window.history.back());
  return (
    <header
      className={cn(
        'grid w-full shrink-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 px-5 py-2',
        className,
      )}
      data-ai-component={aiId ? `${aiId}.sub-page-toolbar` : 'ui.sub-page-toolbar'}
      data-ai-role="nav"
    >
      <div className="flex min-w-0 items-center gap-1.5">
        <QuietIconButton
          label={backLabel}
          data-ai-component={aiId ? `${aiId}.back-button` : undefined}
          data-ai-action={aiId ? `${aiId}.back-button.click` : undefined}
          onClick={handleBack}
        >
          <ArrowLeft className="size-4 rtl:-scale-x-100" />
        </QuietIconButton>
        {breadcrumbs && breadcrumbs.length > 0 ? (
          <nav className="flex min-w-0 items-center gap-1 text-xs" aria-label="面包屑">
            {breadcrumbs.map((crumb, index) => {
              const isLast = index === breadcrumbs.length - 1;
              return (
                <span key={index} className="flex min-w-0 items-center gap-1">
                  {index > 0 ? (
                    <ChevronDown className="size-3 shrink-0 -rotate-90 text-muted-foreground/60 rtl:-scale-x-90" aria-hidden />
                  ) : null}
                  {isLast && titleIcon ? <span className="flex shrink-0">{titleIcon}</span> : null}
                  {crumb.to && !isLast ? (
                    <Link
                      to={crumb.to}
                      className="truncate text-muted-foreground transition-colors hover:text-foreground"
                    >
                      {crumb.label}
                    </Link>
                  ) : (
                    <span className={cn('truncate', isLast ? 'font-medium text-foreground' : 'text-muted-foreground')}>
                      {crumb.label}
                    </span>
                  )}
                </span>
              );
            })}
          </nav>
        ) : null}
      </div>
      <div />
      <div className="flex items-center justify-end gap-2">
        {pager ? (
          <div className="flex items-center gap-1" data-ai-component={aiId ? `${aiId}.pager` : undefined}>
            <QuietIconButton
              label="上一条"
              disabled={!pager.hasPrev}
              data-ai-action={aiId ? `${aiId}.pager.prev` : undefined}
              onClick={pager.onPrev}
            >
              <ChevronLeft className="size-4 rtl:-scale-x-100" />
            </QuietIconButton>
            <span className="min-w-12 text-center text-xs tabular-nums text-muted-foreground">
              {pager.position ?? '—'}
            </span>
            <QuietIconButton
              label="下一条"
              disabled={!pager.hasNext}
              data-ai-action={aiId ? `${aiId}.pager.next` : undefined}
              onClick={pager.onNext}
            >
              <ChevronRight className="size-4 rtl:-scale-x-100" />
            </QuietIconButton>
          </div>
        ) : null}
        {actions}
        {sidebar ? (
          <QuietIconButton
            label={sidebar.open ? '隐藏侧栏' : '显示侧栏'}
            aria-pressed={sidebar.open}
            data-ai-component={aiId ? `${aiId}.sidebar-toggle` : undefined}
            data-ai-action={aiId ? `${aiId}.sidebar-toggle.click` : undefined}
            onClick={sidebar.onToggle}
          >
            {sidebar.open ? <PanelRightClose className="size-4" /> : <PanelRight className="size-4" />}
          </QuietIconButton>
        ) : null}
      </div>
    </header>
  );
}
