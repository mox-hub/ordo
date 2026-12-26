import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CircleUser, Plus } from 'lucide-react';
import { PencilEdit02Icon, Delete02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { FavoriteToggle } from '@/shared/components/favorite-toggle';
import { Skeleton } from '@/components/aui/skeleton';
import { Alert, AlertDescription } from '@/components/aui/o-alert';

import { EmptyState } from '@/shared/components/empty-state';
import { StatusIconFrame } from '@/shared/status/status-icon-frame';
import { Badge } from '@/components/aui/badge';
import { Button } from '@/components/aui/button';
import { TextField } from '@/components/aui/text-field';
import { TextArea } from '@/components/aui/text-area';
import {
  Dialog,
} from '@/components/aui/dialog';
import { toast } from '@/components/aui/toaster';
import { SegmentedControl } from '@/components/aui/segmented-control';
import { useConfirm } from '@/shared/confirm/use-confirm';
import { useAuth } from '@/modules/auth/hooks/use-auth';
import { deriveSlugKey } from '@/shared/lib/slug-key';
import {
  useProjectRoles,
  useCreateProjectRole,
  useUpdateProjectRole,
  useDeleteProjectRole,
  type ProjectRoleDefinition,
} from '../hooks/use-metadata';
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

interface RoleDraft {
  key: string;
  name: string;
  description: string;
}

const DEFAULT_ROLES = [
  { key: 'frontend-dev', name: 'Frontend Developer' },
  { key: 'backend-dev', name: 'Backend Developer' },
  { key: 'fullstack-dev', name: 'Fullstack Developer' },
  { key: 'qa', name: 'QA Engineer' },
  { key: 'pm', name: 'Product Manager' },
  { key: 'designer', name: 'Designer' },
  { key: 'devops', name: 'DevOps Engineer' },
];

type RoleScopeFilter = 'all' | 'global' | 'project';

/**
 * 设置·角色（管理面统一批 2026-10-01）：作用域分段 + DefinitionRow 行卡
 * （xl 底框图标 + 双行文本 + hover 操作），行点击编辑；角色无 order 能力，不做拖拽。
 * key 由名称自动派生（内部标识，弹窗只读展示）。
 */
export function RoleManager() {
  const { t } = useTranslation();
  const confirmAction = useConfirm();
  const { isAdmin } = useAuth();
  const { data: roles = [], isLoading, error, refetch } = useProjectRoles();
  const createRole = useCreateProjectRole();
  const updateRole = useUpdateProjectRole();
  const deleteRole = useDeleteProjectRole();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<ProjectRoleDefinition | null>(null);
  const [scopeFilter, setScopeFilter] = useState<RoleScopeFilter>('all');

  const displayRoles = roles.filter((role) => {
    if (scopeFilter === 'global') return !role.projectId;
    if (scopeFilter === 'project') return Boolean(role.projectId);
    return true;
  });

  const openCreate = () => {
    setEditing(null);
    setDialogOpen(true);
  };

  const openEdit = (role: ProjectRoleDefinition) => {
    if (!isAdmin) return;
    setEditing(role);
    setDialogOpen(true);
  };

  const handleSubmit = async (draft: RoleDraft) => {
    try {
      if (editing) {
        await updateRole.mutateAsync({ id: editing.id, data: draft });
      } else {
        await createRole.mutateAsync(draft);
      }
      setDialogOpen(false);
      setEditing(null);
    } catch {
      toast.error(t('settings.saveFailed'));
    }
  };

  const handleDelete = async (role: ProjectRoleDefinition) => {
    const ok = await confirmAction({
      title: t('common.delete'),
      description: t('common.deleteConfirm'),
      confirmText: t('common.confirm'),
      cancelText: t('common.cancel'),
      variant: 'destructive',
    });
    if (!ok) return;
    try {
      await deleteRole.mutateAsync(role.id);
    } catch {
      toast.error(t('settings.deleteFailed'));
    }
  };

  const addDefaultRole = async (role: { key: string; name: string }) => {
    try {
      await createRole.mutateAsync(role);
    } catch {
      toast.error(t('settings.saveFailed'));
    }
  };

  return (
    <div
      className="mx-auto w-full max-w-3xl space-y-6 px-6 py-8 bg-background text-foreground"
      data-ai-page="settings.roles"
      data-ai-component="settings.roles.shell"
      data-ai-role="page"
    >
      {/* 页头（screens 安静形态，批 12 版式自绘，替代 SettingsHeader 吸顶头） */}
      <header className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-1 flex size-6 shrink-0 items-center justify-center rounded-md bg-accent-purple/10 text-accent-purple">
            <CircleUser className="size-4" />
          </span>
          <div className="min-w-0">
            <h1 className="text-2xl font-medium leading-normal text-foreground">
              {t('settings.roles')}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">{t('settings.rolesDesc')}</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <span className="text-xs text-content-text-muted tabular-nums">
            {t('settings.itemCount', { count: displayRoles.length })}
          </span>
          <FavoriteToggle label={String(t('settings.roles')).trim()} />
        </div>
      </header>
      <div className="flex justify-center">
        <SegmentedControl<RoleScopeFilter>
          variant="tray"
          value={scopeFilter}
          onChange={setScopeFilter}
          options={[
            { value: 'all', label: t('common.all') },
            { value: 'global', label: t('settings.globalAccess') },
            { value: 'project', label: t('settings.projectOnlyRole') },
          ]}
        />
      </div>

      {isLoading ? (
        <div className="overflow-hidden rounded-lg border border-border bg-card">
          <SkeletonTable rows={6} columns={3} />
        </div>
      ) : error ? (
        <Alert variant="destructive">
          <AlertDescription className="flex items-center justify-between gap-3">
            <span>{t('settings.roleLoadFailed')}</span>
            <Button size="sm" variant="secondary" onClick={() => void refetch()}>
              {t('common.retry', '重试')}
            </Button>
          </AlertDescription>
        </Alert>
      ) : (
        <>
        {roles.length === 0 ? (
          <div className="flex flex-col gap-4">
            <EmptyState title={t('settings.noRoles')} description={t('settings.rolesDesc')} />
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-muted-foreground">{t('settings.quickAdd')}</span>
              {DEFAULT_ROLES.slice(0, 5).map((role) => (
                <Button
                  key={role.key}
                  variant="secondary"
                  size="sm"
                  disabled={createRole.isPending}
                  onClick={() => void addDefaultRole(role)}
                >
                  <Plus className="size-3" />
                  {role.name}
                </Button>
              ))}
            </div>
          </div>
        ) : displayRoles.length === 0 ? (
          <EmptyState title={t('settings.noRolesInScope')} />
        ) : (
          <section className="overflow-hidden rounded-lg border border-border bg-card">
            {/* 列头（与行同款列宽类保证对齐） */}
            <div className="flex items-center gap-2.5 border-b border-border/60 px-3 py-2 text-3xs font-medium text-content-text-muted">
              <span className="flex w-40 shrink-0 items-center gap-2.5">
                <span className="size-3 shrink-0" />
                {t('settings.roleName')}
              </span>
              <span className="min-w-0 flex-1">{t('settings.roleScope')}</span>
              <span className="w-24 shrink-0">{t('settings.roleScopeType')}</span>
              <span className="w-14 shrink-0" />
            </div>
            <div className="divide-y divide-border/60">
              {displayRoles.map((role) => (
                <div
                  key={role.id}
                  data-slot="definition-row"
                  className="group flex w-full flex-nowrap items-center gap-2.5 bg-card px-1.5 py-2"
                >
                  <button
                    type="button"
                    onClick={() => openEdit(role)}
                    className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 py-0.5 text-start"
                  >
                    <StatusIconFrame
                      icon={CircleUser}
                      tone={role.projectId ? 'info' : 'success'}
                      size="md"
                      className="rounded-lg"
                    />
                    <span className="w-40 shrink-0 truncate text-sm font-medium text-foreground">
                      {role.name}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm text-content-text-secondary">
                      {role.description || role.key}
                    </span>
                  </button>
                  <span className="w-24 shrink-0 text-xs text-content-text-muted">
                    {role.projectId ? (
                      <Badge tone="neutral">{t('settings.projectOnlyRole')}</Badge>
                    ) : (
                      <Badge tone="neutral">{t('settings.globalRole')}</Badge>
                    )}
                  </span>
                  {isAdmin ? (
                    <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        icon={<HugeiconsIcon icon={PencilEdit02Icon} size={14} />}
                        aria-label={t('common.edit')}
                        title={t('common.edit')}
                        onClick={() => openEdit(role)}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        icon={<HugeiconsIcon icon={Delete02Icon} size={14} />}
                        aria-label={t('common.delete')}
                        title={t('common.delete')}
                        disabled={deleteRole.isPending}
                        className="text-destructive hover:text-destructive"
                        onClick={() => void handleDelete(role)}
                      />
                    </div>
                  ) : (
                    <span className="w-14 shrink-0" />
                  )}
                </div>
              ))}
            </div>
          </section>
        )}
        </>
      )}

      <RoleDialog
        key={`${editing?.id ?? 'new'}-${String(dialogOpen)}`}
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) setEditing(null);
        }}
        editing={editing}
        existingKeys={roles.map((r) => r.key)}
        onSubmit={handleSubmit}
        saving={createRole.isPending || updateRole.isPending}
      />
    </div>
  );
}

