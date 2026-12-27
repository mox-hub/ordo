import { ColorPicker } from '@/components/aui/color-picker';
import { NumberInput } from '@/components/aui/number-input';
import { DayField } from '@/shared/components/day-field';
import { TagField } from '@/shared/components/tag-field';
import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  Clock,
  CopyPlus,
  HelpCircle,
  Layers,
  Plus,
  Shapes,
  Sparkles,
} from 'lucide-react';
import { FavoriteToggle } from '@/shared/components/favorite-toggle';
import { Button } from '@/components/aui/button';
import { TextField as Input } from '@/components/aui/text-field';
import { Switch } from '@/components/aui/switch';
import { Badge } from '@/components/aui/badge';
import { Checkbox } from '@/components/aui/checkbox';
import { TextArea as Textarea } from '@/components/aui/text-area';
import { Select } from '@/components/aui/select';
import {
  Dialog,
} from '@/components/aui/dialog';
import { SegmentedControl } from '@/components/aui/segmented-control';
import { Spinner } from '@/components/aui/spinner';
import { EmptyState } from '@/shared/components/empty-state';
import { useIssueTypes, useUpdateIssueType } from '@/modules/issue/hooks/use-issue-types';
import type {
  FieldSchemaDef,
  FieldSchemaType,
  IssueTypeMeta,
} from '@/modules/issue/api/issue-type-api';
import { useStatuses } from '@/modules/core-config/hooks/use-metadata';
import { StatusFamilyPanel } from '@/modules/core-config/components/status-family-panel';
import { ISSUE_TYPE_ICONS, IssueTypeIcon } from '@/shared/components/issue-type-icon';
import { toast } from '@/components/aui/toaster';

const ICON_CHOICES = Object.keys(ISSUE_TYPE_ICONS);

/** 与服务端 FIELD_SCHEMA_TYPES 对齐的九种字段类型 */
const FIELD_TYPE_CHOICES: FieldSchemaType[] = [
  'text',
  'textarea',
  'select',
  'multiselect',
  'number',
  'date',
  'boolean',
  'member',
  'url',
];

/**
 * 任务类型详情（设置 · 任务类型 → 类型，CAP-A-04）：
 * 基本信息 / 自定义字段 / 状态分组三页签。状态为全局共享族（跨类型一致）。
 * 批 12 affectui 化：PageShell/SettingsHeader/ToolbarRow/StickySaveBar/SettingsFieldRow/
 * AsyncState 退役 → 屏版式页头 + aui SegmentedControl 页签 + 底部保存区自绘
 * （批 5「受控 value + 条件渲染」面板先例；data-ai id 保留 settings.issue-type-detail）。
 */
export function IssueTypeDetailSection() {
  const { typeKey } = useParams<{ typeKey: string }>();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { types, isLoading } = useIssueTypes(true);
  const type = useMemo(() => types.find((ty) => ty.key === typeKey), [types, typeKey]);

  return (
    <div className="ui-as-page ui-sg settings-sheet" data-ai-page="settings.issue-type-detail">
      {/* 页头（screens 安静形态） */}
      <header className="settings-sheet-title">
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-1 flex size-6 shrink-0 items-center justify-center rounded-md bg-accent-blue/10 text-accent-blue">
            <Shapes className="size-4" />
          </span>
          <div className="min-w-0">
            <h1 className="ui-as-page-title">
              {type ? type.name : t('settings.issueTypeDetail', '任务类型详情')}
            </h1>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <FavoriteToggle
            label={(type ? type.name : t('settings.issueTypeDetail', '任务类型详情')).trim()}
          />
        </div>
      </header>
      {isLoading ? (
        <div className="flex items-center gap-2 py-10 text-sm text-muted-foreground">
          <Spinner className="size-3.5" />
        </div>
      ) : !type ? (
        <EmptyState
          variant="card"
          title={t('settings.issueTypeNotFound', '类型不存在或已被删除')}
          action={
            <Button variant="secondary" size="sm" onClick={() => navigate('/app/settings/issue-types')}>
              {t('common.back', '返回')}
            </Button>
          }
        />
      ) : (
        <IssueTypeDetailBody type={type} />
      )}
    </div>
  );
}

