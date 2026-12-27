import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface ProjectDetailHeaderCardProps {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

/**
 * 项目详情 tab 页头部卡片：标题 + 描述 + 操作按钮组。
 * 由 ProjectDetailFrame 内部渲染（hideHeader 可隐藏），页面亦可通过 Frame 的
 * title/description/actions props 传入内容。
 */
export function ProjectDetailHeaderCard({
  title,
  description,
  actions,
  className,
}: ProjectDetailHeaderCardProps) {
  return (
    <section className={cn('p4-title', className)}>
      <div className="min-w-0">
        <h1 className="ui-as-page-title">{title}</h1>
        {description && <div className="ui-as-page-sub">{description}</div>}
      </div>
      {actions && <div className="p4-actions">{actions}</div>}
    </section>
  );
}
