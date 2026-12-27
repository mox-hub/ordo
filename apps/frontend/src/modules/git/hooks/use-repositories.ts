import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from '@/components/aui/toaster';
import { gitApi, type CreateRepositoryDto } from '../api/git-api';

export function useRepositories(params?: { projectId?: string; provider?: string }) {
  return useQuery({
    queryKey: ['repositories', params],
    queryFn: () => gitApi.getRepositories(params),
  });
}

export function useRepository(repoId: string) {
  return useQuery({
    queryKey: ['repository', repoId],
    queryFn: () => gitApi.getRepositoryById(repoId),
    enabled: !!repoId,
  });
}

export function useRepositoryStatus(repoId: string) {
  return useQuery({
    queryKey: ['repository-status', repoId],
    queryFn: () => gitApi.getRepositoryStatus(repoId),
    enabled: !!repoId,
    refetchInterval: 30000,
  });
}

export function useCreateRepository() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (dto: CreateRepositoryDto) => gitApi.createRepository(dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['repositories'] });
    },
    onError: (err) => {
      toast.error('创建仓库失败: ' + (err instanceof Error ? err.message : '未知错误'));
    },
  });
}

export function useRepositoryPath(projectId: string) {
  return {
    validate: (path: string) => gitApi.validateWorkspacePath(projectId, path),
    create: (path: string) => gitApi.ensureWorkspaceDirectory(projectId, path),
  };
}
