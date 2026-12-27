import { NumberInput } from '@/components/aui/number-input';
import { TagField } from '@/shared/components/tag-field';
/**
 * MemberCreateDialog - 新建/编辑成员弹窗（批四·FormDialog 标准化迁移件 8/8；
 * 批 13 aui 化：OFormDialog）
 *
 * semantic/form-dialog + ui/form 复合件退役 → o-form-dialog（RHF+Zod §13.1 合同保持，
 * 字段区改 RHF 原生 label/error 直绘）。
 * ADR-023 定位重审：「AI 成员」创建入口随内置 AI 族退役下线——类型分叉中的
 * ai_agent 字段组（模型/提示词/思考强度/CLI/执行角色）已删除，仅保留人类成员
 * 字段组（关联 User/电话/时区/日费率）；存量 AI 成员仍可编辑基本字段。
 * 内联中文文案为存量债务，i18n 全量化另批。
 */
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { AvatarPickerField } from '@/components/aui/o-avatar-picker-field';
import { TextField as Input } from '@/components/aui/text-field';
import { Select } from '@/components/aui/select';
import { OFormDialog } from '@/components/aui/o-form-dialog';
import { toast } from '@/components/aui/toaster';
import { useCreateMember, useUpdateMember } from '../hooks';
import { MEMBER_TRUST_TIERS, type Member } from '../types';
import { api } from '@/infrastructure/api-client';

const memberSchema = z.object({
  type: z.enum(['human', 'ai_agent']),
  displayName: z.string().min(1, '请输入显示名'),
  handle: z.string().min(1, '请输入 @handle'),
  email: z.string().optional(),
  avatarUrl: z.string().nullable(),
  title: z.string().optional(),
  description: z.string().optional(),
  trustLevel: z.string().optional(),
  userId: z.string().optional(),
  phone: z.string().optional(),
  timezone: z.string().optional(),
  costRatePerDay: z.number().nonnegative().nullable(),
  tagsInput: z.array(z.string()),
});

type MemberFormValues = z.infer<typeof memberSchema>;

export interface MemberCreateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: (member: Member) => void;
  defaultType?: 'human' | 'ai_agent';
  defaultProjectId?: string;
  /** 传入即为编辑模式（预填并 PATCH 更新），类型与账号关联不可改 */
  member?: Member | null;
}

