/**
 * 存储配置 hooks（2026-12 文档模块退役时自文档模块原地迁出：仅保留设置页
 * 「存储」分区消费的四个 hooks，请求 URL 与形状不变）。
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { storageApi, type StorageConfig, type StoredFileMeta } from '@/modules/settings/api/storage-api';
import { useToastMutation } from '@/shared/hooks';

export type { StorageConfig, StoredFileMeta };

const QUERY_KEYS = {
  config: ['document', 'storage', 'config'] as const,
  files: ['document', 'storage', 'files'] as const,
};

export function useStorageConfig() {
  return useQuery<StorageConfig>({
    queryKey: QUERY_KEYS.config,
    queryFn: () => storageApi.getConfig(),
    staleTime: 30_000,
  });
}

export function useUpdateStorageConfig() {
  const queryClient = useQueryClient();
  return useToastMutation<StorageConfig, Error, Partial<StorageConfig>>({
    successMessage: '存储配置已更新',
    errorPrefix: '更新存储配置',
    mutationFn: (updates) => storageApi.updateConfig(updates),
    onSuccess: (data) => {
      queryClient.setQueryData(QUERY_KEYS.config, data);
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.files });
    },
  });
}

export function useDetectDefaultStoragePath() {
  return useQuery<{ path: string }>({
    queryKey: ['document', 'storage', 'default-path'] as const,
    queryFn: async () => {
      const path = await storageApi.detectDefaultPath();
      return { path };
    },
    enabled: false,
  });
}

export function useStorageFiles() {
  return useQuery<StoredFileMeta[]>({
    queryKey: QUERY_KEYS.files,
    queryFn: () => storageApi.listFiles(),
    enabled: false,
  });
}
