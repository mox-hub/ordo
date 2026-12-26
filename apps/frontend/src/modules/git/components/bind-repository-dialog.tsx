/**
 * 绑定仓库对话框（批 11 aui 化：ui/form 复合件退役 → OFormDialog）。
 * RHF + Zod 契约保持（schema 唯一校验真相源），字段区改 RHF 原生 label/error 直绘；
 * PathInput → OPathInput（批 10 自建件改挂：桌面壳目录选择能力逐字等价，
 * semantic/path-input 消费清零）。
 */
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { TextField } from '@/components/aui/text-field';
import { Select, type SelectOption } from '@/components/aui/select';
import { OFormDialog } from '@/components/aui/o-form-dialog';
import { gitApi } from '../api/git-api';
import { OPathInput } from '@/components/aui/o-path-input';
import { GitBranch, Link2 } from 'lucide-react';

interface BindRepositoryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  onSuccess?: () => void;
}

const bindRepositorySchema = z.object({
  name: z.string().min(1, 'Repository name is required'),
  remoteUrl: z.string().min(1, 'Remote URL is required'),
  localPath: z.string().optional(),
  provider: z.enum(['github', 'gitlab', 'bitbucket', 'local']),
  role: z.enum(['primary', 'secondary', 'mirror']),
});

type BindRepositoryForm = z.infer<typeof bindRepositorySchema>;

/** aui Select 的 options（value ↔ 名称映射直接由 options 承担） */
const PROVIDER_OPTIONS: SelectOption[] = [
  { value: 'github', label: 'GitHub' },
  { value: 'gitlab', label: 'GitLab' },
  { value: 'bitbucket', label: 'Bitbucket' },
  { value: 'local', label: 'Local Repository' },
];

const REPOSITORY_ROLE_OPTIONS: SelectOption[] = [
  {
    value: 'primary',
    label: 'Primary - Main development repository',
    icon: <GitBranch className="h-4 w-4" />,
  },
  { value: 'secondary', label: 'Secondary - Feature/backup repository' },
  { value: 'mirror', label: 'Mirror - Read-only sync' },
];

export function BindRepositoryDialog({
  open,
  onOpenChange,
  projectId,
  onSuccess,
}: BindRepositoryDialogProps) {
  const [error, setError] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const bindMutation = useMutation({
    mutationFn: (data: BindRepositoryForm) =>
      gitApi.createRepository({
        projectId,
        ...data,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['repositories', projectId] });
      onOpenChange(false);
      onSuccess?.();
    },
    onError: (err: Error) => {
      setError(err.message || 'Failed to bind repository');
    },
  });

  return (
    <OFormDialog<BindRepositoryForm>
      open={open}
      onOpenChange={(next) => {
        if (!next) setError(null);
        onOpenChange(next);
      }}
      title={
        <span className="flex items-center gap-2">
          <Link2 className="h-5 w-5" />
          Bind Repository
        </span>
      }
      description="Connect a code repository to this project for Git operations and AI context."
      schema={bindRepositorySchema}
      defaultValues={{
        name: '',
        remoteUrl: '',
        localPath: '',
        provider: 'github',
        role: 'primary',
      }}
      submitLabel="Bind Repository"
      submitting={bindMutation.isPending}
      onSubmit={async (data) => {
        setError(null);
        try {
          await bindMutation.mutateAsync(data);
        } catch {
          // 错误已写入 error 行 + mutation onError toast；抛错阻断 OFormDialog 关窗
          throw new Error('bind-repository-failed');
        }
      }}
      fields={(form) => (
        <>
          {error && (
            <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </div>
          )}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="bind-repo-name" className="text-xs font-medium text-muted-foreground">
              Repository Name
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
              Remote URL
            </label>
            <TextField
              id="bind-repo-remote"
              placeholder="https://github.com/user/repo.git"
              error={form.formState.errors.remoteUrl?.message}
              {...form.register('remoteUrl')}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-muted-foreground">Provider</label>
            <Select
              value={form.watch('provider')}
              onChange={(v) => form.setValue('provider', v as BindRepositoryForm['provider'])}
              options={PROVIDER_OPTIONS}
              placeholder="Select provider"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-muted-foreground">Local Path (optional)</label>
            <OPathInput
              value={form.watch('localPath') ?? ''}
              onChange={(v) => form.setValue('localPath', v)}
              placeholder="C:\Projects\my-project"
              inputClassName="font-mono text-sm"
              onValidate={(path) =>
                gitApi.validateWorkspacePath(projectId, path)
              }
              onCreate={(path) =>
                gitApi.ensureWorkspaceDirectory(projectId, path)
              }
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-muted-foreground">Role</label>
            <Select
              value={form.watch('role')}
              onChange={(v) => form.setValue('role', v as BindRepositoryForm['role'])}
              options={REPOSITORY_ROLE_OPTIONS}
              placeholder="Select role"
            />
          </div>
        </>
      )}
    />
  );
}
