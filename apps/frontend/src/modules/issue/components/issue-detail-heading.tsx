/** 工单与缺陷共用 kanban 的自增长标题，保留类型切换和父工单导航。 */
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ListChecks } from 'lucide-react';
import type { ReactNode } from 'react';
import { RoutePreviewTrigger } from '@/shared/route-preview/route-preview-trigger';

export interface IssueDetailHeadingProps {
  /** 当前标题值（defaultValue，热编辑不回灌） */
  title: string;
  /** 热编辑重挂载 key（一般传 `title-${task.id}`，切任务清草稿） */
  titleKey: string;
  placeholder: string;
  /** 防抖保存回调（onChange 透传） */
  onTitleChange: (value: string) => void;
  /** 标题左侧槽（task 页传 IssueTypeSwitcher，bug 页不传） */
  left?: ReactNode;
  /** 父任务来源行（有 parentIssueId 时传） */
  parentIssue?: { id: string; title?: string };
  /** 元信息行内容（shortId/创建时间/外部徽标，双页差异大由消费方组装） */
  meta?: ReactNode;
}

export function IssueDetailHeading({
  title,
  titleKey,
  placeholder,
  onTitleChange,
  left,
  parentIssue,
  meta,
}: IssueDetailHeadingProps) {
  return (
    <div>
      <textarea
        key={titleKey}
        defaultValue={title}
        rows={1}
        aria-label={placeholder}
        placeholder={placeholder}
        className="ui-kbn-issue__title"
        onChange={(e) => onTitleChange(e.target.value.replace(/\n/g, ' '))}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
            e.preventDefault();
            e.currentTarget.blur();
          }
        }}
      />
      {parentIssue && <ParentIssueLine parentIssue={parentIssue} />}
      {meta != null && (
        <div className="ordo-detail-meta">
          {left}
          {meta}
        </div>
      )}
    </div>
  );
}

/**
 * ParentIssueLine - 子任务来源行：父任务悬浮预览卡 + 点击跳转。
 * label 走 issueDetail.parentTaskLabel（task/bug 共用键，2026-10-02 提取统一）。
 */
export function ParentIssueLine({ parentIssue }: { parentIssue: { id: string; title?: string } }) {
  const { t } = useTranslation();
  return (
    <div className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
      <ListChecks className="size-3.5 shrink-0" />
      <span className="shrink-0">{t('issueDetail.parentTaskLabel')}</span>
      <RoutePreviewTrigger
        path={`/app/issues/${parentIssue.id}`}
        title={parentIssue.title}
        icon={ListChecks}
      >
        <Link
          to={`/app/issues/${parentIssue.id}`}
          className="truncate max-w-75 font-medium text-foreground transition-colors hover:text-primary hover:underline"
        >
          {parentIssue.title || parentIssue.id.slice(0, 8)}
        </Link>
      </RoutePreviewTrigger>
    </div>
  );
}
