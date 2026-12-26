/**
 * 仓库详情页（批 11 affectui screens 化重写）。
 *
 * 骨架清偿：PageShell / SubPageToolbar / HeaderActionButton / RightSidebar /
 * AsyncState / SectionCard / StatusPill 消费退役；布局 = screens 详情母版自绘
 * （OSubPageToolbar + 页签工具行 + 主区自滚动 max-w-4xl + 右栏 360px 发丝边框，
 * 批 9 artifact-detail-page 同款；双栏走白名单 grid-cols-[1fr_360px]）。
 * 页签：旧 SubPageToolbar 居中 tabs → 工具行 SegmentedControl（受控 + 条件渲染，
 * semantic segmented 无内容面板裁定同款）。data-ai 协议：aiPage / sub-page-toolbar /
 * back-button / sidebar-toggle 值逐字保留。
 */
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
  Trash2,
} from 'lucide-react';
import { OSubPageToolbar } from '@/components/aui/o-subpage-toolbar';
import { EntityIcon } from '@/shared/entity-icons/entity-icons';
import { EmptyState } from '@/shared/components/empty-state';
import { Button } from '@/components/aui/button';
import { Badge } from '@/components/aui/badge';
import { SegmentedControl } from '@/components/aui/segmented-control';
import { Skeleton } from '@/components/aui/skeleton';

import {
  AutoSizeTextarea,
  CapsuleSelect,
  PropertyRow,
  PropsCard,
} from '@/shared/components/property-panel';
import { useConfirm } from '@/shared/confirm/use-confirm';
import { useDebouncedCallback } from '@/shared/hooks/use-debounced-callback';
import { FavoriteToggle } from '@/shared/components/favorite-toggle';
import { SubscribeButton } from '@/shared/subscription/subscribe-button';
import { toast } from '@/components/aui/toaster';
import { BranchList } from '../components/branch-list';
import { CommitList } from '../components/commit-list';
import { DiffViewer } from '../components/diff-viewer';
import { GitCommandPanel } from '../components/git-command-panel';
import { PullRequestList } from '../components/pull-request-list';
import {
  useRepository,
  useRepositoryStatus,
  useUpdateRepository,
  useDeleteRepository,
} from '../hooks/use-repositories';
import { useWorkingDiff, useStagedDiff } from '../hooks/use-diff';
import { useCommits } from '../hooks/use-commits';
import { useBranches } from '../hooks/use-branches';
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

const PROVIDER_OPTIONS = ['github', 'gitlab', 'bitbucket'].map((value) => ({ value, label: value }));
const ROLE_OPTIONS = ['primary', 'secondary', 'mirror'].map((value) => ({ value, label: value }));

