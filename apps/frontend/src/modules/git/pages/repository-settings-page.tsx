/**
 * 仓库设置页（批 11 affectui screens 化重写）。
 * 骨架清偿：PageShell / PageHeader / SubPageToolbar / ui-card 消费退役；
 * 布局 = screens 详情母版自绘（OSubPageToolbar + 主区自滚动 max-w-2xl 单栏，
 * 设置页无右栏信息面，不摆 360px 母版——属性已在详情页右栏，避免双处编辑入口）。
 */
import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useRepository, useUpdateRepository, useDeleteRepository } from '../hooks/use-repositories';
import { FavoriteToggle } from '@/shared/components/favorite-toggle';
import { SubscribeButton } from '@/shared/subscription/subscribe-button';
import { Button } from '@/components/aui/button';
import { OSubPageToolbar } from '@/components/aui/o-subpage-toolbar';
import { TextField } from '@/components/aui/text-field';
import { Spinner } from '@/components/aui/spinner';
import { Alert, AlertDescription, AlertTitle } from '@/components/aui/o-alert';
import { EmptyState } from '@/shared/components/empty-state';
import { useConfirm } from '@/shared/confirm/use-confirm';
import { FolderGit2, Trash2 } from 'lucide-react';

export function RepositorySettingsPage() {
  const { repoId } = useParams<{ repoId: string }>();
  const navigate = useNavigate();
  const confirmAction = useConfirm();

  const { data: repository, isLoading, error } = useRepository(repoId!);
  const updateRepository = useUpdateRepository();
  const deleteRepository = useDeleteRepository();

  const [name, setName] = useState('');
  const [localPath, setLocalPath] = useState('');
  const [remoteUrl, setRemoteUrl] = useState('');
  const [defaultBranch, setDefaultBranch] = useState('');
  const [provider, setProvider] = useState('');

  useEffect(() => {
    if (repository) {
      const timer = setTimeout(() => {
        setName(repository.name);
        setLocalPath(repository.localPath || '');
        setRemoteUrl(repository.remoteUrl || '');
        setDefaultBranch(repository.defaultBranch || '');
        setProvider(repository.provider || '');
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [repository]);

  const handleSave = async () => {
    if (!repoId || !name.trim()) return;
    await updateRepository.mutateAsync({
      repoId,
      dto: {
        name: name.trim(),
        localPath: localPath.trim() || undefined,
        remoteUrl: remoteUrl.trim() || undefined,
        defaultBranch: defaultBranch.trim() || undefined,
        provider: provider.trim() || undefined,
      },
    });
  };

  const handleDelete = async () => {
    if (!repoId) return;
    const ok = await confirmAction({
      title: 'Delete Repository',
      description: `确定要删除仓库 "${repository?.name}" 吗？此操作不可撤销。`,
      confirmText: 'Delete',
      cancelText: 'Cancel',
      variant: 'destructive',
    });
    if (!ok) return;
    await deleteRepository.mutateAsync(repoId);
    navigate('/app/repositories');
  };

  if (!repoId) {
    return (
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-content-bg text-content-text" data-ai-page="repository-settings">
        <EmptyState
          variant="page"
          title="Invalid repository ID"
          action={
            <Button variant="secondary" onClick={() => navigate('/app/repositories')}>
              返回仓库列表
            </Button>
          }
        />
      </div>
    );
  }

  if (isLoading) {
    return (
      <div
        className="flex min-h-0 flex-1 flex-col overflow-hidden bg-content-bg text-content-text"
        data-ai-page="repository-settings"
        data-ai-component="repository-settings.shell"
        data-ai-role="page"
      >
        <OSubPageToolbar
          aiId="git.repository-settings"
          backLabel="返回"
          onBack={() => navigate('/app/repositories')}
          breadcrumbs={[{ label: 'Repositories', to: '/app/repositories' }]}
          titleIcon={<FolderGit2 className="size-4 text-accent-blue" />}
        />
        <div className="flex items-center justify-center p-12">
          <Spinner />
        </div>
      </div>
    );
  }

  if (error || !repository) {
    return (
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-content-bg text-content-text" data-ai-page="repository-settings">
        <EmptyState
          variant="page"
          title="Repository not found"
          action={
            <Button variant="secondary" onClick={() => navigate('/app/repositories')}>
              返回仓库列表
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div
      className="flex min-h-0 flex-1 flex-col overflow-hidden bg-content-bg text-content-text"
      data-ai-page="repository-settings"
      data-ai-component="repository-settings.shell"
      data-ai-role="page"
    >
      <OSubPageToolbar
        aiId="git.repository-settings"
        backLabel="返回"
        onBack={() => navigate(`/app/repositories/${repoId}`)}
        breadcrumbs={[
          { label: 'Repositories', to: '/app/repositories' },
          { label: repository.name, to: `/app/repositories/${repoId}` },
          { label: 'Settings' },
        ]}
        titleIcon={<FolderGit2 className="size-4 text-accent-blue" />}
        actions={<FavoriteToggle label="Repository Settings" aiId="git.repository-settings" />}
      />

      {/* 安静标题行（PageHeader 退役）：图标 + 标题 + 订阅 */}
      <header className="flex h-12 shrink-0 items-center gap-3 px-5 [box-shadow:inset_0_-0.5px_0_var(--border)]">
        <span className="flex size-6 shrink-0 items-center justify-center rounded-md text-accent-blue">
          <FolderGit2 className="size-4" />
        </span>
        <h1 className="truncate text-sm font-medium text-foreground">Repository Settings</h1>
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          <SubscribeButton />
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        <div className="mx-auto w-full max-w-2xl">
          <section className="rounded-xl border border-border bg-card shadow-xs">
            <div className="space-y-4 p-6">
              <div className="space-y-1">
                <label className="text-sm font-medium text-foreground">Repository Name</label>
                <TextField
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="my-repository"
                />
              </div>

              <div className="space-y-1">
                <label className="text-sm font-medium text-foreground">Local Path</label>
                <TextField
                  value={localPath}
                  onChange={(e) => setLocalPath(e.target.value)}
                  placeholder="E:/code/my-repo"
                />
                <p className="text-xs text-muted-foreground">
                  Local filesystem path where this repository is located
                </p>
              </div>

              <div className="space-y-1">
                <label className="text-sm font-medium text-foreground">Remote URL</label>
                <TextField
                  value={remoteUrl}
                  onChange={(e) => setRemoteUrl(e.target.value)}
                  placeholder="git@github.com:user/repo.git"
                />
                <p className="text-xs text-muted-foreground">
                  Git remote repository URL (SSH or HTTPS)
                </p>
              </div>

              <div className="flex gap-4">
                <div className="flex-1 space-y-1">
                  <label className="text-sm font-medium text-foreground">Default Branch</label>
                  <TextField
                    value={defaultBranch}
                    onChange={(e) => setDefaultBranch(e.target.value)}
                    placeholder="main"
                  />
                </div>
                <div className="flex-1 space-y-1">
                  <label className="text-sm font-medium text-foreground">Provider</label>
                  <TextField
                    value={provider}
                    onChange={(e) => setProvider(e.target.value)}
                    placeholder="github, gitlab, etc."
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-4">
                <Button
                  variant="destructive"
                  onClick={handleDelete}
                  disabled={deleteRepository.isPending}
                >
                  <Trash2 size={14} className="mr-1" />
                  {deleteRepository.isPending ? <Spinner /> : 'Delete Repository'}
                </Button>
                <Button
                  onClick={handleSave}
                  disabled={updateRepository.isPending || !name.trim()}
                >
                  {updateRepository.isPending ? <Spinner /> : 'Save Changes'}
                </Button>
              </div>

              {updateRepository.isSuccess && (
                <Alert>
                  <AlertTitle>Saved</AlertTitle>
                  <AlertDescription>Repository settings updated successfully.</AlertDescription>
                </Alert>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
