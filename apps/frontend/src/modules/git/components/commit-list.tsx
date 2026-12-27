/**
 * 仓库提交历史（详情页 Commits 页签唯一实现；批 11 affectui 接线重写）。
 *
 * commit-trail 语义落地：aui/commit-trail（affectui commit-trail-clean 拷贝件）首次接线——
 * 旧 CommitRow 自绘行（图标 + 消息 + 作者 + 相对时间 + 哈希）退役，换提交流点线时间线
 * （着色圆点对勾 + kind 彩签 + 相对时间；点开显示作者/完整时间/哈希复制/增删行数）。
 * kind 从 conventional-commit 前缀诚实推导（feat/fix/...），非前缀不造标签。
 * data 零加工：Commit api 字段直映射（hash→id、authorDate→time、files 聚合增删）。
 */
import { useState } from 'react';
import { DiffViewer } from './diff-viewer';
import { useTranslation } from 'react-i18next';
import { CommitTrail, type TrailCommit, type CommitTrailLabels } from '@/components/aui/commit-trail';
import { Button } from '@/components/aui/button';
import { EmptyState } from '@/shared/components/empty-state';
import { Skeleton } from '@/components/aui/skeleton';

import { useCommits } from '../hooks/use-commits';
import type { Commit } from '../api/git-api';

interface CommitListProps {
  repoId: string;
}

/** conventional-commit 前缀 → commit-trail kind（未识别前缀返回 undefined，不造标签） */
function commitKindOf(message: string): string | undefined {
  const m = /^(\w+)[(:]/.exec(message);
  return m?.[1];
}

/** 中文文案经 labels prop 注入（不改拷贝件内部，分叉零登记） */
const LABELS_ZH: Partial<CommitTrailLabels> = {
  title: '提交',
  empty: '暂无提交',
  untitled: '无提交信息',
  copy: '复制哈希',
  copied: '已复制',
  with: '协同',
  now: '刚刚',
  switchBranch: '切换分支',
  file: '文件',
  branch: '分支',
};

export function CommitList({ repoId }: CommitListProps) {
  const { t, i18n } = useTranslation();
  const [opened, setOpened] = useState<string | null | undefined>();
  const {
    data: commitsData,
    isLoading,
    isError,
    error,
    refetch,
  } = useCommits(repoId, {
    page: 1,
    pageSize: 30,
  });

  if (isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="rounded-lg border border-border p-3">
            <Skeleton height={14} width={i === 4 ? '75%' : '100%'} />
          </div>
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <EmptyState
        title={error instanceof Error ? error.message : t('git.detail.loadCommitsFailed')}
        action={
          <Button variant="secondary" size="sm" onClick={() => refetch()}>
            {t('common.retry', '重试')}
          </Button>
        }
      />
    );
  }

  const items = commitsData?.items ?? [];
  if (items.length === 0) {
    return <EmptyState title={t('git.detail.noCommits')} description={t('git.detail.noCommitsHint')} />;
  }

  const commits: TrailCommit[] = items.map((commit: Commit) => ({
    id: commit.hash,
    message: commit.message,
    author: { name: commit.authorName },
    time: commit.authorDate,
    kind: commitKindOf(commit.message),
    files: commit.files?.length,
    added: commit.files?.reduce((acc, f) => acc + (f.additions || 0), 0),
    removed: commit.files?.reduce((acc, f) => acc + (f.deletions || 0), 0),
  }));

  const open =
    opened && items.some((item) => item.hash === opened)
      ? opened
      : opened === null
        ? null
        : (items[0]?.hash ?? null);
  const selected = items.find((c) => c.hash === open);
  const files = (selected?.files ?? []).map((f) => ({
    ...f,
    additions: f.additions ?? 0,
    deletions: f.deletions ?? 0,
    changes: f.changes ?? 0,
  }));
  return (
    <>
      <CommitTrail
        open={open}
        onOpenChange={setOpened}
        locale={i18n?.language}
        commits={commits}
        hasMore={(commitsData?.total ?? 0) > items.length}
        maxHeight={640}
        labels={
          i18n?.language?.startsWith('en')
            ? undefined
            : {
                ...LABELS_ZH,
                commits: (n) => `${n} 个提交`,
                files: (n) => `${n} 个文件`,
                landed: (who, message) => `${who} 提交了：${message}`,
              }
        }
      />
      {selected && files.length > 0 && (
        <section className="p4-commit-files">
          <header className="p4-panel-head">
            <h2>{t('flat.p4SourceTree')}</h2>
            <code>{selected.hash.slice(0, 8)}</code>
          </header>
          <DiffViewer
            key={selected.hash}
            diff={{
              files,
              totalAdditions: files.reduce((s, f) => s + f.additions, 0),
              totalDeletions: files.reduce((s, f) => s + f.deletions, 0),
              totalChanges: files.reduce((s, f) => s + f.changes, 0),
            }}
          />
        </section>
      )}
    </>
  );
}
