import { useState } from 'react';
import { Button } from '@/components/aui/button';
import { TextField as Input } from '@/components/aui/text-field';
import { TextArea as Textarea } from '@/components/aui/text-area';
import { Checkbox } from '@/components/aui/checkbox';
import { Badge } from '@/components/aui/badge';
import { Select } from '@/components/aui/select';
import {
  Dialog,
} from '@/components/aui/dialog';
import { FavoriteToggle } from '@/shared/components/favorite-toggle';
import { useTranslation } from 'react-i18next';
import { ClipboardCheck, Lock, Plus } from 'lucide-react';
import { Delete02Icon, PencilEdit01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { toast } from '@/components/aui/toaster';
import { useConfirm } from '@/shared/confirm/use-confirm';
import { useAuth } from '@/modules/auth/hooks/use-auth';
import {
  useChecklists,
  useCreateChecklist,
  useDeleteChecklist,
  useUpdateChecklist,
} from '@/modules/acceptance/hooks/use-acceptance';
import type { ChecklistItem, CompletenessChecklist } from '@/modules/acceptance/api/acceptance-api';

/** 与服务端 schema 注释对齐的项目类型枚举 */
const PROJECT_TYPES = ['backend', 'frontend', 'mobile', 'library', 'api'] as const;
const SEVERITIES = ['critical', 'high', 'medium', 'low'] as const;

const EMPTY_ITEM: ChecklistItem = { category: '', content: '', severity: 'medium' };

interface ChecklistDraft {
  name: string;
  description: string;
  projectType: string;
  techStack: string;
  checklist: ChecklistItem[];
}

const EMPTY_DRAFT: ChecklistDraft = {
  name: '',
  description: '',
  projectType: 'backend',
  techStack: '',
  checklist: [{ ...EMPTY_ITEM }],
};

/** 完备性清单设置子页：系统预置可见、团队自定义创建/编辑/删除（审计清单的管理端）
 *  批 12 affectui 化：PageShell/SettingsHeader/ui-card 退役，屏版式行卡自绘。 */
export function ChecklistsSettingsSection() {
  const { t } = useTranslation();

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-6 py-8">
      {/* 页头（screens 安静形态） */}
      <header className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-1 flex size-6 shrink-0 items-center justify-center rounded-md bg-accent-blue/10 text-accent-blue">
            <ClipboardCheck className="size-4" />
          </span>
          <div className="min-w-0">
            <h1 className="text-2xl font-medium leading-normal text-foreground">
              {t('settings.checklists')}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">{t('settings.checklistsDesc')}</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <FavoriteToggle label={t('settings.checklists').trim()} />
        </div>
      </header>
      <ChecklistsCard />
    </div>
  );
}

function ChecklistRow({
  checklist,
  mine,
  onEdit,
  onDelete,
}: {
  checklist: CompletenessChecklist;
  mine: boolean;
  onEdit: (c: CompletenessChecklist) => void;
  onDelete: (c: CompletenessChecklist) => void;
}) {
  const { t } = useTranslation();
  const items = checklist.checklist ?? [];

  return (
    <div className="rounded-lg border bg-card p-3">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-2">
            <span className="truncate text-sm font-medium">{checklist.name}</span>
            {checklist.isSystem ? (
              <Badge tone="neutral" className="gap-1 text-2xs">
                <Lock className="size-3" />
                {t('settings.checklistsSystemBadge')}
              </Badge>
            ) : (
              <Badge tone="neutral" className="text-2xs">
                v{checklist.version}
              </Badge>
            )}
          </div>
          {checklist.description && (
            <p className="text-xs text-muted-foreground">{checklist.description}</p>
          )}
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone="neutral" className="font-mono text-2xs">
              {checklist.projectType}
            </Badge>
            <Badge tone="neutral" className="font-mono text-2xs">
              {checklist.techStack}
            </Badge>
            <span className="text-xs text-muted-foreground">
              {t('settings.checklistsItemsCount', { count: items.length })}
            </span>
          </div>
        </div>
        {!checklist.isSystem && mine && (
          <div className="flex shrink-0 items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              icon={<HugeiconsIcon icon={PencilEdit01Icon} size={14} />}
              aria-label="编辑"
              title="编辑"
              onClick={() => onEdit(checklist)}
            />
            <Button
              variant="ghost"
              size="sm"
              icon={<HugeiconsIcon icon={Delete02Icon} size={14} className="text-accent-red" />}
              aria-label="删除"
              title="删除"
              onClick={() => onDelete(checklist)}
            />
          </div>
        )}
      </div>
    </div>
  );
}

