import '@/shared/layout/affectui/collection.css';
import { useNarrowPane } from '@/shared/layout/use-narrow-pane';
import { Dialog } from '@/components/aui/dialog';
import { ProjectRightSidebarContent } from './project-right-sidebar';
/**
 * ProjectDetailFrame - 项目详情页框架（批 10 affectui screens 化重写）
 *
 * 版式参考：affectui screens 详情母版（批 7 task-detail-page / 批 9 artifact-detail-page
 * 同款）：h-12 安静顶栏（面包屑 + 详情页签 + 侧栏开关）+ 主区/右栏左右并列、各自独立
 * 滚动。骨架清偿：semantic PageShell 消费退役——data-ai 协议（aiPage/shell/page 三件）
 * 原值迁到自绘外层容器。滚动架构（功能零损失红线）：主区 overflow-y-auto +
 * 右栏独立 overflow-y-auto，与旧 PageShell flex 链等价。
 */
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { Badge } from '@/components/aui/badge';
import { SidebarToggle } from '@/shared/components/right-sidebar';
import { cn } from '@/lib/utils';
import { ProjectDetailNav } from './project-detail-nav';
import { ProjectDetailHeaderCard } from './project-detail-header-card';
import { useProjectSidebar, PROJECT_SIDEBAR_DEFAULT_WIDTH } from './project-sidebar-context';
import { ProjectRightSidebar } from './project-right-sidebar';

interface ProjectDetailFrameProps {
  projectId: string;
  /** AI 就绪页面标识（宪法 §12.2），透传给自绘外层容器输出 data-ai-page */
  aiPage: string;
  projectName?: string | null;
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  topActions?: ReactNode;
  trackingLabel?: string;
  trackingScore?: number;
  contextBar?: ReactNode;
  children: ReactNode;
  className?: string;
  hideHeader?: boolean;
  hideBreadcrumb?: boolean;
  /** 是否启用共享右侧栏 */
  enableSharedSidebar?: boolean;
}

export function ProjectDetailFrame({
  projectId,
  aiPage,
  projectName,
  title,
  description,
  actions,
  topActions,
  trackingLabel = 'On Track',
  trackingScore,
  contextBar,
  children,
  className,
  hideHeader = false,
  hideBreadcrumb = false,
  enableSharedSidebar = true,
}: ProjectDetailFrameProps) {
  const safeProjectName = projectName?.trim() || 'Project';
  const { ref, narrow } = useNarrowPane(960);
  const sidebarCtx = useProjectSidebar();
  const [localHidden, setLocalHidden] = useState(false);
  const [localWidth] = useState(PROJECT_SIDEBAR_DEFAULT_WIDTH);

  const sidebarHidden = sidebarCtx?.hidden ?? localHidden;
  const sidebarWidth = sidebarCtx?.width ?? localWidth;

  const showSidebar = enableSharedSidebar;
  const sidebarMounted = showSidebar && !sidebarHidden;
  const toggleSidebar = () => {
    if (sidebarCtx) sidebarCtx.toggle();
    else setLocalHidden((v) => !v);
  };

  return (
    <div
      className={cn(
        'flex min-h-0 flex-1 flex-col overflow-hidden bg-content-bg text-content-text',
        className,
      )}
      ref={ref}
      data-ai-page={aiPage}
      data-ai-component={`${aiPage}.shell`}
      data-ai-role="page"
    >
      {!hideBreadcrumb && (
        /* 安静顶栏：面包屑 + 详情页签 | topActions + 侧栏开关 + 信任徽章 */
        <div className="flex h-12 shrink-0 items-center justify-between gap-3 px-5 [box-shadow:inset_0_-0.5px_0_var(--border)]">
          <div className="flex min-w-0 items-center gap-2">
            <div className="flex min-w-0 items-center gap-1 text-sm text-muted-foreground">
              <Link to="/app/projects" className="no-underline transition-colors hover:text-foreground/90">
                Projects
              </Link>
              <ChevronRight size={12} />
              <span className="truncate font-semibold text-foreground">{safeProjectName}</span>
            </div>
            <span className="mx-1 h-3.5 w-px bg-border" />
            <ProjectDetailNav projectId={projectId} />
          </div>
          <div className="flex items-center gap-2">
            {topActions}
            {showSidebar ? <SidebarToggle open={!sidebarHidden} onToggle={toggleSidebar} /> : null}
            <Badge tone="success">
              {trackingScore !== undefined ? `${trackingScore} · ` : ''}
              {trackingLabel}
            </Badge>
          </div>
        </div>
      )}

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* ── Main（可独立滚动） ── */}
        <div className="min-w-0 flex-1 overflow-y-auto">
          <div className="ui-as-page p4-frame">
            {!hideHeader ? (
              /* sticky 头部卡片：负 margin 抵消容器左右 padding，背景铺满横向防止内容穿缝 */
              <div className="p4-frame-head">
                <ProjectDetailHeaderCard
                  title={title}
                  description={description}
                  actions={actions}
                  className="mb-0"
                />
              </div>
            ) : null}

            {contextBar ? <section className="mb-4">{contextBar}</section> : null}

            {children}
          </div>
        </div>

        {/* ── Right sidebar：与主区域完全左右并列（width 样式由共享件注入，收起时整体不挂载） ── */}
        {sidebarMounted && narrow ? (
          <Dialog
            open
            title={safeProjectName}
            onOpenChange={(next) => {
              if (!next) toggleSidebar();
            }}
          >
            <ProjectRightSidebarContent projectId={projectId} />
          </Dialog>
        ) : sidebarMounted ? (
          <ProjectRightSidebar projectId={projectId} width={sidebarWidth} />
        ) : null}
      </div>
    </div>
  );
}