function RoleDialog({
  open,
  onOpenChange,
  editing,
  existingKeys,
  onSubmit,
  saving,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editing: ProjectRoleDefinition | null;
  existingKeys: string[];
  onSubmit: (draft: RoleDraft) => void | Promise<void>;
  saving?: boolean;
}) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<RoleDraft>(() =>
    editing
      ? { key: editing.key, name: editing.name, description: editing.description || '' }
      : { key: '', name: '', description: '' },
  );

  // 编辑态 key 冻结；新建态随名称派生（deriveSlugKey 纯函数，与状态弹窗同源）
  const effectiveKey = editing
    ? editing.key
    : deriveSlugKey(draft.name, existingKeys, 'role');

  const submit = async () => {
    if (!draft.name.trim()) return;
    await onSubmit({ ...draft, name: draft.name.trim() });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}
      width={448}
      title={editing ? t('settings.editRole') : t('settings.addRole')}
      description={t('settings.rolesDesc')}
      footer={
        <>
                  <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
                    {t('common.cancel')}
                  </Button>
                  <Button type="button" onClick={() => void submit()} disabled={saving || !draft.name.trim()}>
                    {editing ? t('common.save') : t('common.create')}
                  </Button>
        </>
      }>
    <div className="flex flex-col gap-4">
      <div className="space-y-1.5">
        <div className="text-xs text-content-text-secondary">
          {t('settings.roleName')} *
        </div>
        <TextField
          value={draft.name}
          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
          placeholder={t('settings.roleNamePlaceholder')}
          maxLength={50}
        />
      </div>
      <div className="space-y-1.5">
        <div className="text-xs text-content-text-secondary">
          {t('settings.roleScope')}
        </div>
        <TextArea
          value={draft.description}
          onChange={(e) => setDraft({ ...draft, description: e.target.value })}
          placeholder={t('settings.roleScopePlaceholder')}
          minRows={2}
        />
      </div>
      <p className="font-mono text-3xs text-content-text-muted">
        {t('settings.statusKeyDisplay', { key: effectiveKey })}
      </p>
    </div>
    </Dialog>
  );
}