function ChecklistsCard() {
  const { t } = useTranslation();
  const confirmAction = useConfirm();
  const { currentUser } = useAuth();
  const { data: checklists = [], isLoading } = useChecklists();
  const createChecklist = useCreateChecklist();
  const updateChecklist = useUpdateChecklist();
  const deleteChecklist = useDeleteChecklist();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<ChecklistDraft>(EMPTY_DRAFT);

  const systemChecklists = checklists.filter((c) => c.isSystem);
  const teamChecklists = checklists.filter((c) => !c.isSystem);

  const openCreate = () => {
    setEditingId(null);
    setDraft({ ...EMPTY_DRAFT, checklist: [{ ...EMPTY_ITEM }] });
    setDialogOpen(true);
  };

  const openEdit = (c: CompletenessChecklist) => {
    setEditingId(c.id);
    setDraft({
      name: c.name,
      description: c.description ?? '',
      projectType: c.projectType,
      techStack: c.techStack,
      checklist: (c.checklist ?? []).map((item) => ({ ...item })),
    });
    setDialogOpen(true);
  };

  const setItem = (index: number, patch: Partial<ChecklistItem>) => {
    setDraft((prev) => ({
      ...prev,
      checklist: prev.checklist.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    }));
  };

  const handleSave = async () => {
    const items = draft.checklist.filter((item) => item.content.trim());
    if (!draft.name.trim() || items.length === 0 || !draft.techStack.trim()) {
      toast.error(t('settings.checklistsRequired'));
      return;
    }
    const payload = {
      name: draft.name.trim(),
      description: draft.description.trim() || undefined,
      projectType: draft.projectType,
      techStack: draft.techStack.trim(),
      checklist: items.map((item) => ({ ...item, content: item.content.trim() })),
    };
    try {
      if (editingId) {
        await updateChecklist.mutateAsync({
          id: editingId,
          patch: {
            name: payload.name,
            description: payload.description,
            checklist: payload.checklist,
          },
        });
        toast.success(t('settings.checklistsUpdated'));
      } else {
        await createChecklist.mutateAsync(payload);
        toast.success(t('settings.checklistsCreated'));
      }
      setDialogOpen(false);
    } catch (e) {
      toast.error((e as Error).message || t('settings.updateFailed'));
    }
  };

  const handleDelete = async (c: CompletenessChecklist) => {
    const ok = await confirmAction({
      title: t('settings.checklistsDeleteConfirmTitle'),
      description: t('settings.checklistsDeleteConfirm', { name: c.name }),
      confirmText: t('common.delete'),
      cancelText: t('common.cancel'),
      variant: 'destructive',
    });
    if (!ok) return;
    try {
      await deleteChecklist.mutateAsync(c.id);
      toast.success(t('settings.checklistsDeleted'));
    } catch (e) {
      toast.error((e as Error).message || t('settings.deleteFailed'));
    }
  };

  const renderGroup = (list: CompletenessChecklist[], emptyKey: string) =>
    isLoading ? (
      <div className="text-sm text-muted-foreground">{t('common.loading')}</div>
    ) : list.length === 0 ? (
      <div className="text-sm text-muted-foreground">{t(emptyKey)}</div>
    ) : (
      <div className="space-y-2">
        {list.map((c) => (
          <ChecklistRow
            key={c.id}
            checklist={c}
            mine={!!currentUser && c.ownerId === currentUser.id}
            onEdit={openEdit}
            onDelete={handleDelete}
          />
        ))}
      </div>
    );

  return (
    <section aria-label={t('settings.checklistsTitle')} className="rounded-xl border border-border bg-card">
      <div className="flex items-start justify-between gap-4 border-b border-border/60 px-5 py-4">
        <div className="flex min-w-0 items-center gap-2">
          <ClipboardCheck className="size-4 shrink-0 text-accent-blue" />
          <h2 className="text-sm font-medium text-foreground">{t('settings.checklistsTitle')}</h2>
        </div>
        <Button size="sm" onClick={openCreate}>
          <Plus className="mr-1 size-3.5" />
          {t('settings.checklistsCreate')}
        </Button>
      </div>
      <div className="space-y-5 px-5 py-4">
        <section className="space-y-2">
          <h4 className="text-xs font-medium text-muted-foreground">
            {t('settings.checklistsSystemGroup')}
          </h4>
          {renderGroup(systemChecklists, 'settings.checklistsSystemEmpty')}
        </section>
        <section className="space-y-2">
          <h4 className="text-xs font-medium text-muted-foreground">
            {t('settings.checklistsTeamGroup')}
          </h4>
          {renderGroup(teamChecklists, 'settings.checklistsTeamEmpty')}
        </section>
      </div>

      <Dialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        width={512}
        title={editingId ? t('settings.checklistsEdit') : t('settings.checklistsCreate')}
        description={t('settings.checklistsDialogDesc')}
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setDialogOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              size="sm"
              onClick={handleSave}
              disabled={createChecklist.isPending || updateChecklist.isPending}
            >
              {t('common.save')}
            </Button>
          </>
        }
      >
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium">{t('settings.checklistsName')}</label>
              <Input
                value={draft.name}
                onChange={(e) => setDraft((p) => ({ ...p, name: e.target.value }))}
                placeholder={t('settings.checklistsNamePlaceholder')}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium">{t('settings.checklistsDescription')}</label>
              <Textarea
                value={draft.description}
                onChange={(e) => setDraft((p) => ({ ...p, description: e.target.value }))}
                minRows={2}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium">{t('settings.checklistsProjectType')}</label>
                <Select
                  value={draft.projectType}
                  onChange={(v) => setDraft((p) => ({ ...p, projectType: v }))}
                  options={PROJECT_TYPES.map((pt) => ({ value: pt, label: pt }))}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium">{t('settings.checklistsTechStack')}</label>
                <Input
                  value={draft.techStack}
                  onChange={(e) => setDraft((p) => ({ ...p, techStack: e.target.value }))}
                  placeholder="ts-node / react / go-gin"
                  inputClassName="font-mono"
                />
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium">{t('settings.checklistItems')}</label>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    setDraft((p) => ({ ...p, checklist: [...p.checklist, { ...EMPTY_ITEM }] }))
                  }
                >
                  <Plus className="mr-1 size-3" />
                  {t('settings.checklistsAddItem')}
                </Button>
              </div>
              <div className="space-y-2">
                {draft.checklist.map((item, index) => (
                  <div key={index} className="space-y-1.5 rounded-lg border p-2.5">
                    <div className="flex items-center gap-2">
                      <Input
                        value={item.category}
                        onChange={(e) => setItem(index, { category: e.target.value })}
                        placeholder={t('settings.checklistItemCategory')}
                        className="flex-1"
                        size="sm"
                        inputClassName="text-xs"
                      />
                      <Select
                        value={item.severity}
                        onChange={(v) => setItem(index, { severity: v })}
                        options={SEVERITIES.map((s) => ({ value: s, label: t(`acceptance.severity.${s}`) }))}
                        className="w-28"
                        size="sm"
                      />
                      <Button
                        variant="ghost"
                        size="sm"
                        icon={<HugeiconsIcon icon={Delete02Icon} size={14} className="text-accent-red" />}
                        aria-label="移除该验收项"
                        title="移除该验收项"
                        onClick={() =>
                          setDraft((p) => ({
                            ...p,
                            checklist: p.checklist.filter((_, i) => i !== index),
                          }))
                        }
                        disabled={draft.checklist.length === 1}
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <Input
                        value={item.content}
                        onChange={(e) => setItem(index, { content: e.target.value })}
                        placeholder={t('settings.checklistItemContent')}
                        className="h-8 flex-1 text-xs"
                      />
                      <label className="flex shrink-0 cursor-pointer items-center gap-1.5 text-xs text-muted-foreground">
                        <Checkbox
                          checked={!!item.autoFixable}
                          onChange={(checked) => setItem(index, { autoFixable: !!checked })}
                        />
                        {t('settings.checklistItemAutoFixable')}
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
      </Dialog>
    </section>
  );
}
