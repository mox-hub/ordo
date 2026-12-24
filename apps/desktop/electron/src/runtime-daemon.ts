/**
 * ordo-runtime 守护进程托管（CAP-A-14 体验切片：运行时自动启动 + 手动控制）。
 *
 * ⚠️ 历史存档（ADR-023，2026-12-22）：守护进程本体（apps/cli 的 runtime 入口）与派发链已删除，
 * 本模块的启动路径一律短路（见 DAEMON_RETIRED_MESSAGE），壳不再托管 AI 执行面。文件、IPC 接口与
 * 状态结构保留——桌面壳为冻结项，不做结构性改动；readWorkspaceRoots / writeWorkspaceRoots
 * 仍被诊断信息使用。
 *
 * 退役前形态（备查）：壳在 server 健康后经 utilityProcess.fork(cliEntry) 拉起守护进程，配置重定向到
 * ~/.ordo/desktop/ordo-config.json（与手动 CLI 的 ~/.ordo/runtime.lock 隔离），注册端点为 Public。
 */
import fs from 'node:fs';
import path from 'node:path';
import type { AppConfig } from './config';
import { logger } from './logger';
import { state } from './state';

interface RuntimeConfigShape {
  runtime?: { workspaceRoots?: string[] } & Record<string, unknown>;
  daemon?: Record<string, unknown>;
}

export function readOrdoRuntimeConfig(config: AppConfig): RuntimeConfigShape {
  try {
    return JSON.parse(fs.readFileSync(config.ordoConfigPath, 'utf-8')) as RuntimeConfigShape;
  } catch {
    return {};
  }
}

/**
 * 守护进程退役前的 AI 执行工作根目录（初始化向导「工作目录」步骤写入）。仅诊断信息只读消费；
 * 写入路径随 IPC set_workspace_roots 一并保留，但前端已无调用方。
 */
export function readWorkspaceRoots(config: AppConfig): string[] {
  return readOrdoRuntimeConfig(config).runtime?.workspaceRoots ?? [];
}

export function writeWorkspaceRoots(config: AppConfig, roots: string[]): string[] {
  const cleaned = [...new Set(roots.map((r) => r.trim()).filter(Boolean))];
  const current = readOrdoRuntimeConfig(config);
  const next: RuntimeConfigShape = {
    ...current,
    runtime: { ...current.runtime, workspaceRoots: cleaned },
  };
  fs.mkdirSync(path.dirname(config.ordoConfigPath), { recursive: true });
  fs.writeFileSync(config.ordoConfigPath, JSON.stringify(next, null, 2));
  logger.info(`工作目录配置已更新（守护进程已退役，仅留档）: ${cleaned.join(', ') || '(空)'}`);
  return cleaned;
}

/** 守护进程退役后的统一拒绝信息（启动入口一律短路，不再 fork 已删除的 cli 入口） */
const DAEMON_RETIRED_MESSAGE =
  'ordo-runtime 守护进程已随 ADR-023（2026-12-22）退役，壳不再托管 AI 执行面';

export async function startRuntimeDaemon(backendPort: number): Promise<{ pid: number }> {
  void backendPort;
  throw new Error(DAEMON_RETIRED_MESSAGE);
}

export async function stopRuntimeDaemon(): Promise<{ ok: boolean }> {
  if (state.daemon) {
    const handle = state.daemon;
    state.daemon = null;
    await handle.stop();
    logger.info('守护进程已停止');
  }
  return { ok: true };
}

export function getRuntimeDaemonStatus(): {
  running: boolean;
  pid?: number;
  startedAt?: string;
  configPath: string;
  workspaceRoots: string[];
} {
  const config = state.config;
  const daemon = state.daemon;
  return {
    running: !!daemon,
    pid: daemon?.pid,
    startedAt: daemon?.startedAt,
    configPath: config.ordoConfigPath,
    workspaceRoots: readWorkspaceRoots(config),
  };
}
