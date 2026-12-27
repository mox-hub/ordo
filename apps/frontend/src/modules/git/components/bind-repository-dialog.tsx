/**
 * 绑定仓库对话框（批 11 aui 化：ui/form 复合件退役 → OFormDialog）。
 * RHF + Zod 契约保持（schema 唯一校验真相源），字段区改 RHF 原生 label/error 直绘；
 * PathInput → OPathInput（批 10 自建件改挂：桌面壳目录选择能力逐字等价，
 * semantic/path-input 消费清零）。
 */
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { TextField } from '@/components/aui/text-field';
import { Select, type SelectOption } from '@/components/aui/select';
import { OFormDialog } from '@/components/aui/o-form-dialog';
import { useCreateRepository, useRepositoryPath } from '../hooks/use-repositories';
import { OPathInput } from '@/components/aui/o-path-input';
import { GitBranch, Link2 } from 'lucide-react';

interface BindRepositoryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  projects?: { id: string; name: string }[];
  onSuccess?: () => void;
}

const makeSchema = (nameError: string, locationError: string) =>
  z
    .object({
      name: z.string().trim().min(1, nameError),
      remoteUrl: z.string().trim(),
      localPath: z.string().optional(),
      provider: z.enum(['github', 'gitlab', 'bitbucket', 'local']),
      role: z.enum(['primary', 'secondary', 'mirror']),
    })
    .refine((d) => !!d.remoteUrl || !!d.localPath?.trim(), { message: locationError, path: ['remoteUrl'] });

type BindRepositoryForm = z.infer<ReturnType<typeof makeSchema>>;

/** aui Select 的 options（value ↔ 名称映射直接由 options 承担） */
const PROVIDER_OPTIONS: SelectOption[] = [
  { value: 'github', label: 'GitHub' },
  { value: 'gitlab', label: 'GitLab' },
  { value: 'bitbucket', label: 'Bitbucket' },
  { value: 'local', label: '本地' },
];

const REPOSITORY_ROLE_OPTIONS: SelectOption[] = [
  {
    value: 'primary',
    label: '主仓库',
    icon: <GitBranch className="h-4 w-4" />,
  },
  { value: 'secondary', label: '辅助仓库' },
  { value: 'mirror', label: '镜像仓库' },
];

export function BindRepositoryDialog({
  open,
  onOpenChange,
  projectId,
  projects,
  onSuccess,
}: BindRepositoryDialogProps) {
  const [error, setError] = useState<string | null>(null);
  const { t } = useTranslation();
  const bindRepositorySchema = makeSchema(t('flat.p4RepoRequired'), t('flat.p4RepoOrigin'));
  const [choice, setChoice] = useState('');
  const target = choice || projectId;
  const pathActions = useRepositoryPath(target);
  const bindMutation = useCreateRepository();

  return (
    <OFormDialog<BindRepositoryForm>
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setError(null);
          setChoice('');
        }
        onOpenChange(next);
      }}
      title={
        <span className="flex items-center gap-2">
          <Link2 className="h-5 w-5" />
          {t('git.bindRepository.title')}
        </span>
      }
      description={t('flat.p4RepoIntro')}
      schema={bindRepositorySchema}
      defaultValues={{
        name: '',
        remoteUrl: '',
        localPath: '',
        provider: 'github',
        role: 'primary',
      }}
      submitLabel={t('git.bindRepository.title')}
      submitting={bindMutation.isPending}
      onSubmit={async (data) => {
        setError(null);
        try {
          if (!target) throw new Error(t('flat.p4ChooseProject'));
          await bindMutation.mutateAsync({
            ...data,
            localPath: data.localPath?.trim() || undefined,
            remoteUrl: data.remoteUrl || undefined,
            projectId: target,
          });
          setChoice('');
          onSuccess?.();
        } catch (e) {
          setError(e instanceof Error ? e.message : t('flat.accFailed'));
          // 错误已写入 error 行 + mutation onError toast；抛错阻断 OFormDialog 关窗
          throw new Error('bind-repository-failed');
        }
      }}
      fields={(form) => (
        <>
          {projects && (
            <Select
              value={target || null}
              options={projects.map((p) => ({ value: p.id, label: p.name }))}
              aria-label={t('flat.p4ChooseProject')}
              placeholder={t('flat.p4ChooseProject')}
              onChange={setChoice}
            />
          )}
          {error && (
            <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </div>
          )}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="bind-repo-name" className="text-xs font-medium text-muted-foreground">
              {t('flat.p4RepoName')}
            </label>
            <TextField
              id="bind-repo-name"
              placeholder="my-project"
              error={form.formState.errors.name?.message}
              {...form.register('name')}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="bind-repo-remote" className="text-xs font-medium text-muted-foreground">
              {t('flat.p4Remote')}
            </label>
            <TextField
              id="bind-repo-remote"
              placeholder="https://github.com/user/repo.git"
              error={form.formState.errors.remoteUrl?.message}
              {...form.register('remoteUrl')}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-muted-foreground">{t('flat.p4Provider')}</label>
            <Select
              value={form.watch('provider')}
              onChange={(v) => form.setValue('provider', v as BindRepositoryForm['provider'])}
              options={PROVIDER_OPTIONS.map((o) =>
                o.value === 'local' ? { ...o, label: t('flat.p4Local') } : o,
              )}
              placeholder="Select provider"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-muted-foreground">{t('flat.p4RepoPath')}</label>
            <OPathInput
              value={form.watch('localPath') ?? ''}
              onChange={(v) => form.setValue('localPath', v)}
              placeholder="C:\Projects\my-project"
              inputClassName="font-mono text-sm"
              onValidate={target ? pathActions.validate : undefined}
              onCreate={target ? pathActions.create : undefined}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-muted-foreground">{t('git.detail.role')}</label>
            <Select
              value={form.watch('role')}
              onChange={(v) => form.setValue('role', v as BindRepositoryForm['role'])}
              options={REPOSITORY_ROLE_OPTIONS.map((o) => ({
                ...o,
                label: t(
                  o.value === 'primary'
                    ? 'flat.p4RepoPrimary'
                    : o.value === 'secondary'
                      ? 'flat.p4RepoSecondary'
                      : 'flat.p4RepoMirror',
                ),
              }))}
              placeholder="Select role"
            />
          </div>
        </>
      )}
    />
  );
}
