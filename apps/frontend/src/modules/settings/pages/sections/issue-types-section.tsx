import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sortable } from '@/components/ui/sortable';
import { ChevronRight, Plus, Shapes, Trash2 } from 'lucide-react';
import { MoreHorizontalIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useTranslation } from 'react-i18next';
import { FavoriteToggle } from '@/shared/components/favorite-toggle';
import { StatusIconFrame } from '@/shared/status/status-icon-frame';
import { Button } from '@/components/aui/button';
import { TextField as Input } from '@/components/aui/text-field';
import { ColorPicker } from '@/components/aui/color-picker';
import { Switch } from '@/components/aui/switch';
import { Badge } from '@/components/aui/badge';
import { TextArea as Textarea } from '@/components/aui/text-area';
import {
  Dialog,
} from '@/components/aui/dialog';
import { DropdownMenu } from '@/components/aui/dropdown-menu';
import { Spinner } from '@/components/aui/spinner';
import { EmptyState } from '@/shared/components/empty-state';
import {
  useIssueTypes,
  useCreateIssueType,
  useUpdateIssueType,
  useDeleteIssueType,
} from '@/modules/issue/hooks/use-issue-types';
import { RECOMMENDED_ISSUE_TYPES } from '@/modules/issue/constants/recommended-issue-types';
import type { IssueTypeMeta } from '@/modules/issue/api/issue-type-api';
import { ISSUE_TYPE_ICONS, issueTypeIcon } from '@/shared/components/issue-type-icon';
import { useStatuses } from '@/modules/core-config/hooks/use-metadata';
import { useConfirm } from '@/shared/confirm/use-confirm';
import { toast } from '@/components/aui/toaster';

const ICON_CHOICES = Object.keys(ISSUE_TYPE_ICONS);

/**
 * 任务类型与状态管理（设置 · 任务类型，CAP-A-04 增强重设计）：
 * 类型列表（启用开关 / 拖拽排序 / 统计行）+ 推荐类型库一键添加；
 * 类型详情（基本信息 / 自定义字段 / 状态分组）见 issue-type-detail-section。
 * 批 12 affectui 化：PageShell/SettingsHeader/SectionCard/DefinitionRow/AsyncState/ui-menu
 * 退役 → 屏版式行卡 + aui DropdownMenu 自绘；ui/sortable 为 dnd 内核组合件（登记例外保留，
 * aui 无等价件，见批 12 报告）；页头装饰性 Plus 钮退役（原无 onClick，真实入口在卡头）。
 */
export function IssueTypesSettingsSection() {
  const { t } = useTranslation();

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-6 py-8">
      {/* 页头（screens 安静形态） */}
      <header className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-1 flex size-6 shrink-0 items-center justify-center rounded-md bg-accent-blue/10 text-accent-blue">
            <Shapes className="size-4" />
          </span>
          <div className="min-w-0">
            <h1 className="text-2xl font-medium leading-normal text-foreground">
              {t('settings.issueTypesTitle', '任务类型 & 状态')}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">{t('settings.issueTypesDesc')}</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <FavoriteToggle label={t('settings.issueTypesTitle', '任务类型 & 状态').trim()} />
        </div>
      </header>
      <TypesListCard />
      <RecommendedTypesCard />
    </div>
  );
}

/** 类型统计行：N 个状态 · M 个自定义字段 · K 个任务（状态为全局共享族） */
function useTypeStats() {
  const statusesQuery = useStatuses();
  const globalStatuses = useMemo(
    () => (statusesQuery.data ?? []).filter((s) => !s.projectId),
    [statusesQuery.data],
  );
  return globalStatuses.length;
}