export function MemberCreateDialog({
  open,
  onOpenChange,
  onSuccess,
  defaultType = 'human',
  defaultProjectId,
  member = null,
}: MemberCreateDialogProps) {
  const { t } = useTranslation();
  const isEdit = Boolean(member);
  const createMember = useCreateMember();
  const updateMember = useUpdateMember();

  const { data: users } = useQuery({
    queryKey: ['users-list-for-member'],
    queryFn: async () => {
      return api.get<Array<{ id: string; username: string; displayName: string; email: string }>>('/users');
    },
    enabled: open,
    staleTime: 60 * 1000,
  });

  return (
    <OFormDialog<MemberFormValues>
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
      }}
      title={isEdit ? '编辑成员' : '新建成员'}
      description={isEdit ? '更新成员资料，类型与账号关联不可修改。' : '创建团队成员，支持人类与 AI 成员。'}
      schema={memberSchema}
      defaultValues={{
        type: member?.type === 'ai_agent' ? 'ai_agent' : defaultType,
        displayName: member?.displayName ?? '',
        handle: member?.handle ?? '',
        email: member?.email ?? '',
        avatarUrl: member?.avatarUrl ?? null,
        title: member?.title ?? '',
        description: member?.description ?? '',
        trustLevel:
          member?.trustLevel === null || member?.trustLevel === undefined ? '' : String(member.trustLevel),
        userId: member?.userId ?? '',
        phone: member?.phone ?? '',
        timezone: member?.timezone ?? 'Asia/Shanghai',
        costRatePerDay: member?.costRatePerDay == null ? null : member.costRatePerDay / 100,
        tagsInput: Array.isArray(member?.tags) ? member.tags : [],
      }}
      submitLabel={isEdit ? '保存修改' : '创建成员'}
      submitting={createMember.isPending || updateMember.isPending}
      onSubmit={async (values) => {
        const payload: Partial<Member> = {
          type: values.type,
          displayName: values.displayName,
          handle: values.handle,
          email: values.email || undefined,
          avatarUrl: values.avatarUrl || undefined,
          title: values.title || undefined,
          description: values.description || undefined,
          trustLevel: values.trustLevel === '' ? undefined : Number(values.trustLevel),
          tags: values.tagsInput.length || isEdit ? values.tagsInput : undefined,
        };
        if (values.type === 'human') {
          payload.userId = values.userId || undefined;
          payload.costRatePerDay =
            values.costRatePerDay == null ? undefined : Math.round(values.costRatePerDay * 100);
          // Member 模型没有 phone/timezone 列；member-card.service 从 metadata 读取这两个字段
          const meta: Record<string, string> = {};
          if (values.phone) meta.phone = values.phone;
          if (values.timezone) meta.timezone = values.timezone;
          payload.metadata = Object.keys(meta).length ? meta : undefined;
        }
        try {
          const saved = isEdit && member
            ? await updateMember.mutateAsync({ id: member.id, data: payload })
            : await createMember.mutateAsync(payload);
          onSuccess?.(saved);
        } catch (err) {
          console.error('Save member failed', err);
          toast.error(isEdit ? '更新成员失败' : '创建成员失败');
          throw err; // 失败不关窗
        }
      }}
      fields={(form) => (
        <>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-muted-foreground">显示名 *</label>
              <Input
                placeholder="如: 张开发"
                error={form.formState.errors.displayName?.message}
                {...form.register('displayName')}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-muted-foreground">@handle *</label>
              <Input
                placeholder="如: zhang-dev"
                error={form.formState.errors.handle?.message}
                {...form.register('handle', {
                  onChange: (e) =>
                    form.setValue('handle', e.target.value.toLowerCase().replace(/[^a-z0-9_.-]/g, '')),
                })}
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-muted-foreground">头像</label>
            <AvatarPickerField
              value={form.watch('avatarUrl')}
              onValueChange={(v) => form.setValue('avatarUrl', v ?? null)}
              memberType={member?.type === 'ai_agent' ? 'ai' : 'human'}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-muted-foreground">职务</label>
              <Input placeholder="如: 前端工程师" {...form.register('title')} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Select
                label={t('tablePilot.trust')}
                value={form.watch('trustLevel') ?? ''}
                onChange={value => form.setValue('trustLevel', value, { shouldDirty: true, shouldValidate: true })}
                options={[
                  { value: '', label: t('trust.unrated', '未评估') },
                  ...MEMBER_TRUST_TIERS.map(tier => ({ value: String(tier.level), label: t(tier.labelKey) })),
                ]}
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-muted-foreground">邮箱</label>
            <Input type="email" placeholder="name@example.com" {...form.register('email')} />
          </div>

          <div className="flex flex-col gap-1.5">
            <TagField label={t('tablePilot.memberTags')} value={form.watch('tagsInput')}
              onChange={values=>form.setValue('tagsInput',values,{shouldDirty:true})}/>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-muted-foreground">描述</label>
            <Input placeholder="简短描述成员背景或职责" {...form.register('description')} />
          </div>

          <div className="space-y-3 rounded-md border border-border p-3 bg-muted/30">
            <div className="text-xs font-semibold text-muted-foreground">人类成员</div>
            <div className="flex flex-col gap-1.5">
              <Select
                label={t('tablePilot.linkUser')}
                disabled={isEdit}
                value={form.watch('userId') ?? ''}
                onChange={value => form.setValue('userId', value, { shouldDirty: true, shouldValidate: true })}
                options={[
                  { value: '', label: t('tablePilot.independent') },
                  ...(users ?? []).map(u => ({ value: u.id, label: u.displayName + ' (@' + u.username + ')' })),
                ]}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-muted-foreground">电话</label>
                <Input placeholder="+86-..." {...form.register('phone')} />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-muted-foreground">时区</label>
                <Input {...form.register('timezone')} />
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <NumberInput label={t('tablePilot.rate')} min={0} step={50} placeholder="1500"
                value={form.watch('costRatePerDay')} unit={t('tablePilot.unitCny')}
                formatOptions={{maximumFractionDigits:2}}
                onValueChange={value=>form.setValue('costRatePerDay',value,{shouldDirty:true,shouldValidate:true})}
                error={form.formState.errors.costRatePerDay?.message}/>
            </div>
          </div>
        </>
      )}
    />
  );
}
