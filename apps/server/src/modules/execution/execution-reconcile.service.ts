/**
 * 执行悬挂对账（兜底改造批 2，2026-09-15 裁决）。
 *
 * 本服务周期性收敛悬挂执行：
 *
 * 1. expireStalePendingDispatches：存量 pending 派发超 TTL（默认 24h）→
 *    记录置 expired + 对应 run 收敛为 failed（ADR-023 后仅处理历史遗留记录，
 *    派发链退役后不再产生新记录）；
 * 2. failStalledRuns：AI 来源 in_progress 执行超阈值（默认 5min）→ 收敛为
 *    failed（ADR-023：守护进程退役，原心跳在线豁免判定一并移除）；
 * 3. sweepExecutionWorktrees：失败执行的 worktree 7 天 TTL 清理。
 *
 * 收敛动作 = messageBus publish runtime.execution.result（failed）——事件名
 * 保持不变，订阅方（contract-execution.subscriber 等）不受影响。
 *
 * 阈值均可经环境变量覆盖：EXEC_STALL_THRESHOLD_MS / EXEC_PENDING_TTL_MS。
 */
import { Injectable } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { Prisma } from '@prisma/client';
import { PrismaService } from '@/core/database/prisma.service';
import { MessageBusService } from '@/core/message-bus/message-bus.service';
import { LoggerService } from '@/core/logger/logger.service';
import { ACTIVE_EXECUTION_STATUSES } from './execution.service';
import {
  ExecutionIsolationMetadata,
  ExecutionWorktreeService,
} from '@/modules/git/execution-worktree.service';

const DEFAULT_STALL_THRESHOLD_MS = 5 * 60_000;
const DEFAULT_PENDING_TTL_MS = 24 * 60 * 60_000;
const RECONCILE_INTERVAL_MS = 120_000;
/** G5-b：失败执行的 worktree 诊断保留期（设计稿裁决 5：7 天 TTL 清理） */
const DEFAULT_WORKTREE_TTL_MS = 7 * 24 * 60 * 60_000;

interface DispatchMetaRow {
  id: string;
  key: string;
  value: {
    executionRunId?: string;
    status?: string;
    runtimeId?: string;
    createdAt?: string;
    [k: string]: unknown;
  };
}