function TypesListCard() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const confirmAction = useConfirm();
  const { types, isLoading } = useIssueTypes(true);
  const updateType = useUpdateIssueType();
  const deleteType = useDeleteIssueType();
  const statusCount = useTypeStats();
  const [createOpen, setCreateOpen] = useState(false);

  // 落放一次性提交：order 以 10 步长重排，仅提交位置变化的项；真实顺序由服务端回读生效
  const persistOrder = async (next: IssueTypeMeta[]) => {
    try {
      await Promise.all(
        next
          .map((ty, index) => ({ id: ty.id, currentOrder: ty.order, order: (index + 1) * 10 }))
          .filter(({ currentOrder, order }) => currentOrder !== order)
          .map(({ id, order }) => updateType.mutateAsync({ id, data: { order } })),
      );
    } catch (e) {
      toast.error((e as Error).message || t('settings.updateFailed'));
    }
  };

  const handleEnabledChange = async (type: IssueTypeMeta, enabled: boolean) => {
    try {
      await updateType.mutateAsync({ id: type.id, data: { enabled } });
      toast.success(t('settings.issueTypesUpdated'));
    } catch (e) {
      toast.error((e as Error).message || t('settings.updateFailed'));
    }
  };

  const handleDelete = async (type: IssueTypeMeta) => {
    const ok = await confirmAction({
      title: t('settings.issueTypesDeleteConfirmTitle'),
      description: t('settings.issueTypesDeleteConfirm', { name: type.name }),
      confirmText: t('common.delete'),
      cancelText: t('common.cancel'),
      variant: 'destructive',
    });
    if (!ok) return;
    try {
      await deleteType.mutateAsync(type.id);
      toast.success(t('settings.issueTypesDeleted'));
    } catch (e) {
      toast.error((e as Error).message || t('settings.deleteFailed'));
    }
  };

  return (
    <section aria-label={t('settings.issueTypesListTitle', '任务类型')} className="rounded-xl border border-border bg-card">
      <div className="flex items-start justify-between gap-4 border-b border-border/60 px-5 py-4">
        <div className="min-w-0">
          <h2 className="text-sm font-medium text-foreground">
            {t('settings.issueTypesListTitle', '任务类型')}
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {t('settings.issueTypesListDesc', '任务类型及其状态按空间配置。')}
          </p>
        </div>
        <Button size="sm" className="gap-1" onClick={() => setCreateOpen(true)}>
          <Plus size={14} />
          {t('settings.addIssueType', '添加任务类型')}
        </Button>
      </div>
      <div className="px-5 py-4">
        {isLoading ? (
          <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
            <Spinner className="size-3.5" />
          </div>
        ) : types.length === 0 ? (
          <EmptyState variant="card" title={t('settings.issueTypesEmpty', '暂无任务类型')} />
        ) : (
          <Sortable
            value={types}
            getItemValue={(ty) => ty.id}
            onValueChange={() => {
              // 受控源为 React Query：不做本地乐观重排，落放经 onValueCommit 持久化后回读生效
            }}
            onValueCommit={(next) => void persistOrder(next)}
            render={<div className="divide-y divide-border rounded-lg border border-border" />}
          >
            {types.map((type) => (
              <SortableTypeRow
                key={type.id}
                type={type}
                statusCount={statusCount}
                isDefault={type.key === 'task'}
                onOpen={() => navigate(`/app/settings/issue-types/${type.key}`)}
                onEnabledChange={(enabled) => void handleEnabledChange(type, enabled)}
                onDelete={() => void handleDelete(type)}
              />
            ))}
          </Sortable>
        )}
        <CreateTypeDialog open={createOpen} onOpenChange={setCreateOpen} />
      </div>
    </section>
  );
}

