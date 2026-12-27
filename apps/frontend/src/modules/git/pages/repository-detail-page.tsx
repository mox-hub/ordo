import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, PanelRight } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { IconButton } from '@/components/aui/icon-button';
import { Select } from '@/components/aui/select';
import '@/shared/layout/affectui/collection.css';
import './repository.css';
import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  FolderGit2,
  GitBranch,
  GitCommit,
  GitMerge,
  GitPullRequest,
  RefreshCw,
  Settings,
} from 'lucide-react';
import { OSubPageToolbar } from '@/components/aui/o-subpage-toolbar';
import { EntityIcon } from '@/shared/entity-icons/entity-icons';
import { EmptyState } from '@/shared/components/empty-state';
import { Button } from '@/components/aui/button';
import { Badge } from '@/components/aui/badge';
import { SegmentedControl } from '@/components/aui/segmented-control';
import { Skeleton } from '@/components/aui/skeleton';

import { PropertyRow, PropsCard } from '@/shared/components/property-panel';

import { FavoriteToggle } from '@/shared/components/favorite-toggle';
import { SubscribeButton } from '@/shared/subscription/subscribe-button';

import { BranchList } from '../components/branch-list';
import { CommitList } from '../components/commit-list';
import { DiffViewer } from '../components/diff-viewer';
import { GitCommandPanel } from '../components/git-command-panel';
import { PullRequestList } from '../components/pull-request-list';
import { useRepository, useRepositories, useRepositoryStatus } from '../hooks/use-repositories';
import { useWorkingDiff, useStagedDiff } from '../hooks/use-diff';
import { useCommits } from '../hooks/use-commits';

import { useSetViewingContext } from '@/shared/viewing-context';
import type { DiffResult } from '../api/git-api';

/** 旧复合骨架（@mox-hub/ui SkeletonText）等价物：lines 条文本灰条，末行 75% 宽 */
function SkeletonText({ lines }: { lines: number }) {
  return (
    <div className="space-y-2" role="status" aria-label="加载中">
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton key={i} width={i === lines - 1 ? '75%' : '100%'} height={14} />
      ))}
    </div>
  );
}

