/**
 * 存储配置 API 封装（2026-12 文档模块退役时自文档模块原地迁出：存储配置端点
 * 由服务端原路径保留，URL 与响应形状不变）。
 *
 * 仅保留设置页「存储」分区消费的四个端点；文档内容同步三端点
 * （loadDocument/saveDocument/deleteDocument）随文档模块一并退役。
 */
import { api } from '@/infrastructure/api-client';

export interface StorageConfig {
  basePath: string;
  autoSync: boolean;
  syncOnUpdate: boolean;
  fileExtension: 'md' | 'mdx';
  defaultSubfolder: string;
}

export interface StoredFileMeta {
  documentId: string;
  fileName: string;
  fullPath: string;
  size: number;
  modifiedAt: string;
}

export const storageApi = {
  async getConfig(): Promise<StorageConfig> {
    const res = await api.get<StorageConfig>('/documents/storage/config');
    return res;
  },

  async updateConfig(updates: Partial<StorageConfig>): Promise<StorageConfig> {
    const res = await api.put<StorageConfig>('/documents/storage/config', updates);
    return res;
  },

  async detectDefaultPath(): Promise<string> {
    const res = await api.get<{ path: string }>('/documents/storage/default-path');
    return res.path;
  },

  async listFiles(): Promise<StoredFileMeta[]> {
    return api.get<StoredFileMeta[]>('/documents/storage/files');
  },
};
