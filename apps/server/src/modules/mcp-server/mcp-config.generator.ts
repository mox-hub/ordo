/**
 * MCP Config Generator
 *
 * 生成客户端可用的 MCP 配置（HTTP / SSE transport）
 *
 * V3 Addon:
 * - 旧设计（已废弃）：stdio 客户端 (npx @anthropic/mcp-cli)
 * - 新设计：HTTP SSE 客户端
 *   - Claude/Codex 等支持 HTTP MCP 的客户端可直接使用 URL 配置
 *   - URL 形如 http://host:port/_api/mcp/sse?token=<token>&sessionId=<sessionId>
 *   - 注意：客户端拿到 config 后需先 GET URL 建立 SSE，
 *     拿到 endpoint 事件后再 POST JSON-RPC 消息
 *   - 简化方案：让客户端持续复用单个 session（共享 sessionId）
 *
 * ADR-023：原 runtime 内部用配置（generateRuntimeConfig / generateSseConfig）
 * 随守护进程退役删除；仅保留项目级配置生成。token 即 MCP SSE 鉴权用 PAT。
 */

import { Injectable } from '@nestjs/common';
import { PrismaService } from '@/core/database/prisma.service';

export interface McpServerHttpConfig {
  type: 'http' | 'sse';
  url: string;
  headers?: Record<string, string>;
}

export interface McpConfig {
  mcpServers: {
    [key: string]: McpServerHttpConfig;
  };
}

export interface GenerateConfigOptions {
  /**
   * 调用方传入的 sessionId；如果不传，每次生成新 sessionId。
   * 推荐：调用方缓存 sessionId 并跨多次使用复用。
   */
  sessionId?: string;
}

@Injectable()
export class McpConfigGenerator {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * 为项目生成 MCP 配置
   * accessToken 为 MCP SSE 鉴权用的 PAT（query token 通道）
   */
  async generateConfig(
    projectId: string,
    baseUrl: string,
    accessToken: string,
    options: GenerateConfigOptions = {},
  ): Promise<McpConfig> {
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
    });

    if (!project) {
      throw new Error(`Project ${projectId} not found`);
    }

    const sessionId = options.sessionId ?? `mcp_project_${projectId}`;
    const url = this.buildSseUrl(baseUrl, sessionId, accessToken);

    return {
      mcpServers: {
        ordo: {
          type: 'http',
          url: url.toString(),
          headers: {
            'x-project-id': projectId,
          },
        },
      },
    };
  }

  private buildSseUrl(baseUrl: string, sessionId: string, token: string): URL {
    const url = new URL('/_api/mcp/sse', baseUrl);
    url.searchParams.set('sessionId', sessionId);
    url.searchParams.set('token', token);
    return url;
  }
}