export function RepositoryDetailPage() {
  const { repoId } = useParams<{ repoId: string }>();
  const navigate = useNavigate();
  const { t } = useTranslation();

  const [query, setQuery] = useSearchParams();
  const screen = query.get('tab');
  const activeTab = screen && ['diff', 'commands', 'pull-requests'].includes(screen) ? screen : 'commits';
  const setActiveTab = (tab: string) => setQuery(tab === 'commits' ? {} : { tab }, { replace: true });
  const qc = useQueryClient();
  const { data: repos } = useRepositories();
  const refresh = () =>
    Promise.all(
      ['repository', 'branches', 'working-diff', 'staged-diff', 'commits', 'repository-status'].map((key) =>
        qc.invalidateQueries({ queryKey: [key, repoId] }),
      ),
    );
  const [asideHidden, setAsideHidden] = useState(false);
  const [propsCollapsed, setPropsCollapsed] = useState(false);

  const { data: repository, isLoading, error, refetch } = useRepository(repoId ?? '');
  // 向 AI 助手侧边栏上报「正在查看」上下文（卸载自动清除）
  useSetViewingContext(repository ? { type: 'repository', id: repository.id, title: repository.name } : null);
  const repositoryId = repository?.id || '';
  const { data: status, isError: statusFailed } = useRepositoryStatus(repositoryId);
  const working = useWorkingDiff(repositoryId);
  const staged = useStagedDiff(repositoryId);
  const workingDiff = working.data,
    stagedDiff = staged.data;
  const diffFailure = working.isError || staged.isError;
  const diffLoading = working.isLoading || staged.isLoading;
  const { data: commitsData } = useCommits(repositoryId, { page: 1, pageSize: 30 });

  const changedCount =
    diffFailure || diffLoading
      ? undefined
      : new Set([...(workingDiff?.files ?? []), ...(stagedDiff?.files ?? [])].map((f) => f.path)).size;

  const tabs = [
    {
      value: 'commits',
      label: t('git.detail.tabCommits'),
      icon: GitCommit,
      count: commitsData?.items.length === 30 ? '30+' : commitsData?.total,
    },
    { value: 'diff', label: t('git.detail.tabChanges'), icon: GitMerge, count: changedCount },
    { value: 'commands', label: t('git.detail.tabCommands'), icon: Settings },
    { value: 'pull-requests', label: t('git.detail.tabPullRequests'), icon: GitPullRequest },
  ];

  const backToList = () => navigate('/app/repositories');

  // Guards：无 ID / 加载中 / 不存在 / 加载失败
  if (!repoId) {
    return (
      <div
        className="flex min-h-0 flex-1 flex-col overflow-hidden bg-content-bg text-content-text"
        data-ai-page="git.repository-detail"
      >
        <EmptyState
          variant="page"
          title={t('git.detail.notFound')}
          description={t('git.detail.notFoundHint')}
          action={<Button onClick={backToList}>{t('git.detail.backToList')}</Button>}
        />
      </div>
    );
  }

  if (isLoading) {
    return (
      <div
        className="flex min-h-0 flex-1 flex-col overflow-hidden bg-content-bg text-content-text"
        data-ai-page="git.repository-detail"
        data-ai-component="git.repository-detail.shell"
        data-ai-role="page"
      >
        <OSubPageToolbar
          aiId="git.repository-detail"
          breadcrumbs={[{ label: t('git.title'), to: '/app/repositories' }]}
          sidebar={{ open: !asideHidden, onToggle: () => setAsideHidden((v) => !v) }}
        />
        <div className="flex flex-1 flex-col gap-3 px-6 py-5">
          <SkeletonText lines={2} />
          <div className="mt-4 space-y-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="rounded-lg border border-border p-3">
                <SkeletonText lines={1} />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div
        className="flex min-h-0 flex-1 flex-col overflow-hidden bg-content-bg text-content-text"
        data-ai-page="git.repository-detail"
      >
        <EmptyState
          variant="page"
          title={error instanceof Error ? error.message : t('git.detail.loadFailed')}
          action={
            <Button variant="secondary" onClick={() => refetch()}>
              {t('common.retry', '重试')}
            </Button>
          }
        />
      </div>
    );
  }

  if (!repository) {
    return (
      <div
        className="flex min-h-0 flex-1 flex-col overflow-hidden bg-content-bg text-content-text"
        data-ai-page="git.repository-detail"
      >
        <EmptyState
          variant="page"
          title={t('git.detail.notFound')}
          description={t('git.detail.notFoundHint')}
          action={<Button onClick={backToList}>{t('git.detail.backToList')}</Button>}
        />
      </div>
    );
  }

  return (
    <div
      className="ui-as-page p4-main p4-repo"
      data-ai-page="git.repository-detail"
      data-ai-component="git.repository-detail.shell"
      data-ai-role="page"
    >
      <header className="p4-repo-top" data-ai-component="git.repository-detail.sub-page-toolbar">
        <Link to="/app/repositories" className="ui-as-back">
          <ArrowLeft size={14} />
          {t('git.title')}
        </Link>
        <div className="p4-actions">
          <FavoriteToggle label={repository.name} />
          <SubscribeButton />
          <IconButton
            size="sm"
            icon={<RefreshCw size={15} />}
            label={t('common.refresh')}
            onClick={refresh}
          />
          <IconButton
            size="sm"
            icon={<PanelRight size={15} />}
            label={t(asideHidden ? 'shell.showSidebar' : 'shell.hideSidebar')}
            pressed={!asideHidden}
            onClick={() => setAsideHidden(!asideHidden)}
          />
          <Button
            variant="secondary"
            size="sm"
            icon={<Settings size={14} />}
            onClick={() => navigate('/app/repositories/' + repoId + '/settings')}
          >
            {t('git.menu.settings')}
          </Button>
        </div>
      </header>
      <div className="p4-repo-heading">
        <FolderGit2 size={25} className="text-accent-blue shrink-0" />
        <h1 className="ui-as-page-title">{repository.name}</h1>
        {(repos?.length ?? 0) > 1 && (
          <Select
            value={repoId}
            aria-label={t('flat.p4Repos')}
            size="sm"
            options={(repos ?? []).map((r) => ({ value: r.id, label: r.name }))}
            onChange={(v) => navigate('/app/repositories/' + v)}
          />
        )}
      </div>
      <div className="p4-repo-info">
        {repository.project && (
          <Link to={'/app/projects/' + repository.projectId}>{repository.project.name}</Link>
        )}
        {status?.currentBranch && (
          <span className="flex items-center gap-1">
            <GitBranch size={14} />
            {status.currentBranch}
          </span>
        )}
        {status?.error || statusFailed ? (
          <Badge tone="warning">{t('flat.p4Lost')}</Badge>
        ) : !repository.localPath ? (
          <Badge>{t('flat.p4Unbound')}</Badge>
        ) : (
          status && (
            <Badge tone={status.clean ? 'success' : 'warning'}>
              {t(status.clean ? 'git.detail.clean' : 'git.detail.hasChanges')}
            </Badge>
          )
        )}
        {!!status?.ahead && <span>↑{status.ahead}</span>}
        {!!status?.behind && <span>↓{status.behind}</span>}
      </div>
      <div className="p4-repo-work" data-full={asideHidden || undefined}>
        <section className="min-w-0">
          <div className="p4-tabs" data-ai-component="git.repository-detail.tab-bar" data-ai-role="nav">
            <SegmentedControl<string>
              variant="buttons"
              value={activeTab}
              onChange={setActiveTab}
              options={tabs.map((tab) => ({
                value: tab.value,
                label: tab.count != null ? `${tab.label} ${tab.count}` : tab.label,
                icon: <tab.icon className="size-3.5" />,
              }))}
              aria-label={t('git.title')}
            />
          </div>
          <div className="p4-repo-body">
            {activeTab === 'commits' && <CommitList key={repoId} repoId={repoId} />}
            {activeTab === 'diff' &&
              (diffFailure ? (
                <EmptyState
                  title={t('flat.p4Lost')}
                  action={<Button onClick={refresh}>{t('common.retry')}</Button>}
                />
              ) : diffLoading ? (
                <Skeleton height={154} />
              ) : (
                <div className="space-y-6">
                  <DiffSection
                    title={t('git.detail.stagedChanges')}
                    subtitle={t('git.detail.readyToCommit')}
                    emptyText={t('git.detail.noChanges')}
                    diff={stagedDiff}
                  />
                  <DiffSection
                    title={t('flat.p4WorkingTree')}
                    subtitle={t('flat.p4Compared')}
                    emptyText={t('git.detail.noChanges')}
                    diff={workingDiff}
                  />
                </div>
              ))}
            {activeTab === 'commands' && <GitCommandPanel repoId={repoId} />}
            {activeTab === 'pull-requests' && <PullRequestList repoId={repoId} />}
          </div>
        </section>
        {!asideHidden && (
          <aside className="p4-repo-aside">
            <BranchList key={repoId} repoId={repoId} />
            <PropsCard
              title={t('git.detail.properties')}
              collapsed={propsCollapsed}
              onToggleCollapse={() => setPropsCollapsed((v) => !v)}
            >
              <PropertyRow icon={<FolderGit2 className="size-3.5" />} label={t('git.detail.project')}>
                <span className="max-w-40 truncate text-xs text-foreground" title={repository.project?.name}>
                  {repository.project?.name ?? '—'}
                </span>
              </PropertyRow>
              <PropertyRow icon={<GitMerge className="size-3.5" />} label={t('git.detail.provider')}>
                <span>
                  {repository.provider === 'local' ? t('flat.p4Local') : repository.provider || '—'}
                </span>
              </PropertyRow>
              <PropertyRow icon={<GitBranch className="size-3.5" />} label={t('git.detail.role')}>
                <span>
                  {repository.role === 'primary'
                    ? t('flat.p4RepoPrimary')
                    : repository.role === 'secondary'
                      ? t('flat.p4RepoSecondary')
                      : repository.role === 'mirror'
                        ? t('flat.p4RepoMirror')
                        : repository.role || '—'}
                </span>
              </PropertyRow>
              <PropertyRow icon={<GitBranch className="size-3.5" />} label={t('git.detail.defaultBranch')}>
                <span>{repository.defaultBranch || '—'}</span>
              </PropertyRow>
              {repository.localPath && (
                <PropertyRow icon={<FolderGit2 className="size-3.5" />} label={t('git.detail.localPath')}>
                  <span
                    className="max-w-40 truncate font-mono text-xs text-foreground"
                    title={repository.localPath}
                  >
                    {repository.localPath}
                  </span>
                </PropertyRow>
              )}
              {repository.remoteUrl && (
                <PropertyRow icon={<GitPullRequest className="size-3.5" />} label={t('git.detail.remoteUrl')}>
                  <span
                    className="max-w-40 truncate font-mono text-xs text-foreground"
                    title={repository.remoteUrl}
                  >
                    {repository.remoteUrl}
                  </span>
                </PropertyRow>
              )}
              <PropertyRow icon={<GitCommit className="size-3.5" />} label={t('git.detail.aheadBehind')}>
                <span className="text-xs text-foreground">
                  ↑{status?.ahead ?? '—'} / ↓{status?.behind ?? '—'}
                </span>
              </PropertyRow>
            </PropsCard>
          </aside>
        )}
      </div>
    </div>
  );
}

// Diff 区块组件（SectionCard 退役 → 标题 + 描述的安静分区，内容为 tree 化 DiffViewer）
function DiffSection({
  title,
  subtitle,
  emptyText,
  diff,
}: {
  title: string;
  subtitle: string;
  emptyText: string;
  diff?: DiffResult;
}) {
  const hasChanges = (diff?.files?.length ?? 0) > 0;

  return (
    <section className="space-y-2" aria-label={title}>
      <div className="flex items-baseline gap-2">
        <h2 className="text-sm font-medium text-foreground">{title}</h2>
        <p className="text-xs text-muted-foreground">{subtitle}</p>
      </div>
      {hasChanges ? (
        <DiffViewer diff={diff} />
      ) : (
        <div className="rounded-xl border border-border bg-card py-6 text-center text-sm text-muted-foreground shadow-xs">
          {emptyText}
        </div>
      )}
    </section>
  );
}
