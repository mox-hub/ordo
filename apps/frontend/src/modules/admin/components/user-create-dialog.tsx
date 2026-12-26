import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { TextField } from '@/components/aui/text-field';
import { Select } from '@/components/aui/select';
import { OFormDialog } from '@/components/aui/o-form-dialog';
import { toast } from '@/components/aui/toaster';
import { useCreateAdminUser } from '../hooks/use-admin';
import type { CreateAdminUserResponse } from '../api/admin-api';

const createUserSchema = z.object({
  displayName: z.string().min(1, '请输入姓名'),
  email: z.string().min(1, '请输入邮箱').email('邮箱格式不正确'),
  username: z.string().optional(),
  role: z.enum(['user', 'admin']),
});

type CreateUserValues = z.infer<typeof createUserSchema>;

/** 直接创建成员账号：系统生成随机密码，成功后一次性展示
 *  （批四·FormDialog 标准化迁移件 2/8；批 12 aui 化：semantic/form-dialog + ui/form
 *  复合件退役 → o-form-dialog，字段区改 RHF 原生 label/error 直绘，RHF+Zod 合同不变） */
export function UserCreateDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** 创建成功（携带一次性密码，由父级弹窗展示） */
  onCreated: (res: CreateAdminUserResponse) => void;
}) {
  const { t } = useTranslation();
  const createUser = useCreateAdminUser();

  return (
    <OFormDialog<CreateUserValues>
      open={open}
      onOpenChange={onOpenChange}
      title={t('admin.createUser', '创建成员账号')}
      description={t(
        'admin.createUserDesc',
        '直接生成登录账号并同步创建成员档案，初始密码由系统随机生成。',
      )}
      schema={createUserSchema}
      defaultValues={{ displayName: '', email: '', username: '', role: 'user' }}
      submitLabel={t('admin.createUser', '创建成员账号')}
      submitting={createUser.isPending}
      onSubmit={async (values) => {
        try {
          const res = await createUser.mutateAsync({
            displayName: values.displayName.trim(),
            email: values.email.trim(),
            username: values.username?.trim() || undefined,
            role: values.role,
          });
          toast.success(
            t('admin.userCreated', '账号已创建：{{name}}', { name: res.user.displayName }),
          );
          onCreated(res);
        } catch (err) {
          type ApiError = { response?: { data?: { error?: { message?: string } } } };
          const apiError = err as ApiError;
          toast.error(
            apiError.response?.data?.error?.message || t('admin.userCreateFailed', '创建账号失败'),
          );
          throw err; // 失败不关窗
        }
      }}
      fields={(form) => (
        <>
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-muted-foreground">
              {t('admin.displayName', '姓名')} *
            </label>
            <TextField
              placeholder={t('admin.displayNamePlaceholder', '如: 张三')}
              error={form.formState.errors.displayName?.message}
              {...form.register('displayName')}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-muted-foreground">
              {t('admin.email', '邮箱')} *
            </label>
            <TextField
              type="email"
              placeholder="name@example.com"
              error={form.formState.errors.email?.message}
              {...form.register('email')}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                {t('admin.usernameOptional', '登录名（可选）')}
              </label>
              <TextField
                placeholder={t('admin.usernamePlaceholder', '缺省由邮箱派生')}
                {...form.register('username')}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                {t('admin.role', '角色')}
              </label>
              <Select
                value={form.watch('role')}
                onChange={(v) => form.setValue('role', v as CreateUserValues['role'], { shouldDirty: true })}
                options={[
                  { value: 'user', label: t('admin.roleUser', '普通成员') },
                  { value: 'admin', label: t('admin.roleAdmin', '管理员') },
                ]}
              />
            </div>
          </div>
        </>
      )}
    />
  );
}
