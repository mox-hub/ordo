/**
 * 设置·「备份与恢复」区块（CAP-A-03 / G7-a）。
 *
 * 批 12 affectui 化：PageShell/SettingsHeader/ui-card 退役，版式 = settings-* 屏
 * 「标题+副题 + 行卡」自绘（数据 hooks 与恢复确认对话框留 workspace 域不变）。
 *
 * 结构：备份分区（全库立即备份 + 按工作区备份选择器）+ 备份列表（时间/范围/大小）
 * + 恢复入口（RestoreConfirmDialog 强确认，destructive 语义）；无备份空态给诚实文案。
 */
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DatabaseBackup, HardDriveDownload, Inbox, RefreshCw } from 'lucide-react';

import { FavoriteToggle } from '@/shared/components/favorite-toggle';
import { Button } from '@/components/aui/button';
import { Badge } from '@/components/aui/badge';
import { Spinner } from '@/components/aui/spinner';
import { Select } from '@/components/aui/select';
import { Skeleton } from '@/components/aui/skeleton';
import { useWorkspaceList } from '@/modules/workspace/hooks/use-workspace-list';
import {
  useCreateWorkspaceBackup,
  useWorkspaceBackups,
} from '@/modules/workspace/hooks/use-workspace-backups';
import type { WorkspaceBackup } from '@/modules/workspace/api/workspace-api';
import { RestoreConfirmDialog } from '@/modules/workspace/components/restore-confirm-dialog';

/** 字节数人性化展示（本区块专用，避免为一次展示引入共享工具） */
function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value >= 100 ? Math.round(value) : value.toFixed(1)} ${units[unit]}`;
}

export function BackupsSection() {
  const { t } = useTranslation();
  const { data: backups, isLoading, refetch, isFetching } = useWorkspaceBackups();
  const { data: workspacesRes } = useWorkspaceList();
  const createBackup = useCreateWorkspaceBackup();

  // 单区备份目标（含 default）；空串 = 未选择
  const [workspaceTarget, setWorkspaceTarget] = useState('');
  const [restoreTarget, setRestoreTarget] = useState<WorkspaceBackup | null>(null);
  const [restoreOpen, setRestoreOpen] = useState(false);

  const openRestore = (backup: WorkspaceBackup) => {
    setRestoreTarget(backup);
    setRestoreOpen(true);
  };

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-6 py-8">
      {/* 页头（screens 安静形态） */}
      <header className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-1 flex size-6 shrink-0 items-center justify-center rounded-md bg-accent-blue/10 text-accent-blue">
            <DatabaseBackup className="size-4" />
          </span>
          <div className="min-w-0">
            <h1 className="text-2xl font-medium leading-normal text-foreground">
              {t('workspace.backups.title')}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">{t('workspace.backups.desc')}</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <FavoriteToggle label={t('workspace.backups.title').trim()} />
        </div>
      </header>
      <RestoreConfirmDialog
        backup={restoreTarget}
        open={restoreOpen}
        onOpenChange={setRestoreOpen}
      />

      {/* 备份创建卡 */}
      <section aria-label={t('workspace.backups.backupAllTitle')} className="rounded-xl border border-border bg-card">
        <div className="border-b border-border/60 px-5 py-4">
          <h2 className="text-sm font-medium text-foreground">{t('workspace.backups.backupAllTitle')}</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">{t('workspace.backups.desc')}</p>
        </div>
        <div className="space-y-5 px-5 py-4">
          {/* 全库备份 */}
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground">
              {t('workspace.backups.backupAllDesc')}
            </p>
            <Button
              onClick={() => createBackup.mutate({ scope: 'all' })}
              disabled={createBackup.isPending}
              className="shrink-0 gap-2"
            >
              {createBackup.isPending ? (
                <Spinner className="text-inherit" />
              ) : (
                <DatabaseBackup className="h-4 w-4" />
              )}
              {t('workspace.backups.backupNow')}
            </Button>
          </div>

          {/* 按工作区备份：设置页无工作区管理列表，用选择器 + 行内按钮承担同职责 */}
          <div className="rounded-lg border border-dashed border-border p-4">
            <p className="text-sm font-medium text-foreground">
              {t('workspace.backups.backupWsTitle')}
            </p>
            <div className="mt-2 flex items-center gap-2">
              <Select
                value={workspaceTarget}
                onChange={(v) => setWorkspaceTarget(v)}
                options={[
                  { value: '', label: t('workspace.backups.wsSelectPlaceholder') },
                  ...(workspacesRes?.workspaces ?? []).map((ws) => ({
                    value: ws.id,
                    label: ws.id === 'default' ? t('workspace.backups.defaultWsName') : ws.name,
                  })),
                ]}
                placeholder={t('workspace.backups.wsSelectPlaceholder')}
                className="max-w-64"
                aria-label={t('workspace.backups.wsSelectLabel')}
              />
              <Button
                variant="secondary"
                disabled={!workspaceTarget || createBackup.isPending}
                onClick={() =>
                  workspaceTarget &&
                  createBackup.mutate({ scope: 'workspace', workspaceId: workspaceTarget })
                }
                className="gap-2"
              >
                {createBackup.isPending ? (
                  <Spinner className="text-inherit" />
                ) : (
                  <DatabaseBackup className="h-4 w-4" />
                )}
                {t('workspace.backups.backupWsButton')}
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* 备份列表 */}
      <section aria-label={t('workspace.backups.listTitle')} className="rounded-xl border border-border bg-card">
        <div className="flex items-start justify-between gap-4 border-b border-border/60 px-5 py-4">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 text-sm font-medium text-foreground">
              <HardDriveDownload className="size-4 shrink-0 text-muted-foreground" />
              {t('workspace.backups.listTitle')}
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {t('workspace.backups.listDesc', { count: 10 })}
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
            className="gap-1.5"
          >
            {isFetching ? <Spinner className="text-inherit" /> : <RefreshCw className="h-4 w-4" />}
            {t('common.refresh')}
          </Button>
        </div>
        <div className="px-5 py-4">
          {isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3">
                  <div className="flex-1 space-y-2">
                    <Skeleton height={16} width="33.333%" />
                    <Skeleton height={12} width="50%" />
                    <Skeleton height={12} />
                    <Skeleton height={12} width="66.666%" />
                  </div>
                </div>
              ))}
            </div>
          ) : !backups || backups.length === 0 ? (
            <div className="flex items-center gap-2 p-2 text-sm text-muted-foreground">
              <Inbox className="h-4 w-4" />
              {t('workspace.backups.empty')}
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {backups.map((backup) => (
                <li
                  key={backup.id}
                  className="flex items-center justify-between gap-3 py-2.5"
                >
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium">
                        {new Date(backup.createdAt).toLocaleString()}
                      </span>
                      <Badge tone="neutral">
                        {backup.scope === 'all'
                          ? t('workspace.backups.scopeAll')
                          : (backup.workspaceName ?? backup.workspaceId)}
                      </Badge>
                      {backup.reason === 'pre-restore' && (
                        <Badge tone="neutral">
                          {t('workspace.backups.reasonPreRestore')}
                        </Badge>
                      )}
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {t('workspace.backups.fileSummary', {
                        count: backup.files.length,
                        size: formatBytes(backup.totalBytes),
                      })}
                    </span>
                  </div>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => openRestore(backup)}
                  >
                    {t('workspace.backups.restoreButton')}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