export function RepositoryDetailPage() {
  const { repoId } = useParams<{ repoId: string }>();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const confirmAction = useConfirm();

  const [activeTab, setActiveTab] = useState<string>('commits');
  const [asideHidden, setAsideHidden] = useState(false);
  const [propsCollapsed, setPropsCollapsed] = useState(false);

  const { data: repository, isLoading, error, refetch } = useRepository(repoId ?? '');
  // 向 AI 助手侧边栏上报「正在查看」上下文（卸载自动清除）
  useSetViewingContext(
    repository ? { type: 'repository', id: repository.id, title: repository.name } : null,
  );
  const { data: status } = useRepositoryStatus(repoId ?? '');
  const { data: workingDiff } = useWorkingDiff(repoId ?? '');
  const { data: stagedDiff } = useStagedDiff(repoId ?? '');
  const { data: commitsData } = useCommits(repoId ?? '', { page: 1, pageSize: 1 });
  const { data: branches } = useBranches(repoId ?? '');
  const updateRepository = useUpdateRepository();
  const deleteRepository = useDeleteRepository();

  const changedCount =
    (workingDiff?.files?.length ?? 0) + (stagedDiff?.files?.length ?? 0);

  const tabs = [
    { value: 'commits', label: t('git.detail.tabCommits'), icon: GitCommit, count: commitsData?.total },
    { value: 'diff', label: t('git.detail.tabChanges'), icon: GitMerge, count: changedCount },
    { value: 'commands', label: t('git.detail.tabCommands'), icon: Settings },
    { value: 'pull-requests', label: t('git.detail.tabPullRequests'), icon: GitPullRequest },
  ];

  // 标题热编辑：1200ms 防抖保存
  const persistTitle = useDebouncedCallback((value: string) => {
    if (!repoId || !value.trim()) return;
    updateRepository
      .mutateAsync({ repoId, dto: { name: value.trim() } })
      .then(() => toast.success(t('git.detail.renamed')))
      .catch(() => toast.error(t('git.detail.renameFailed')));
  }, 1200);

  const updateField = async (patch: Record<string, unknown>) => {
    if (!repoId || !patch) return;
    try {
      await updateRepository.mutateAsync({ repoId, dto: patch });
    } catch {
      toast.error(t('git.detail.updateFailed'));
    }
  };

  const handleDelete = async () => {
    if (!repository || !repoId) return;
    const ok = await confirmAction({
      title: t('git.deleteRepository'),
      description: t('git.confirmDelete', { name: repository.name }),
      confirmText: t('common.delete'),
      cancelText: t('common.cancel'),
      variant: 'destructive',
    });
    if (!ok) return;
    await deleteRepository.mutateAsync(repoId);
    navigate('/app/repositories');
  };

  const backToList = () => navigate('/app/repositories');

  // Guards：无 ID / 加载中 / 不存在 / 加载失败
  if (!repoId) {
    return (
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-content-bg text-content-text" data-ai-page="git.repository-detail">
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
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-content-bg text-content-text" data-ai-page="git.repository-detail">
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
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-content-bg text-content-text" data-ai-page="git.repository-detail">
        <EmptyState
          variant="page"
          title={t('git.detail.notFound')}
          description={t('git.detail.notFoundHint')}
          action={<Button onClick={backToList}>{t('git.detail.backToList')}</Button>}
        />
      </div>
    );
  }

  const branchOptions = [
    ...new Set(
      [
        repository.defaultBranch,
        status?.currentBranch,
        ...(branches?.local.map((b) => b.name) ?? []),
      ].filter(Boolean) as string[],
    ),
  ].map((value) => ({ value, label: value }));

  return (
    <div
      className="flex min-h-0 flex-1 flex-col overflow-hidden bg-content-bg text-content-text"
      data-ai-page="git.repository-detail"
      data-ai-component="git.repository-detail.shell"
      data-ai-role="page"
    >
      <OSubPageToolbar
        aiId="git.repository-detail"
        onBack={backToList}
        breadcrumbs={[{ label: t('git.title'), to: '/app/repositories' }, { label: repository.name }]}
        titleIcon={<EntityIcon entity="repository" />}
        actions={
          <>
            <FavoriteToggle label={repository.name} />
            <SubscribeButton />
            <Button
              variant="ghost"
              size="sm"
              icon={<RefreshCw className="size-3.5" />}
              aria-label={t('common.refresh')}
              title={t('common.refresh')}
              className="text-muted-foreground"
              onClick={() => refetch()}
            />
            <Button
              variant="ghost"
              size="sm"
              icon={<Settings className="size-3.5" />}
              aria-label={t('git.menu.settings')}
              title={t('git.menu.settings')}
              className="text-muted-foreground"
              onClick={() => navigate(`/app/repositories/${repoId}/settings`)}
            />
          </>
        }
        sidebar={{ open: !asideHidden, onToggle: () => setAsideHidden((v) => !v) }}
      />

      {/* 工具行（h-10）：页签 SegmentedControl（旧 SubPageToolbar 居中 tabs 等价迁移） */}
      <div
        className="flex h-10 w-full shrink-0 items-center border-b border-border/60 bg-background px-5"
        data-ai-component="git.repository-detail.tab-bar"
        data-ai-role="nav"
      >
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

      {/* Body：主区自滚动 + 右栏 360px（screens 详情母版） */}
      <div
        className={asideHidden ? 'flex min-h-0 flex-1 overflow-hidden' : 'grid min-h-0 flex-1 grid-cols-[1fr_360px] overflow-hidden'}
      >
        {/* 主区（纵向滚动） */}
        <div className="flex min-w-0 flex-1 flex-col overflow-y-auto">
          <div className="mx-auto w-full max-w-4xl flex-1 flex flex-col">
          {/* 标题区：图标框 + 热编辑标题 + 元信息行 */}
          <div className="shrink-0 border-b border-border/60 px-6 pb-3 pt-5">
            <div className="flex items-center gap-3">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent-blue/10">
                <FolderGit2 className="size-4 text-accent-blue" />
              </span>
              <AutoSizeTextarea
                key={`title-${repository.id}`}
                defaultValue={repository.name}
                rows={1}
                placeholder={t('git.detail.unnamedTitle')}
                onChange={(e) => persistTitle(e.target.value)}
                className="w-full text-lg! font-semibold placeholder:text-muted-foreground/40 focus-visible:ring-0"
              />
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <Badge tone={status?.clean ? 'success' : 'warning'}>
                {status?.clean ? t('git.detail.clean') : t('git.detail.hasChanges')}
              </Badge>
              {status?.currentBranch && (
                <span className="flex items-center gap-1">
                  <GitBranch className="size-3" />
                  <span className="font-mono">{status.currentBranch}</span>
                </span>
              )}
              {(status?.ahead ?? 0) > 0 && <span>↑{status?.ahead}</span>}
              {(status?.behind ?? 0) > 0 && <span>↓{status?.behind}</span>}
              {repository.project && (
                <span className="flex items-center gap-1">
                  <span className="opacity-50">•</span>
                  {repository.project.name}
                </span>
              )}
            </div>
          </div>

          {/* 内容区：随页签切换 */}
          <div className="flex-1 p-6">
            {activeTab === 'commits' && <CommitList repoId={repoId} />}
            {activeTab === 'diff' && (
              <div className="space-y-6">
                <DiffSection
                  title={t('git.detail.stagedChanges')}
                  subtitle={t('git.detail.readyToCommit')}
                  emptyText={t('git.detail.noChanges')}
                  diff={stagedDiff}
                />
                <DiffSection
                  title={t('git.detail.unstagedChanges')}
                  subtitle={t('git.detail.notYetStaged')}
                  emptyText={t('git.detail.noChanges')}
                  diff={workingDiff}
                />
              </div>
            )}
            {activeTab === 'commands' && <GitCommandPanel repoId={repoId} />}
            {activeTab === 'pull-requests' && <PullRequestList repoId={repoId} />}
          </div>
          </div>
        </div>

        {/* 右栏 360px（可收起）：快捷操作 + 分支面板 + 属性卡 */}
        {!asideHidden && (
          <aside className="shrink-0 overflow-y-auto border-l border-border/60 bg-background/50 backdrop-blur-md">
            <div className="flex flex-col gap-3 px-3 py-3">
              {/* 快捷操作行 */}
              <div className="flex items-center gap-1 px-1">
                <Button
                  variant="ghost"
                  size="sm"
                  icon={<RefreshCw className="size-3.5" />}
                  aria-label={t('common.refresh')}
                  title={t('common.refresh')}
                  className="text-muted-foreground"
                  onClick={() => refetch()}
                />
                <Button
                  variant="ghost"
                  size="sm"
                  icon={<Settings className="size-3.5" />}
                  aria-label={t('git.menu.settings')}
                  title={t('git.menu.settings')}
                  className="text-muted-foreground"
                  onClick={() => navigate(`/app/repositories/${repoId}/settings`)}
                />
                <Button
                  variant="ghost"
                  size="sm"
                  icon={<Trash2 className="size-3.5" />}
                  aria-label={t('common.delete')}
                  title={t('common.delete')}
                  className="ml-auto text-destructive hover:bg-accent-red/10 hover:text-accent-red"
                  onClick={() => void handleDelete()}
                />
              </div>

              {/* 分支面板 */}
              <div className="px-1">
                <BranchList repoId={repoId} />
              </div>

              {/* 属性卡 */}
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
                  <CapsuleSelect
                    value={repository.provider ?? ''}
                    active={!!repository.provider}
                    options={PROVIDER_OPTIONS}
                    placeholder={t('git.detail.unset')}
                    onChange={(v) => updateField({ provider: v || undefined })}
                  />
                </PropertyRow>
                <PropertyRow icon={<GitBranch className="size-3.5" />} label={t('git.detail.role')}>
                  <CapsuleSelect
                    value={repository.role ?? ''}
                    active={!!repository.role}
                    options={ROLE_OPTIONS}
                    placeholder={t('git.detail.unset')}
                    onChange={(v) => updateField({ role: v || undefined })}
                  />
                </PropertyRow>
                <PropertyRow icon={<GitBranch className="size-3.5" />} label={t('git.detail.defaultBranch')}>
                  <CapsuleSelect
                    value={repository.defaultBranch ?? ''}
                    active={!!repository.defaultBranch}
                    options={branchOptions}
                    placeholder={t('git.detail.unset')}
                    onChange={(v) => updateField({ defaultBranch: v || undefined })}
                  />
                </PropertyRow>
                {repository.localPath && (
                  <PropertyRow icon={<FolderGit2 className="size-3.5" />} label={t('git.detail.localPath')}>
                    <span className="max-w-40 truncate font-mono text-xs text-foreground" title={repository.localPath}>
                      {repository.localPath}
                    </span>
                  </PropertyRow>
                )}
                {repository.remoteUrl && (
                  <PropertyRow icon={<GitPullRequest className="size-3.5" />} label={t('git.detail.remoteUrl')}>
                    <span className="max-w-40 truncate font-mono text-xs text-foreground" title={repository.remoteUrl}>
                      {repository.remoteUrl}
                    </span>
                  </PropertyRow>
                )}
                <PropertyRow icon={<GitCommit className="size-3.5" />} label={t('git.detail.aheadBehind')}>
                  <span className="text-xs text-foreground">
                    ↑{status?.ahead ?? 0} / ↓{status?.behind ?? 0}
                  </span>
                </PropertyRow>
              </PropsCard>
            </div>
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
