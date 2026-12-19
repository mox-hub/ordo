import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface ProjectDetailHeaderCardProps {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  /** 标题区状态徽章（如健康度 tracking badge）；由 Frame 传入，避免依赖已下线的旧面包屑层 */
  tracking?: ReactNode;
  className?: string;
}

/**
 * 项目详情 tab 页头部：标题 + 描述 + 操作按钮组。
 * 无外框卡片（Linear 风）：外层 sticky 容器已提供内容底与滚动吸顶，避免与 shell 内容卡形成双层边框卡片。
 * 由 ProjectDetailFrame 内部渲染（hideHeader 可隐藏）。
 */
export function ProjectDetailHeaderCard({
  title,
  description,
  actions,
  tracking,
  className,
}: ProjectDetailHeaderCardProps) {
  return (
    <section
      className={cn(
        'flex flex-wrap items-start justify-between gap-3 border-b border-border/60 bg-transparent pb-3',
        className,
      )}
    >
      <div className="min-w-0">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <h1 className="truncate text-2xl font-semibold leading-none tracking-[-0.01em] text-foreground">
            {title}
          </h1>
          {tracking}
        </div>
        {description ? (
          <p className="mt-2 text-sm text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </section>
  );
}
