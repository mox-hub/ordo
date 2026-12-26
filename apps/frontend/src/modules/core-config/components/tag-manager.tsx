import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Tags } from 'lucide-react';
import { ArchiveIcon, ArchiveRestoreIcon, Delete02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { PRESET_SWATCHES } from '@/components/aui/o-color-presets';
import { FavoriteToggle } from '@/shared/components/favorite-toggle';
import { EmptyState } from '@/shared/components/empty-state';
import { Button } from '@/components/aui/button';
import { TextField } from '@/components/aui/text-field';
import { TextArea } from '@/components/aui/text-area';
import { Select } from '@/components/aui/select';
import { Skeleton } from '@/components/aui/skeleton';
import { Alert, AlertDescription } from '@/components/aui/o-alert';

import { SegmentedControl } from '@/components/aui/segmented-control';
import {
  Dialog,
} from '@/components/aui/dialog';
import { Sortable } from '@/components/ui/sortable';
import { ColorPicker } from '@/components/aui/color-picker';
import { toast } from '@/components/aui/toaster';
import { useConfirm } from '@/shared/confirm/use-confirm';
import { cn } from '@/lib/utils';
import { formatDate } from '@/shared/lib/date-format';
import { useAuth } from '@/modules/auth/hooks/use-auth';
import {
  useTags,
  useCreateTag,
  useUpdateTag,
  useDeleteTag,
  type Tag,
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

type ResourceType = 'project' | 'task' | 'document';
type TagFilter = ResourceType;

// 色板收编共享常量（aui/o-color-presets，批 3）
const TAG_DEFAULT_COLOR = PRESET_SWATCHES[0];

const TAG_FILTERS: ResourceType[] = ['project', 'task', 'document'];

const FILTER_I18N_KEY: Record<ResourceType, string> = {
  project: 'settings.typeProject',
  task: 'settings.typeTask',
  document: 'settings.typeDocument',
};

/** 单行表格列宽类（行与列头必须同款保证列对齐） */
const NAME_COL = 'w-40';
const USAGE_COL = 'w-28';
const UPDATED_COL = 'w-28';

interface TagDraft {
  name: string;
  color: string;
  description: string;
  /** 标签归属的单一功能域；创建时默认取当前筛选域，创建后不可更改 */
  resourceType: string;
}

/**
 * 设置·标签（管理面统一批 2026-10-01）：域分段 + DefinitionRow 行卡
 * （xl 色底框图标 + 双行文本 + hover 操作 + 拖拽排序），行点击编辑。
 */
export function TagManager() {
  const { t } = useTranslation();
  const confirmAction = useConfirm();
  const { isAdmin } = useAuth();
  const { data: tags = [], isLoading, error, refetch } = useTags();
  const createTag = useCreateTag();
  const updateTag = useUpdateTag();
  const deleteTag = useDeleteTag();

  const [filter, setFilter] = useState<TagFilter>('project');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Tag | null>(null);

  const filteredTags = useMemo(
    () => tags.filter((tag) => tag.resourceType === filter),
    [tags, filter],
  );

  const openCreate = () => {
    setEditing(null);
    setDialogOpen(true);
  };

  const openEdit = (tag: Tag) => {
    if (!isAdmin) return;
    setEditing(tag);
    setDialogOpen(true);
  };

  const handleArchive = async (tag: Tag) => {
    try {
      await updateTag.mutateAsync({
        id: tag.id,
        data: { ...tag, isArchived: !tag.isArchived },
      });
    } catch {
      toast.error(t('settings.saveFailed'));
    }
  };

  const handleDelete = async (tag: Tag) => {
    const ok = await confirmAction({
      title: t('common.delete'),
      description: t('common.deleteConfirm'),
      confirmText: t('common.confirm'),
      cancelText: t('common.cancel'),
      variant: 'destructive',
    });
    if (!ok) return;
    try {
      await deleteTag.mutateAsync(tag.id);
    } catch {
      toast.error(t('settings.deleteFailed'));
    }
  };

  // 拖拽排序：落放一次性提交，仅并发回写 order 发生变化的项
  const handleReorder = async (next: Tag[]) => {
    try {
      await Promise.all(
        next
          .map((tag, index) => ({ tag, order: index }))
          .filter(({ tag, order }) => tag.order !== order)
          .map(({ tag, order }) =>
            updateTag.mutateAsync({ id: tag.id, data: { ...tag, order } }),
          ),
      );
    } catch {
      toast.error(t('settings.saveFailed'));
    }
  };

  const handleSubmit = async (draft: TagDraft) => {
    try {
      if (editing) {
        await updateTag.mutateAsync({ id: editing.id, data: draft });
      } else {
        await createTag.mutateAsync(draft);
      }
      setDialogOpen(false);
      setEditing(null);
    } catch {
      toast.error(t('settings.saveFailed'));
    }
  };

  return (
    <div
      className="mx-auto w-full max-w-3xl space-y-6 px-6 py-8 bg-background text-foreground"
      data-ai-page="settings.labels"
      data-ai-component="settings.labels.shell"
      data-ai-role="page"
    >
      {/* 页头（screens 安静形态，批 12 版式自绘，替代 SettingsHeader 吸顶头） */}
      <header className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-1 flex size-6 shrink-0 items-center justify-center rounded-md bg-accent-blue/10 text-accent-blue">
            <Tags className="size-4" />
          </span>
          <div className="min-w-0">
            <h1 className="text-2xl font-medium leading-normal text-foreground">
              {t('settings.labels')}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">{t('settings.labelsDesc')}</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <span className="text-xs text-content-text-muted tabular-nums">
            {t('settings.itemCount', { count: filteredTags.length })}
          </span>
          <FavoriteToggle label={String(t('settings.labels')).trim()} />
          {/* 标签创建是管理员能力（服务端 RolesGuard），普通用户隐藏入口避免必 403 */}
          {isAdmin ? (
            <Button
              size="sm"
              icon={<Plus className="size-3.5" />}
              onClick={openCreate}
            >
              {t('settings.addLabel')}
            </Button>
          ) : null}
        </div>
      </header>
      <div className="flex justify-center">
        <SegmentedControl<TagFilter>
          variant="tray"
          value={filter}
          onChange={setFilter}
          options={TAG_FILTERS.map((f) => ({
            value: f,
            label: t(FILTER_I18N_KEY[f]),
          }))}
        />
      </div>

      {isLoading ? (
        <div className="overflow-hidden rounded-lg border border-border bg-card">
          <SkeletonTable rows={6} columns={3} />
        </div>
      ) : error ? (
        <Alert variant="destructive">
          <AlertDescription className="flex items-center justify-between gap-3">
            <span>{t('settings.loadFailed')}</span>
            <Button size="sm" variant="secondary" onClick={() => void refetch()}>
              {t('common.retry', '重试')}
            </Button>
          </AlertDescription>
        </Alert>
      ) : filteredTags.length === 0 ? (
        <EmptyState
          title={t('settings.noTags')}
          description={t('settings.labelsDesc')}
          action={
            isAdmin ? (
              <Button size="sm" className="gap-1" onClick={openCreate}>
                <Plus className="size-4" />
                {t('settings.addLabel')}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <section className="overflow-hidden rounded-lg border border-border bg-card">
          {/* 列头（与行同款列宽类保证对齐） */}
          <div className="flex items-center gap-2.5 border-b border-border/60 px-1.5 py-2 text-3xs font-medium text-content-text-muted">
            <span className="w-3.5 shrink-0" />
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <span className="size-3 shrink-0" />
              <span className={cn('shrink-0', NAME_COL)}>{t('settings.labelName')}</span>
              <span className="min-w-0 flex-1">{t('settings.labelDesc')}</span>
            </div>
            <span className={cn('shrink-0', USAGE_COL)}>{t('settings.labelUsage')}</span>
            <span className={cn('shrink-0', UPDATED_COL)}>{t('settings.labelUpdatedAt')}</span>
            <span className="w-14 shrink-0" />
          </div>
          <Sortable
            value={filteredTags}
            getItemValue={(tag) => tag.id}
            onValueChange={() => {
              // 受控源为 React Query：落放经 onValueCommit 持久化后回读生效
            }}
            onValueCommit={isAdmin ? (next) => void handleReorder(next) : undefined}
            render={<div className="divide-y divide-border/60" />}
          >
            {filteredTags.map((tag) => (
              <div
                key={tag.id}
                data-slot="definition-row"
                className="group flex w-full flex-nowrap items-center gap-2.5 bg-card px-1.5 py-2"
              >
                <button
                  type="button"
                  onClick={() => openEdit(tag)}
                  className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 py-0.5 text-start"
                >
                  <span
                    className="size-3 shrink-0 rounded-full"
                    style={{ backgroundColor: tag.color || TAG_DEFAULT_COLOR }}
                  />
                  <span className={cn('shrink-0 truncate text-sm font-medium text-foreground', NAME_COL)}>
                    {tag.name}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm text-content-text-secondary">
                    {tag.description || undefined}
                  </span>
                </button>
                <span className={cn('shrink-0 text-xs text-content-text-muted', USAGE_COL)}>
                  {t('settings.labelUsageCount', { count: tag.usageCount ?? 0 })}
                </span>
                <span className={cn('shrink-0 text-xs text-content-text-muted', UPDATED_COL)}>
                  {formatDate(tag.updatedAt)}
                </span>
                {isAdmin ? (
                  <div className="mr-1 flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      icon={tag.isArchived ? <HugeiconsIcon icon={ArchiveRestoreIcon} size={14} /> : <HugeiconsIcon icon={ArchiveIcon} size={14} />}
                      aria-label={tag.isArchived ? t('settings.restore') : t('common.archive')}
                      title={tag.isArchived ? t('settings.restore') : t('common.archive')}
                      disabled={updateTag.isPending}
                      onClick={() => void handleArchive(tag)}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      icon={<HugeiconsIcon icon={Delete02Icon} size={14} />}
                      aria-label={t('common.delete')}
                      title={t('common.delete')}
                      disabled={deleteTag.isPending}
                      className="text-destructive hover:text-destructive"
                      onClick={() => void handleDelete(tag)}
                    />
                  </div>
                ) : (
                  <span className="w-14 shrink-0" />
                )}
              </div>
            ))}
          </Sortable>
        </section>
      )}

      <TagDialog
        key={`${editing?.id ?? 'new'}-${String(dialogOpen)}`}
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) setEditing(null);
        }}
        editing={editing}
        defaultResourceType={filter}
        onSubmit={handleSubmit}
        saving={createTag.isPending || updateTag.isPending}
      />
    </div>
  );
}

function TagDialog({
  open,
  onOpenChange,
  editing,
  defaultResourceType,
  onSubmit,
  saving,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editing: Tag | null;
  defaultResourceType: TagFilter;
  onSubmit: (draft: TagDraft) => void | Promise<void>;
  saving?: boolean;
}) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<TagDraft>(() =>
    editing
      ? {
          name: editing.name,
          color: editing.color || TAG_DEFAULT_COLOR,
          description: editing.description || '',
          resourceType: editing.resourceType || defaultResourceType,
        }
      : { name: '', color: TAG_DEFAULT_COLOR, description: '', resourceType: defaultResourceType },
  );

  const submit = async () => {
    if (!draft.name.trim()) return;
    await onSubmit({ ...draft, name: draft.name.trim() });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}
      width={448}
      title={editing ? t('settings.editLabel') : t('settings.addLabel')}
      description={t('settings.labelFormDesc')}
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
          {t('settings.labelTypes')}
        </div>
        <Select
          value={draft.resourceType}
          onChange={(resourceType) => setDraft({ ...draft, resourceType })}
          disabled={Boolean(editing)}
          options={TAG_FILTERS.map((type) => ({
            value: type,
            label: t(FILTER_I18N_KEY[type]),
          }))}
        />
      </div>
      <div className="space-y-1.5">
        <div className="text-xs text-content-text-secondary">
          {t('settings.labelName')} *
        </div>
        <TextField
          value={draft.name}
          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
          placeholder={t('settings.labelNamePlaceholder')}
          maxLength={30}
        />
      </div>
      <div className="space-y-1.5">
        <div className="text-xs text-content-text-secondary">
          {t('settings.labelColor')}
        </div>
        <ColorPicker
          value={draft.color}
          onValueChange={(color) => setDraft({ ...draft, color })}
          presets={PRESET_SWATCHES}
          label={t('settings.labelColor')}
        />
      </div>
      <div className="space-y-1.5">
        <div className="text-xs text-content-text-secondary">
          {t('settings.labelDesc')}
        </div>
        <TextArea
          value={draft.description}
          onChange={(e) => setDraft({ ...draft, description: e.target.value })}
          placeholder={t('settings.labelDescPlaceholder')}
          minRows={2}
        />
      </div>
    </div>
    </Dialog>
  );
}