function IssueTypeDetailBody({ type }: { type: IssueTypeMeta }) {
  const { t } = useTranslation();
  const isDefault = type.key === 'task';
  const [tab, setTab] = useState('basics');
  // 状态页签计数（全局状态族，与 StatusesTab 同源）
  const statusesQuery = useStatuses();
  const statusCount = (statusesQuery.data ?? []).filter((s) => !s.projectId).length;

  return (
    <div className="space-y-4">
      {/* 页签条（aui SegmentedControl，受控 value + 条件渲染面板；旧 ToolbarRow viewStyle 等价） */}
      <div data-ai-component="settings.issue-type-detail.tabs" data-ai-role="filter">
        <SegmentedControl<string>
          size="sm"
          variant="buttons"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'basics', label: t('settings.basicsTab', '基本信息') },
            {
              value: 'fields',
              label: `${t('settings.fieldsTab', '自定义字段')}（${type.fieldSchema?.length ?? 0}）`,
            },
            {
              value: 'statuses',
              label: `${t('settings.statusTab', '状态')}（${statusCount}）`,
            },
          ]}
          aria-label={t('settings.issueTypeDetail', '任务类型详情')}
        />
      </div>

      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <IssueTypeIcon meta={type} className="size-8" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="text-base font-semibold text-foreground">{type.name}</span>
              {isDefault ? <Badge tone="neutral">{t('settings.defaultType', '默认')}</Badge> : null}
              {!type.enabled ? <Badge tone="neutral">{t('settings.typeDisabled', '已停用')}</Badge> : null}
            </div>
            <div className="truncate text-xs text-content-text-secondary">
              {type.description || t('settings.issueTypeNoDesc', '尚未填写类型描述')}
            </div>
          </div>
        </div>

        {/* 内容区条件渲染（非激活页签卸载语义与旧 TabsContent/ToolbarRow viewStyle 一致） */}
        {tab === 'basics' && <BasicsTab key={type.id} type={type} isDefault={isDefault} />}
        {tab === 'fields' && <FieldsTab key={type.id} type={type} />}
        {tab === 'statuses' && <StatusesTab />}
      </div>
    </div>
  );
}

/* ---------------- 基本信息 ---------------- */

