/**
 * MemberCreateDialog - 新建/编辑成员弹窗（批四·FormDialog 标准化迁移件 8/8）
 *
 * 裸 useState 17 字段 → semantic/form-dialog（RHF+Zod §13.1）。
 * ADR-023 定位重审：「AI 成员」创建入口随内置 AI 族退役下线——类型分叉中的
 * ai_agent 字段组（模型/提示词/思考强度/CLI/执行角色）已删除，仅保留人类成员
 * 字段组（关联 User/电话/时区/日费率）；存量 AI 成员仍可编辑基本字段。
 * 内联中文文案为存量债务，i18n 全量化另批。
 */
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { AvatarPickerField } from '@/components/ui/avatar-picker-field';
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { TextField as Input } from '@/components/aui/text-field';
import { FormDialog } from '@/components/semantic/form-dialog';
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
  costRatePerDay: z.string().optional(),
  tagsInput: z.string().optional(),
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
    <FormDialog<MemberFormValues>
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
        costRatePerDay: member?.costRatePerDay ? String(member.costRatePerDay / 100) : '',
        tagsInput: Array.isArray(member?.tags) ? member.tags.join(', ') : '',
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
          tags: values.tagsInput
            ? values.tagsInput.split(',').map((tg) => tg.trim()).filter(Boolean)
            : undefined,
        };
        if (values.type === 'human') {
          payload.userId = values.userId || undefined;
          payload.costRatePerDay =
            values.costRatePerDay === '' ? undefined : Math.round(Number(values.costRatePerDay) * 100);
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
            <FormField
              control={form.control}
              name="displayName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>显示名 *</FormLabel>
                  <FormControl>
                    <Input placeholder="如: 张开发" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="handle"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>@handle *</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="如: zhang-dev"
                      {...field}
                      onChange={(e) =>
                        field.onChange(e.target.value.toLowerCase().replace(/[^a-z0-9_.-]/g, ''))
                      }
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <FormField
            control={form.control}
            name="avatarUrl"
            render={({ field }) => (
              <FormItem>
                <FormLabel>头像</FormLabel>
                <FormControl>
                  <AvatarPickerField
                    value={field.value}
                    onValueChange={(v) => field.onChange(v ?? null)}
                    memberType={member?.type === 'ai_agent' ? 'ai' : 'human'}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <div className="grid grid-cols-2 gap-3">
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>职务</FormLabel>
                  <FormControl>
                    <Input placeholder="如: 前端工程师" {...field} value={field.value ?? ''} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="trustLevel"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>信任等级</FormLabel>
                  <FormControl>
                    <select
                      className="w-full h-9 px-2 rounded-md border border-input bg-background text-sm"
                      value={field.value ?? ''}
                      onChange={field.onChange}
                    >
                      <option value="">{t('trust.unrated', '未评估')}</option>
                      {MEMBER_TRUST_TIERS.map((tier) => (
                        <option key={tier.level} value={tier.level}>
                          {t(tier.labelKey)}
                        </option>
                      ))}
                    </select>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel>邮箱</FormLabel>
                <FormControl>
                  <Input type="email" placeholder="name@example.com" {...field} value={field.value ?? ''} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="tagsInput"
            render={({ field }) => (
              <FormItem>
                <FormLabel>标签（逗号分隔）</FormLabel>
                <FormControl>
                  <Input placeholder="如: frontend, expert" {...field} value={field.value ?? ''} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="description"
            render={({ field }) => (
              <FormItem>
                <FormLabel>描述</FormLabel>
                <FormControl>
                  <Input placeholder="简短描述成员背景或职责" {...field} value={field.value ?? ''} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <div className="space-y-3 rounded-md border border-border p-3 bg-muted/30">
              <div className="text-xs font-semibold text-muted-foreground">人类成员</div>
              <FormField
                control={form.control}
                name="userId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>关联 User</FormLabel>
                    <FormControl>
                      <select
                        className="w-full h-9 px-2 rounded-md border border-input bg-background text-sm disabled:opacity-50"
                        value={field.value ?? ''}
                        onChange={field.onChange}
                        disabled={isEdit}
                      >
                        <option value="">不关联（独立人类）</option>
                        {users?.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.displayName} (@{u.username})
                          </option>
                        ))}
                      </select>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid grid-cols-2 gap-3">
                <FormField
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>电话</FormLabel>
                      <FormControl>
                        <Input placeholder="+86-..." {...field} value={field.value ?? ''} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="timezone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>时区</FormLabel>
                      <FormControl>
                        <Input {...field} value={field.value ?? ''} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={form.control}
                name="costRatePerDay"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>日费率（元/天，用于团队人天成本统计）</FormLabel>
                    <FormControl>
                      <Input type="number" min="0" step="50" placeholder="如: 1500" {...field} value={field.value ?? ''} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
          </div>
        </>
      )}
    />
  );
}
