/**
 * MCP Server Hooks
 *
 * TanStack Query hooks 封装（ADR-023：CLI Provider hooks 已随 cli-providers
 * 服务端端点退役删除，MCP Server 管理保留）
 */

import {
  useQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';
import {
  mcpServersApi,
  type SaveMcpServerRequest,
} from '../api/mcp-servers-api';

export const cliProviderKeys = {
  mcpStatus: ['mcp', 'status'] as const,
  mcpServers: ['mcp-servers'] as const,
};

export function useMcpServerStatus() {
  return useQuery({
    queryKey: cliProviderKeys.mcpStatus,
    queryFn: () => mcpServersApi.getMcpStatus(),
    staleTime: 60 * 1000,
  });
}

// ── 外部 MCP Server 管理 hooks ─────────────────────────────────────────────

export function useMcpServers() {
  return useQuery({
    queryKey: cliProviderKeys.mcpServers,
    queryFn: () => mcpServersApi.listMcpServers(),
    staleTime: 15 * 1000,
  });
}

export function useCreateMcpServer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: SaveMcpServerRequest) => mcpServersApi.createMcpServer(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: cliProviderKeys.mcpServers });
    },
  });
}

export function useUpdateMcpServer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: SaveMcpServerRequest }) =>
      mcpServersApi.updateMcpServer(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: cliProviderKeys.mcpServers });
    },
  });
}

export function useDeleteMcpServer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => mcpServersApi.deleteMcpServer(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: cliProviderKeys.mcpServers });
    },
  });
}

export function useRefreshMcpServer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => mcpServersApi.refreshMcpServer(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: cliProviderKeys.mcpServers });
    },
  });
}

export function useRefreshAllMcpServers() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => mcpServersApi.refreshAllMcpServers(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: cliProviderKeys.mcpServers });
    },
  });
}