function BasicsTab({ type, isDefault }: { type: IssueTypeMeta; isDefault: boolean }) {
  const { t } = useTranslation();
  const updateType = useUpdateIssueType();
  // 脏状态基线（语义组件批二）：draft 与服务器值分离，放弃回落基线
  const initialDraft = useMemo(
    () => ({
      name: type.name,
      description: type.description ?? '',
      icon: type.icon,
      color: type.color,
      enabled: type.enabled,
    }),
    [type],
  );
  const [draft, setDraft] = useState(initialDraft);
  const isDirty = useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(initialDraft),
    [draft, initialDraft],
  );

  const save = async () => {
    try {
      await updateType.mutateAsync({
        id: type.id,
        data: {
          name: draft.name,
          description: draft.description || undefined,
          icon: draft.icon,
          color: draft.color,
          enabled: draft.enabled,
        },
      });
      toast.success(t('settings.issueTypesUpdated'));
    } catch (e) {
      toast.error((e as Error).message || t('settings.updateFailed'));
    }
  };

  return (
    <div className="space-y-4 rounded-xl border border-border bg-card p-4">
      <div className="space-y-1.5">
        <label className="text-xs text-content-text-secondary">{t('settings.issueTypeNameLabel', '名称')}</label>
        <Input
          value={draft.name}
          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
          maxLength={50}
          className="max-w-sm"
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
        <div className="flex flex-wrap items-center gap-1">
          {ICON_CHOICES.map((iconName) => {
            const Icon = ISSUE_TYPE_ICONS[iconName];
            return (
              <button
                key={iconName}
                type="button"
                onClick={() => setDraft({ ...draft, icon: iconName })}
                className={`flex size-7 items-center justify-center rounded-md border motion-shift ${
                  draft.icon === iconName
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
      </div>
      <div className="space-y-1.5">
        <label className="text-xs text-content-text-secondary">{t('settings.issueTypeColor', '颜色')}</label>
        <ColorPicker value={draft.color} label={t('settings.issueTypeColor', '颜色')} showValue
          alpha={false} onValueChange={color=>setDraft(current=>({...current,color}))}/>
      </div>
      {/* 启用行（SettingsFieldRow 屏版式重绘：label 左 / control 右） */}
      <div className="flex items-center justify-between gap-6 border-t border-border/60 pt-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-foreground">{t('settings.enabled', '启用')}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {isDefault
              ? t('settings.defaultTypeAlwaysOn', '默认类型不可停用')
              : t('settings.enabledHint', '停用后新工单不再可选此类型，既有工单不受影响')}
          </p>
        </div>
        <Switch
          checked={draft.enabled}
          disabled={isDefault}
          onChange={(e) => setDraft({ ...draft, enabled: e.target.checked })}
        />
      </div>
      {/* 脏状态底部保存区（屏版式自带；StickySaveBar 交互等价替代） */}
      {isDirty && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-background px-4 py-2.5">
          <p className="text-xs text-muted-foreground">{t('settings.unsavedChanges')}</p>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => setDraft(initialDraft)}>
              {t('settings.discardChanges')}
            </Button>
            <Button size="sm" onClick={() => void save()} disabled={updateType.isPending}>
              {updateType.isPending ? t('common.saving') : t('common.save')}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------------- 自定义字段 ---------------- */

function FieldsTab({ type }: { type: IssueTypeMeta }) {
  const { t } = useTranslation();
  const updateType = useUpdateIssueType();
  const [draft, setDraft] = useState<FieldSchemaDef[]>(type.fieldSchema ?? []);
  const [dialogDef, setDialogDef] = useState<FieldSchemaDef | null>(null);
  const [dialogIndex, setDialogIndex] = useState<number>(-1);

  const persist = async (next: FieldSchemaDef[]) => {
    const keys = next.map((def) => def.key.trim());
    const invalid =
      keys.some((key) => !key) ||
      new Set(keys).size !== keys.length ||
      next.some(
        (def) =>
          (def.type === 'select' || def.type === 'multiselect') &&
          (def.options ?? []).length === 0,
      );
    if (invalid) {
      toast.error(t('settings.issueTypesFieldInvalid'));
      return false;
    }
    try {
      await updateType.mutateAsync({
        id: type.id,
        data: {
          fieldSchema: next.map((def, index) => ({
            ...def,
            key: def.key.trim(),
            order: index,
          })),
        },
      });
      toast.success(t('settings.issueTypesFieldsSaved'));
      return true;
    } catch (e) {
      toast.error((e as Error).message || t('settings.updateFailed'));
      return false;
    }
  };

  const move = async (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= draft.length) return;
    const next = [...draft];
    [next[index], next[target]] = [next[target], next[index]];
    setDraft(next);
    await persist(next);
  };

  const toggleEnabled = async (index: number, enabled: boolean) => {
    const next = draft.map((def, i) => (i === index ? { ...def, enabled } : def));
    setDraft(next);
    await persist(next);
  };

  const saveDialog = async (def: FieldSchemaDef, index: number) => {
    const next =
      index >= 0
        ? draft.map((d, i) => (i === index ? def : d))
        : [...draft, { ...def, order: draft.length }];
    const ok = await persist(next);
    if (ok) setDialogDef(null);
  };

  return (
    <div className="space-y-3 rounded-xl border border-border bg-card p-4">
      <p className="text-xs text-content-text-secondary">{t('settings.issueTypesFieldsHint')}</p>
      {draft.length === 0 ? (
        <p className="text-xs text-content-text-muted">{t('settings.issueTypesFieldsEmpty')}</p>
      ) : (
        <div className="divide-y divide-border rounded-lg border border-border">
          {draft.map((def, index) => {
            const Icon = getFieldIcon(def.type);
            return (
              <div key={`${def.key}-${index}`} className="flex items-center gap-3 px-3 py-2">
                <button
                  type="button"
                  onClick={() => void move(index, -1)}
                  disabled={index === 0}
                  className="text-content-text-muted hover:text-content-text-secondary disabled:opacity-30"
                  aria-label={t('common.moveUp', '上移')}
                >
                  <ArrowUp size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => void move(index, 1)}
                  disabled={index === draft.length - 1}
                  className="text-content-text-muted hover:text-content-text-secondary disabled:opacity-30"
                  aria-label={t('common.moveDown', '下移')}
                >
                  <ArrowDown size={13} />
                </button>
                <Icon size={14} className="shrink-0 text-content-text-secondary" />
                <button
                  type="button"
                  className="min-w-0 flex-1 text-left"
                  onClick={() => {
                    setDialogIndex(index);
                    setDialogDef({ ...def });
                  }}
                >
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm text-foreground">{def.label}</span>
                    {def.required ? (
                      <Badge tone="neutral">{t('settings.issueTypesFieldRequired')}</Badge>
                    ) : null}
                    {def.enabled === false ? (
                      <Badge tone="neutral">{t('settings.typeDisabled', '已停用')}</Badge>
                    ) : null}
                  </div>
                  <div className="truncate font-mono text-xs text-content-text-muted">
                    {def.key} · {t(`settings.issueTypesFieldTypes${def.type.charAt(0).toUpperCase()}${def.type.slice(1)}`)}
                  </div>
                </button>
                <Switch
                  checked={def.enabled !== false}
                  onChange={(e) => void toggleEnabled(index, e.target.checked)}
                  aria-label={t('settings.enabled', '启用')}
                />
              </div>
            );
          })}
        </div>
      )}
      <Button
        icon={<Plus size={14} />}
        size="sm"
        variant="secondary"
        className="gap-1"
        onClick={() => {
          setDialogIndex(-1);
          setDialogDef({ key: '', label: '', type: 'text', order: draft.length });
        }}
      >
        {t('settings.addField', '添加自定义字段')}
      </Button>

      {dialogDef ? (
        <FieldDialog
          def={dialogDef}
          isNew={dialogIndex < 0}
          existingKeys={draft.map((d) => d.key)}
          onCancel={() => setDialogDef(null)}
          onSave={(def) => void saveDialog(def, dialogIndex)}
          saving={updateType.isPending}
        />
      ) : null}
    </div>
  );
}

function getFieldIcon(type: FieldSchemaType) {
  const map: Record<FieldSchemaType, typeof Layers> = {
    text: Layers,
    textarea: Layers,
    select: CopyPlus,
    multiselect: CopyPlus,
    number: HelpCircle,
    date: Clock,
    boolean: CheckCircle2,
    member: Sparkles,
    url: ChevronDown,
  };
  return map[type];
}


function FieldDialog({
  def,
  isNew,
  existingKeys,
  onCancel,
  onSave,
  saving,
}: {
  def: FieldSchemaDef;
  isNew: boolean;
  existingKeys: string[];
  onCancel: () => void;
  onSave: (def: FieldSchemaDef) => void;
  saving: boolean;
}) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<FieldSchemaDef>(def);
  const [error, setError] = useState('');

  const submit = () => {
    if (!draft.key.trim() || !draft.label.trim()) {
      setError(t('settings.issueTypesFieldInvalid'));
      return;
    }
    if (isNew && existingKeys.includes(draft.key.trim())) {
      setError(t('settings.issueTypesFieldKeyDup', '字段 key 与现有字段重复'));
      return;
    }
    if (
      (draft.type === 'select' || draft.type === 'multiselect') &&
      (draft.options ?? []).length === 0
    ) {
      setError(t('settings.issueTypesFieldNeedOptions', 'select/multiselect 至少需要一个选项'));
      return;
    }
    if ((draft.type === 'multiselect' || draft.type === 'select') && draft.defaultValue &&
      draft.defaultValue.split(',').some(value=> !draft.options?.includes(value.trim()))) {
      setError(t('tablePilot.invalidChoice'));
      return;
    }
    onSave(draft);
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
      width={448}
      title={isNew ? t('settings.addField', '添加自定义字段') : t('settings.editField', '编辑自定义字段')}
      description={t('settings.fieldDialogDesc', '此类型任务需要记录的字段。')}
      footer={
        <>
          <Button variant="ghost" onClick={onCancel}>
            {t('common.cancel')}
          </Button>
          <Button onClick={submit} disabled={saving}>
            {t('common.save')}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="field-name" className="text-xs text-content-text-secondary">{t('settings.issueTypeNameLabel', '名称')}</label>
            <Input id="field-name"
              value={draft.label}
              onChange={(e) => setDraft({ ...draft, label: e.target.value })}
              placeholder={t('settings.fieldLabelPlaceholder', '例如 Severity、Story points')}
              maxLength={50}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="field-key" className="text-xs text-content-text-secondary">{t('settings.issueTypeKeyLabel', '键（小写 slug）')}</label>
            <Input id="field-key"
              value={draft.key}
              onChange={(e) => setDraft({ ...draft, key: e.target.value.toLowerCase() })}
              placeholder="severity"
              inputClassName="font-mono"
              maxLength={64}
              disabled={!isNew}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="field-kind" className="text-xs text-content-text-secondary">{t('settings.fieldTypeLabel', '类型')}</label>
            <Select id="field-kind"
              value={draft.type}
              onChange={value=>{
                if (value===draft.type) return;
                setError('');
                setDraft(current=>({...current,type:value as FieldSchemaType,defaultValue:undefined,
                  options:['select','multiselect'].includes(value)?current.options:undefined}));
              }}
              options={FIELD_TYPE_CHOICES.map((type) => ({
                value: type,
                label: t(`settings.issueTypesFieldTypes${type.charAt(0).toUpperCase()}${type.slice(1)}`),
              }))}
            />
          </div>
          {(draft.type === 'select' || draft.type === 'multiselect') && (
            <div className="space-y-1.5">
              <TagField label={t('tablePilot.fieldChoices')} value={draft.options ?? []}
                onChange={options=>setDraft(current=>({...current,options}))}/>
            </div>
          )}
          <div className="space-y-1.5">
            <label className="text-xs text-content-text-secondary">{t('settings.fieldDefaultValue', '默认值（可选）')}</label>
            {draft.type === 'boolean' ? (
              <Select
                aria-label={t('settings.fieldDefaultValue')}
                value={draft.defaultValue ?? ''}
                onChange={(v) => setDraft({ ...draft, defaultValue: v || undefined })}
                options={[
                  { value: '', label: t('settings.none', '无') },
                  { value: 'true', label: 'true' },
                  { value: 'false', label: 'false' },
                ]}
              />
            ) : draft.type === 'select' ? (
              <Select
                aria-label={t('settings.fieldDefaultValue')}
                value={draft.defaultValue ?? ''}
                onChange={(v) => setDraft({ ...draft, defaultValue: v || undefined })}
                options={[
                  { value: '', label: t('settings.none', '无') },
                  ...(draft.options ?? []).map((opt) => ({ value: opt, label: opt })),
                ]}
              />
            ) : draft.type === 'multiselect' ? (
              <TagField aria-label={t('settings.fieldDefaultValue')} value={draft.defaultValue?.split(',').map(v=>v.trim()).filter(Boolean) ?? []}
                onChange={values=>setDraft(current=>({...current,defaultValue:values.join(',') || undefined}))}/>
            ) : draft.type === 'date' ? (
              <DayField label={t('settings.fieldDefaultValue')} value={draft.defaultValue}
                onChange={value=>setDraft(current=>({...current,defaultValue:value || undefined}))}/>
            ) : draft.type === 'number' ? (
              <NumberInput aria-label={t('settings.fieldDefaultValue')} formatOptions={{maximumFractionDigits:15}}
                value={draft.defaultValue ? Number(draft.defaultValue) : null}
                onValueChange={value=>setDraft(current=>({...current,defaultValue:value==null?undefined:String(value)}))}/>
            ) : (
              <Input
                aria-label={t('settings.fieldDefaultValue')}
                value={draft.defaultValue ?? ''}
                onChange={(e) => setDraft({ ...draft, defaultValue: e.target.value || undefined })}
              />
            )}
          </div>
          <div className="space-y-1.5">
            <label htmlFor="field-description" className="text-xs text-content-text-secondary">{t('settings.fieldDescLabel', '描述（可选）')}</label>
            <Textarea id="field-description"
              value={draft.description ?? ''}
              onChange={(e) => setDraft({ ...draft, description: e.target.value || undefined })}
              placeholder={t('settings.fieldDescPlaceholder', '说明此字段的用途和使用场景。')}
              minRows={2}
            />
          </div>
          <Checkbox
            checked={!!draft.required}
            onChange={(e) => setDraft({ ...draft, required: e.target.checked })}
            label={t('settings.issueTypesFieldRequired', '必填')}
          />
          {error ? <p className="text-xs text-destructive">{error}</p> : null}
      </div>
    </Dialog>
  );
}

/* ---------------- 状态分组（收编 StatusFamilyPanel，2026-10-01 真实化） ---------------- */

function StatusesTab() {
  const { t } = useTranslation();
  return (
    <div className="space-y-4 rounded-xl border border-border bg-card p-4">
      <p className="text-xs text-content-text-secondary">
        {t('settings.statusGroupsHint', '设置该工作空间可用的状态；状态按分组聚合展示。')}
      </p>
      <StatusFamilyPanel family="task" withCounts emptyTitle={t('settings.noStatuses')} />
    </div>
  );
}