/** 类型行（DefinitionRow 屏版式重绘：行首图标 + 标题/描述 + 行尾控制），点击整行开详情 */
function SortableTypeRow({
  type,
  statusCount,
  isDefault,
  onOpen,
  onEnabledChange,
  onDelete,
}: {
  type: IssueTypeMeta;
  statusCount: number;
  isDefault: boolean;
  onOpen: () => void;
  onEnabledChange: (enabled: boolean) => void;
  onDelete: () => void;
}) {
  const { t } = useTranslation();

  return (
    <div
      id={type.id}
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen();
        }
      }}
      className={`flex cursor-pointer items-center gap-3 px-3 py-2.5 ${type.enabled ? '' : 'opacity-60'}`}
    >
      {/* 行首 xl 底框图标：自定义类型色浅底（colorSurface），与设置·状态行形态统一 */}
      <StatusIconFrame
        icon={issueTypeIcon(type.icon)}
        tone="default"
        size="xl"
        color={type.color}
        colorSurface
        className="rounded-lg"
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate text-sm font-medium text-foreground">{type.name}</span>
          {isDefault ? <Badge tone="neutral">{t('settings.defaultType', '默认')}</Badge> : null}
          {!type.enabled ? <Badge tone="neutral">{t('settings.typeDisabled', '已停用')}</Badge> : null}
        </div>
        {/* 第二行：描述优先，无描述回退统计行（修原三行渲染漂移） */}
        <div className="truncate text-xs text-muted-foreground">
          {type.description ||
            t('settings.issueTypesStats', '{{status}} 个状态 · {{fields}} 个自定义字段 · {{tasks}} 个任务', {
              status: statusCount,
              fields: type.fieldSchema?.length ?? 0,
              tasks: type._count?.tasks ?? 0,
            })}
        </div>
      </div>
      {/* 行尾控制区不随行点击冒泡（开关/菜单有自己的语义） */}
      <div
        className="flex shrink-0 items-center gap-1"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
        role="presentation"
      >
        <Switch
          checked={type.enabled}
          disabled={isDefault}
          onChange={(e) => onEnabledChange(e.target.checked)}
          aria-label={t('settings.enabled', '启用')}
        />
        <DropdownMenu
          align="end"
          aria-label={t('common.more', '更多')}
          items={[
            {
              label: type.isSystem || isDefault
                ? t('settings.builtinTypeNoDelete', '内置类型不可删除')
                : t('common.delete'),
              icon: <Trash2 size={14} />,
              danger: !(type.isSystem || isDefault),
              disabled: isDefault || type.isSystem,
              onSelect: onDelete,
            },
          ]}
          trigger={({ triggerProps }) => (
            <Button
              variant="ghost"
              size="sm"
              icon={<HugeiconsIcon icon={MoreHorizontalIcon} size={14} />}
              aria-label={t('common.more', '更多')}
              {...triggerProps}
            />
          )}
        />
        <button
          type="button"
          onClick={onOpen}
          className="text-content-text-muted hover:text-content-text-secondary"
          aria-label={t('settings.openTypeDetail', '查看类型详情')}
        >
          <ChevronRight size={14} />
        </button>
      </div>
    </div>
  );
}

const EMPTY_DRAFT = {
  name: '',
  description: '',
  icon: 'Circle',
  color: '#5E6AD2',
};

function CreateTypeDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useTranslation();
  const createType = useCreateIssueType();
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [key, setKey] = useState('');

  const submit = async () => {
    if (!key || !draft.name) {
      toast.error(t('settings.issueTypesRequired'));
      return;
    }
    try {
      await createType.mutateAsync({
        key,
        name: draft.name,
        description: draft.description || undefined,
        icon: draft.icon,
        color: draft.color,
      });
      toast.success(t('settings.issueTypesCreated'));
      setDraft(EMPTY_DRAFT);
      setKey('');
      onOpenChange(false);
    } catch (e) {
      toast.error((e as Error).message || t('settings.updateFailed'));
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      width={448}
      title={t('settings.issueTypesCreateTitle', '创建任务类型')}
      description={t('settings.issueTypesCreateDesc', '为空间新增一种任务类型，可在详情中继续配置字段与状态。')}
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t('common.cancel')}
          </Button>
          <Button onClick={() => void submit()} disabled={createType.isPending}>
            {t('common.save')}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs text-content-text-secondary">{t('settings.issueTypeKeyLabel', '键（小写 slug）')}</label>
            <Input
              value={key}
              onChange={(e) => setKey(e.target.value.toLowerCase())}
              placeholder="story"
              className="font-mono"
              maxLength={32}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs text-content-text-secondary">{t('settings.issueTypeNameLabel', '名称')}</label>
            <Input
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              placeholder={t('settings.issueTypesNamePlaceholder')}
              maxLength={50}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs text-content-text-secondary">{t('settings.issueTypeDescLabel', '描述')}</label>
            <Textarea
              value={draft.description}
              onChange={(e) => setDraft({ ...draft, description: e.target.value })}
              placeholder={t('settings.issueTypeDescPlaceholder', '一句话说明该类型跟踪什么工作')}
              minRows={2}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs text-content-text-secondary">{t('settings.issueTypeIcon', '图标')}</label>
            <IconPicker value={draft.icon} onChange={(icon) => setDraft({ ...draft, icon })} />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs text-content-text-secondary">{t('settings.issueTypeColor', '颜色')}</label>
            <ColorPicker
              value={draft.color}
              onValueChange={(color) => setDraft({ ...draft, color })}
            />
          </div>
      </div>
    </Dialog>
  );
}

