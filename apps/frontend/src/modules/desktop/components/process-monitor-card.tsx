/**
 * 本机进程监控卡片（CAP-A-14 可观测性切片，桌面模式专属）。
 * 壳托管进程的角色化清单：监听端口 + 内存占用，5s 自动轮询 + 手动刷新。
 * web 模式渲染 null（与 LocalDaemonCard 同门槛）。
 * 批 13 aui 化：SectionCard/StatusPill（semantic）→ 本地 QuietCard（clean 发丝卡）+
 * aui Badge（tone 语义档）。
 */
import { useTranslation } from 'react-i18next';
import { AppWindow, Bot, Cpu, Monitor, RefreshCw, Server } from 'lucide-react';
import { isDesktopShellAvailable, type DesktopProcessStat } from '@/shared/types/electron-api';
import { useProcessStats } from '../hooks/use-process-stats';
import { QuietCard } from './quiet-card';
import { Badge } from '@/components/aui/badge';
import { Button } from '@/components/aui/button';
import { Alert } from '@/components/aui/o-alert';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/aui/o-table';
import { Skeleton } from '@/components/aui/skeleton';
/** 旧复合骨架（@mox-hub/ui SkeletonTable）等价物：表头 + rows×columns 灰条（aui Skeleton 组合） */
function SkeletonTable({ rows, columns }: { rows: number; columns: number }) {
  return (
    <div className="space-y-3" role="status" aria-label="加载中">
      <div className="flex gap-3 px-1">
        {Array.from({ length: columns }).map((_, i) => (
          <Skeleton key={i} height={16} className="flex-1" />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 rounded-lg border border-border p-3">
          {Array.from({ length: columns }).map((_, j) => (
            <Skeleton key={j} height={16} className="flex-1" />
          ))}
        </div>
      ))}
    </div>
  );
}


const ROLE_ICONS: Record<DesktopProcessStat['role'], typeof Cpu> = {
  shell: AppWindow,
  backend: Server,
  daemon: Bot,
  'frontend-dev': Monitor,
};

const ROLE_LABEL_KEYS: Record<DesktopProcessStat['role'], string> = {
  shell: 'settings.desktopProcessRoleShell',
  backend: 'settings.desktopProcessRoleBackend',
  daemon: 'settings.desktopProcessRoleDaemon',
  'frontend-dev': 'settings.desktopProcessRoleFrontend',
};

export function ProcessMonitorCard() {
  const { t } = useTranslation();
  const { processes, isLoading, error, refresh } = useProcessStats();

  if (!isDesktopShellAvailable()) {
    return null;
  }

  return (
    <QuietCard
      icon={Cpu}
      iconColor="text-accent-blue"
      title={t('settings.desktopProcessTitle')}
      description={t('settings.desktopProcessDesc')}
      actions={
        <Button size="sm" variant="secondary" onClick={() => void refresh()}>
          <RefreshCw className="mr-1 size-3.5" />
          {t('settings.desktopProcessRefresh')}
        </Button>
      }
    >
      {error ? (
        <p className="mb-2 text-xs text-destructive">{error}</p>
      ) : null}
      {isLoading && processes.length === 0 ? (
        <SkeletonTable rows={3} columns={4} />
      ) : (
        <div className="overflow-hidden rounded-lg border border-border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('settings.desktopProcessColProcess')}</TableHead>
                <TableHead>{t('settings.desktopProcessColPid')}</TableHead>
                <TableHead>{t('settings.desktopProcessColPort')}</TableHead>
                <TableHead>{t('settings.desktopProcessColMemory')}</TableHead>
                <TableHead>{t('settings.desktopProcessColStatus')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {processes.map((proc) => {
                const Icon = ROLE_ICONS[proc.role];
                return (
                  <TableRow key={proc.role} className={proc.running ? undefined : 'opacity-55'}>
                    <TableCell>
                      <span className="flex items-center gap-2">
                        <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-accent-blue/10 text-accent-blue">
                          <Icon className="size-3.5" />
                        </span>
                        {t(ROLE_LABEL_KEYS[proc.role])}
                      </span>
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {proc.pid > 0 ? proc.pid : '—'}
                    </TableCell>
                    <TableCell className="font-mono text-xs">{proc.port ?? '—'}</TableCell>
                    <TableCell className="font-mono text-xs">
                      {proc.memoryMB != null ? `${proc.memoryMB} MB` : '—'}
                    </TableCell>
                    <TableCell>
                      <Badge tone={proc.running ? 'success' : 'neutral'} dot>
                        {proc.running ? t('settings.runtimeOnline') : t('settings.runtimeOffline')}
                      </Badge>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
      <Alert>
        <Monitor className="size-4" />
        {t('settings.desktopProcessTip')}
      </Alert>
    </QuietCard>
  );
}