@Injectable()
export class ExecutionReconcileService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly messageBus: MessageBusService,
    private readonly logger: LoggerService,
    private readonly worktree: ExecutionWorktreeService,
  ) {
    this.logger.setContext('ExecutionReconcile');
  }

  @Interval(RECONCILE_INTERVAL_MS)
  async reconcile(): Promise<void> {
    try {
      await this.expireStalePendingDispatches();
    } catch (err) {
      this.logger.error(
        'expireStalePendingDispatches failed',
        err instanceof Error ? err.stack : String(err),
      );
    }
    try {
      await this.failStalledRuns();
    } catch (err) {
      this.logger.error(
        'failStalledRuns failed',
        err instanceof Error ? err.stack : String(err),
      );
    }
    try {
      await this.sweepExecutionWorktrees();
    } catch (err) {
      this.logger.error(
        'sweepExecutionWorktrees failed',
        err instanceof Error ? err.stack : String(err),
      );
    }
    // workflow 悬挂对账在 WorkflowService 内自挂调度（避免模块环依赖）
  }

  /**
   * G5-b worktree 巡检（设计稿 §5.1 inspect / 裁决 5）：
   * 1. 失败执行的 worktree 是诊断资产——保留 7 天 TTL 后 force 清理并回填
   *    isolation.cleanedAt（重复巡检幂等跳过）；
   * 2. 悬挂元数据收敛：对仍活跃的 worktree 执行所在项目根做 worktree prune
   *    （用户手删目录等孤儿场景；成功执行待决卡的场景 prune 不伤活场）。
   */
  private async sweepExecutionWorktrees(): Promise<void> {
    const ttl =
      Number(process.env.EXEC_WORKTREE_TTL_MS) || DEFAULT_WORKTREE_TTL_MS;
    const cutoff = new Date(Date.now() - ttl);

    const failedRows = await this.prisma.execution.findMany({
      where: { status: 'failed', updatedAt: { lt: cutoff } },
      select: { id: true, metadata: true },
      take: 500,
      orderBy: { updatedAt: 'desc' },
    });
    const rootsToPrune = new Set<string>();
    for (const row of failedRows) {
      const isolation = (
        row.metadata as { isolation?: ExecutionIsolationMetadata } | null
      )?.isolation;
      if (isolation?.mode !== 'worktree' || isolation.cleanedAt) continue;
      if (!isolation.projectRoot) continue;
      try {
        await this.worktree.cleanup(
          isolation.projectRoot,
          isolation.worktreePath,
          isolation.branch,
          { force: true },
        );
        await this.prisma.execution.update({
          where: { id: row.id },
          data: {
            metadata: {
              ...((row.metadata as Record<string, unknown>) ?? {}),
              isolation: {
                ...isolation,
                cleanedAt: new Date().toISOString(),
              },
            },
          },
        });
        this.logger.log(
          `worktree swept (TTL ${Math.round(ttl / 3600_000)}h): run=${row.id} branch=${isolation.branch}`,
        );
      } catch (err) {
        this.logger.warn(
          `worktree TTL sweep failed for ${row.id}: ${
            err instanceof Error ? err.message : String(err)
          }`,
        );
      }
      rootsToPrune.add(isolation.projectRoot);
    }

    // 活跃执行的 worktree 所在项目根：悬挂 admin 记录收敛（prune 不动活场）
    const activeRows = await this.prisma.execution.findMany({
      where: { status: { in: [...ACTIVE_EXECUTION_STATUSES] } },
      select: { metadata: true },
      take: 500,
      orderBy: { updatedAt: 'desc' },
    });
    for (const row of activeRows) {
      const isolation = (
        row.metadata as { isolation?: ExecutionIsolationMetadata } | null
      )?.isolation;
      if (isolation?.mode === 'worktree' && isolation.projectRoot) {
        rootsToPrune.add(isolation.projectRoot);
      }
    }
    for (const root of rootsToPrune) {
      try {
        await this.worktree.inspect(root);
      } catch (err) {
        this.logger.warn(
          `worktree prune failed for ${root}: ${
            err instanceof Error ? err.message : String(err)
          }`,
        );
      }
    }
  }

  /** 扫描派发记录（key = runtime:dispatch:<runtimeId>:<executionRunId>） */
  private async listDispatchMetas(): Promise<DispatchMetaRow[]> {
    const records = await this.prisma.appConfig.findMany({
      where: { key: { startsWith: 'runtime:dispatch:' } },
    });
    return records.map((r) => ({
      id: r.id,
      key: r.key,
      value: r.value as DispatchMetaRow['value'],
    }));
  }

  /** pending 派发超 TTL → expired；关联 run（仍非终态）收敛 failed */
  private async expireStalePendingDispatches(): Promise<void> {
    const ttl =
      Number(process.env.EXEC_PENDING_TTL_MS) || DEFAULT_PENDING_TTL_MS;
    const cutoff = Date.now() - ttl;
    const metas = await this.listDispatchMetas();

    for (const meta of metas) {
      const dispatch = meta.value;
      if (dispatch.status !== 'pending') continue;
      const createdAt = dispatch.createdAt
        ? Date.parse(dispatch.createdAt)
        : NaN;
      if (!Number.isFinite(createdAt) || createdAt > cutoff) continue;

      await this.markDispatchRecord(meta.id, dispatch, 'expired');
      this.logger.log(
        `Dispatch expired (TTL): run=${dispatch.executionRunId} key=${meta.key}`,
      );
      await this.publishStalledResult(
        dispatch.executionRunId,
        'DISPATCH_EXPIRED',
        `派发超过 ${Math.round(ttl / 60_000)} 分钟无人接单，已过期失效`,
      );
    }
  }

  /**
   * AI 来源 in_progress 执行超阈值 → failed。
   * 人工执行项（subjectType=human）不参与对账——人工节奏不归系统裁决。
   * ADR-023：守护进程（runtime）退役，原「归属守护进程心跳在线则不误杀」
   * 判定一并移除——执行通道只剩 MCP/API 路径，超时即视为悬挂。
   */
  private async failStalledRuns(): Promise<void> {
    const threshold =
      Number(process.env.EXEC_STALL_THRESHOLD_MS) || DEFAULT_STALL_THRESHOLD_MS;
    const cutoff = new Date(Date.now() - threshold);
    const stalled = await this.prisma.execution.findMany({
      where: {
        status: 'in_progress',
        subjectType: { not: 'human' },
        updatedAt: { lt: cutoff },
      },
      select: { id: true, goal: true },
    });
    if (stalled.length === 0) return;

    const metas = await this.listDispatchMetas();
    const metaByRun = new Map<string, DispatchMetaRow>();
    for (const meta of metas) {
      const runId = meta.value.executionRunId;
      if (runId) metaByRun.set(runId, meta);
    }

    for (const run of stalled) {
      const bound = metaByRun.get(run.id);
      if (bound) {
        await this.markDispatchRecord(bound.id, bound.value, 'failed');
      }
      this.logger.warn(
        `Execution stalled: run=${run.id} goal=${run.goal.slice(0, 50)}`,
      );
      await this.publishStalledResult(
        run.id,
        'EXECUTION_STALLED',
        `执行通道失联超过 ${Math.round(threshold / 60_000)} 分钟，系统已自动标记失败；可在执行中心重新执行`,
      );
    }
  }

  /** 派发记录状态更新（模仿 runtime.service 结果上报路径的写法） */
  private async markDispatchRecord(
    appConfigId: string,
    dispatch: DispatchMetaRow['value'],
    status: string,
  ): Promise<void> {
    await this.prisma.appConfig.update({
      where: { id: appConfigId },
      data: {
        value: {
          ...dispatch,
          status,
          updatedAt: new Date().toISOString(),
        } as Prisma.InputJsonValue,
        updatedAt: new Date(),
      },
    });
  }

  /**
   * 悬挂收敛的统一出口：publish runtime.execution.result（failed）。
   * 领域事件名保持不变（ADR-023）：contract-execution.subscriber 等订阅方
   * 依赖此事件驱动契约对齐。
   */
  private async publishStalledResult(
    executionRunId: string | undefined,
    code: string,
    summary: string,
  ): Promise<void> {
    if (!executionRunId) return;
    this.messageBus.publish('runtime.execution.result', {
      executionRunId,
      status: 'failed',
      summary: `${code}: ${summary}`,
      error: { message: summary, code },
      timestamp: new Date().toISOString(),
    });
  }
}
