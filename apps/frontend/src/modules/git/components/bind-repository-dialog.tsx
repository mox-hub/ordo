import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/aui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { TextField } from '@/components/aui/text-field';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Select, type SelectOption } from '@/components/aui/select';
import { gitApi } from '../api/git-api';
import { PathInput } from '@/components/semantic/path-input';
import { GitBranch, Link2 } from 'lucide-react';
import { Spinner } from '@/components/aui/spinner';

interface BindRepositoryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  onSuccess?: () => void;
}

interface BindRepositoryForm {
  name: string;
  remoteUrl: string;
  localPath?: string;
  provider: 'github' | 'gitlab' | 'bitbucket' | 'local';
  role: 'primary' | 'secondary' | 'mirror';
}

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

  const form = useForm<BindRepositoryForm>({
    defaultValues: {
      name: '',
      remoteUrl: '',
      localPath: '',
      provider: 'github',
      role: 'primary',
    },
  });

  const bindMutation = useMutation({
    mutationFn: (data: BindRepositoryForm) =>
      gitApi.createRepository({
        projectId,
        ...data,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['repositories', projectId] });
      onOpenChange(false);
      form.reset();
      onSuccess?.();
    },
    onError: (err: Error) => {
      setError(err.message || 'Failed to bind repository');
    },
  });

  const handleSubmit = (data: BindRepositoryForm) => {
    setError(null);
    bindMutation.mutate(data);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Link2 className="h-5 w-5" />
            Bind Repository
          </DialogTitle>
          <DialogDescription>
            Connect a code repository to this project for Git operations and AI context.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
            {error && (
              <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {error}
              </div>
            )}

            <FormField
              control={form.control}
              name="name"
              rules={{ required: 'Repository name is required' }}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Repository Name</FormLabel>
                  <FormControl>
                    <TextField placeholder="my-project" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="remoteUrl"
              rules={{ required: 'Remote URL is required' }}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Remote URL</FormLabel>
                  <FormControl>
                    <TextField
                      placeholder="https://github.com/user/repo.git"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="provider"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Provider</FormLabel>
                  <FormControl>
                    <Select
                      value={field.value}
                      onChange={field.onChange}
                      options={PROVIDER_OPTIONS}
                      placeholder="Select provider"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="localPath"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Local Path (optional)</FormLabel>
                  <FormControl>
                    <PathInput
                      value={field.value ?? ''}
                      onChange={field.onChange}
                      placeholder="C:\Projects\my-project"
                      inputClassName="font-mono text-sm"
                      onValidate={(path) =>
                        gitApi.validateWorkspacePath(projectId, path)
                      }
                      onCreate={(path) =>
                        gitApi.ensureWorkspaceDirectory(projectId, path)
                      }
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="role"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Role</FormLabel>
                  <FormControl>
                    <Select
                      value={field.value}
                      onChange={field.onChange}
                      options={REPOSITORY_ROLE_OPTIONS}
                      placeholder="Select role"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button
                type="button"
                variant="secondary"
                onClick={() => onOpenChange(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={bindMutation.isPending}
              >
                {bindMutation.isPending && (
                  <Spinner className="mr-2 h-4 w-4 text-inherit" />
                )}
                Bind Repository
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
