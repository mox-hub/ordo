/**
 * MCP Server 接入 API
 *
 * 与后端 apps/server/src/modules/mcp-server/ 对应的 REST API。
 * CLI 服务商（cli-provider）配置接口随派发链退役（ADR-023，2026-12）。
 */

import { api } from '@/infrastructure/api-client';
import type { RequestBodyOf } from '@/infrastructure/api-client/contract';

/**
 * 请求体类型单源于 openapi 契约（components.schemas 的 SaveMcpServerDto，
 * create/update 共用；env/headers 现为 string 值的开放键值对象）。
 */

// ── 外部 MCP Server 接入（/mcp/servers）────────────────────────────────────

export const MCP_TRANSPORTS = ['stdio', 'http', 'sse'] as const;
export type McpTransportType = (typeof MCP_TRANSPORTS)[number];

export interface McpServerStatus {
  id: string;
  name: string;
  description?: string;
  transport: McpTransportType;
  command?: string;
  args?: string[];
  env?: Record<string, string>;
  url?: string;
  headers?: Record<string, string>;
  enabled: boolean;
  status: 'online' | 'offline' | 'unknown';
  lastError?: string;
  toolCount?: number;
  lastLatencyMs?: number;
  lastPingAt?: string;
  serverName?: string;
  serverVersion?: string;
  createdAt: string;
  updatedAt: string;
}

export type SaveMcpServerRequest =
  RequestBodyOf<'McpServersController_createServer'>;

export const mcpServersApi = {
  /** Get MCP server status */
  getMcpStatus: () =>
    api.get<{
      status: string;
      version: string;
      activeSessions: number;
      capabilities: { tools: boolean; resources: boolean; prompts: boolean };
    }>('/mcp/status'),

  // ── 外部 MCP Server 管理 ────────────────────────────────────────────────

  /** List configured external MCP servers with cached status */
  listMcpServers: () =>
    api.get<{ servers: McpServerStatus[] }>('/mcp/servers'),

  /** Add an external MCP server (probes immediately) */
  createMcpServer: (data: SaveMcpServerRequest) =>
    api.post<McpServerStatus>('/mcp/servers', data),

  /** Update an MCP server config (probes after update) */
  updateMcpServer: (id: string, data: SaveMcpServerRequest) =>
    api.put<McpServerStatus>(`/mcp/servers/${id}`, data),

  /** Delete an MCP server config */
  deleteMcpServer: (id: string) =>
    api.delete<{ success: boolean }>(`/mcp/servers/${id}`),

  /** Probe a single MCP server (connect + listTools) */
  refreshMcpServer: (id: string) =>
    api.post<McpServerStatus>(`/mcp/servers/${id}/refresh`),

  /** Probe all enabled MCP servers in parallel */
  refreshAllMcpServers: () =>
    api.post<{ servers: McpServerStatus[] }>('/mcp/servers/refresh-all'),
};
