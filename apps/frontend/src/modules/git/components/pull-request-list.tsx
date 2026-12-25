import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { GitPullRequest } from 'lucide-react';
import { usePullRequests } from '../hooks/use-pull-requests';
import { PullRequestCard } from './pull-request-card';
import { SelectField, SelectFieldOption } from '@/components/ui/select-field';
import { EmptyState } from '@/components/semantic/empty-state';
import { Skeleton } from '@/components/aui/skeleton';
/** 旧复合骨架（@mox-hub/ui SkeletonList）等价物：count 张卡片的列表灰架 */
function SkeletonList({ count }: { count: number }) {
  return (
    <div className="space-y-3" role="status" aria-label="加载中">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="space-y-3 rounded-xl border border-border bg-card p-4">
          <div className="space-y-2">
            <Skeleton width="33%" height={16} />
            <Skeleton width="50%" height={12} />
          </div>
          <div className="space-y-1.5 pt-1">
            <Skeleton height={12} />
            <Skeleton width="66%" height={12} />
          </div>
        </div>
      ))}
    </div>
  );
}


interface PullRequestListProps {
  repoId: string;
}

const PR_STATUS_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'open', label: 'Open' },
  { value: 'closed', label: 'Closed' },
  { value: 'merged', label: 'Merged' },
  { value: 'draft', label: 'Draft' },
];

export function PullRequestList({ repoId }: PullRequestListProps) {
  const { t } = useTranslation();
  const [statusFilter, setStatusFilter] = useState('');

  const { data: pullRequests, isLoading, error } = usePullRequests(
    repoId,
    statusFilter ? { status: statusFilter } : undefined,
  );

  if (isLoading) {
    return <SkeletonList count={3} />;
  }

  if (error) {
    return (
      <div className="p-4 text-sm text-destructive">
        {t('git.pulls.loadFailed', 'Failed to load pull requests')}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <SelectField
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-8 w-45"
        >
          {PR_STATUS_OPTIONS.map((opt) => (
            <SelectFieldOption key={opt.value} value={opt.value}>
              {opt.label}
            </SelectFieldOption>
          ))}
        </SelectField>
        <span className="text-sm text-muted-foreground">
          {pullRequests?.length ?? 0} pull request(s)
        </span>
      </div>

      {!pullRequests || pullRequests.length === 0 ? (
        <EmptyState
          icon={GitPullRequest}
          title={t('git.pulls.empty', '暂无 Pull Request')}
          description={t('git.pulls.emptyHint', '该仓库还没有 PR 记录，集成同步后将出现在这里')}
        />
      ) : (
        <div className="flex flex-col gap-2">
          {pullRequests.map((pr) => {
            const htmlUrl =
              typeof pr.metadata?.htmlUrl === 'string'
                ? pr.metadata.htmlUrl
                : undefined;
            return (
              <PullRequestCard
                key={pr.id}
                pullRequest={pr}
                onClick={
                  htmlUrl
                    ? () =>
                        window.open(htmlUrl, '_blank', 'noopener,noreferrer')
                    : undefined
                }
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
