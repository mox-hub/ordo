import React from 'react';
import { type PullRequest } from '../api/git-api';
import { Badge } from '@/components/aui/badge';

interface PullRequestCardProps {
  pullRequest: PullRequest;
  onClick?: () => void;
}

/** PR 状态 → aui Badge tone（旧 StatusPill PillTone 映射逐字保持） */
function getPrStatusTone(status: string): 'success' | 'warning' | 'danger' | 'info' {
  switch (status.toLowerCase()) {
    case 'open':
    case 'active':
    case 'merged':
      return 'success';
    case 'closed':
      return 'danger';
    case 'draft':
    case 'pending':
      return 'warning';
    default:
      return 'info';
  }
}

/** PR 卡（批 11：ui/card + semantic StatusPill 退役 → clean 发丝卡 + aui Badge 换芯） */
export function PullRequestCard({ pullRequest, onClick }: PullRequestCardProps) {
  return (
    <section
      className={`rounded-xl border border-border bg-card shadow-xs transition-colors ${
        onClick ? 'cursor-pointer hover:border-accent-blue' : ''
      }`}
      onClick={onClick}
    >
      <div className="flex flex-col gap-2 p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-col gap-1">
            <h4 className="text-sm font-semibold text-foreground leading-tight">
              {pullRequest.title}
            </h4>
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span>by {pullRequest.author}</span>
              <span className="text-muted-foreground/50">·</span>
              <span>{new Date(pullRequest.createdAt).toLocaleDateString()}</span>
            </div>
          </div>
          <Badge tone={getPrStatusTone(pullRequest.status)}>
            {pullRequest.status}
          </Badge>
        </div>

        <div className="flex flex-wrap gap-1">
          <Badge tone="neutral" className="text-xs">
            <span className="text-muted-foreground">←</span> {pullRequest.targetBranch}
          </Badge>
          <Badge tone="neutral" className="text-xs">
            <span className="text-muted-foreground">→</span> {pullRequest.sourceBranch}
          </Badge>
        </div>

        {pullRequest.labels && pullRequest.labels.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {pullRequest.labels.map((label) => (
              <Badge key={label} tone="neutral" className="text-xs">
                {label}
              </Badge>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