function RecommendedTypesCard() {
  const { t } = useTranslation();
  const { byKey } = useIssueTypes();
  const createType = useCreateIssueType();

  const handleAdd = async (rec: (typeof RECOMMENDED_ISSUE_TYPES)[number]) => {
    try {
      await createType.mutateAsync({
        key: rec.key,
        name: t(`settings.recommendedTypes.${rec.key}.name`),
        description: t(`settings.recommendedTypes.${rec.key}.desc`),
        icon: rec.icon,
        color: rec.color,
      });
      toast.success(t('settings.issueTypesCreated'));
    } catch (e) {
      toast.error((e as Error).message || t('settings.updateFailed'));
    }
  };

  return (
    <section aria-label={t('settings.recommended', '推荐')} className="rounded-xl border border-border bg-card">
      <div className="border-b border-border/60 px-5 py-4">
        <h2 className="text-sm font-medium text-foreground">{t('settings.recommended', '推荐')}</h2>
        <p className="mt-0.5 text-xs text-muted-foreground">{t('settings.recommendedDesc', '常用任务类型，一键添加。')}</p>
      </div>
      <div className="px-5 py-4">
        <div className="divide-y divide-border rounded-lg border border-border">
          {RECOMMENDED_ISSUE_TYPES.map((rec) => {
            const exists = byKey.has(rec.key);
            const Icon = issueTypeIcon(rec.icon);
            return (
              <div key={rec.key} className="flex items-center gap-3 bg-card px-3 py-2.5">
                <span
                  className="flex size-7 shrink-0 items-center justify-center rounded-md"
                  style={{ backgroundColor: `${rec.color}1A`, color: rec.color }}
                >
                  <Icon size={15} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium text-foreground">
                    {t(`settings.recommendedTypes.${rec.key}.name`)}
                  </div>
                  <div className="truncate text-xs text-content-text-secondary">
                    {t(`settings.recommendedTypes.${rec.key}.desc`)}
                  </div>
                </div>
                <div className="hidden items-center gap-1 sm:flex">
                  {rec.categories.map((cat) => (
                    <Badge key={cat} tone="neutral">
                      {t(`settings.typeCategory.${cat}`)}
                    </Badge>
                  ))}
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={exists || createType.isPending}
                  onClick={() => void handleAdd(rec)}
                >
                  {exists ? t('settings.added', '已添加') : t('settings.addOne', '添加')}
                </Button>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function IconPicker({ value, onChange }: { value: string; onChange: (icon: string) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-1">
      {ICON_CHOICES.map((iconName) => {
        const Icon = ISSUE_TYPE_ICONS[iconName];
        return (
          <button
            key={iconName}
            type="button"
            onClick={() => onChange(iconName)}
            className={`flex size-7 items-center justify-center rounded-md border motion-shift ${
              value === iconName
                ? 'border-accent-blue bg-accent-blue/10'
                : 'border-transparent hover:bg-accent'
            }`}
            title={iconName}
          >
            <Icon size={14} />
          </button>
        );
      })}
    </div>
  );
}
