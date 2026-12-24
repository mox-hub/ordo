/**
 * Completion Evidence Service（ADR-023 器官 A）
 *
 * 验收证据落库的唯一实现，原内嵌于 cli-dispatch/dispatch.service.ts 的
 * persistCompletionEvidence（随派发链退役迁出）。供后续 MCP「带证据提交」
 * 路径调用：把执行产出的 artifacts、test_report 结构校验与 autoChecks 写入
 * Acceptance.completionEvidence，并把验收推入 in_review。
 *
 * 行为与原实现等价：
 * - 未关联 Acceptance 的执行直接跳过；
 * - artifacts 全量记入 evidence.artifacts（storageRef 为 canonical id）；
 * - test_report 产物 metadata 记入 evidence.report，并按 schema 校验记
 *   evidence.autoChecks（不自动改写 criteria，判定仍以人工为主）；
 * - 不覆盖已有 evidence，除非同一 executionRunId 重跑（先前的保留为
 *   previousEvidence）；
 * - 写入后把验收推入 in_review（等待人工接收/驳回）；
 * - 任意失败仅告警，不阻断执行完成主链。
 */

import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '@/core/database/prisma.service';
import {
  TEST_REPORT_ARTIFACT_TYPE,
  validateTestReport,
  type TestReportPayload,
} from '@/common/schemas/test-report.schema';

/** 与原 dispatch.service.persistCompletionEvidence 的 result 形状一致 */
export interface CompletionEvidenceResult {
  status: string;
  artifacts?: Array<{
    type: string;
    name: string;
    content?: string;
    storageRef?: string;
    metadata?: Record<string, unknown>;
  }>;
}

@Injectable()
export class CompletionEvidenceService {
  private readonly logger = new Logger(CompletionEvidenceService.name);

  constructor(private readonly prisma: PrismaService) {}

  async persistCompletionEvidence(
    executionRunId: string,
    result: CompletionEvidenceResult,
  ): Promise<void> {
    try {
      const run = await this.prisma.execution.findUnique({
        where: { id: executionRunId },
        select: { acceptanceId: true },
      });
      if (!run?.acceptanceId) return; // 未关联 Acceptance，跳过

      const artifacts = result.artifacts ?? [];
      const evidence: Record<string, unknown> = {
        executionRunId,
        capturedAt: new Date().toISOString(),
        artifacts: artifacts.map((a) => ({
          id: a.storageRef, // storageRef is the canonical ID
          name: a.name,
          type: a.type,
          metadata: a.metadata,
        })),
      };

      // 若是 test_report artifact，把它的 metadata 当成 report
      const testReportArtifact = artifacts.find(
        (a) => a.type === TEST_REPORT_ARTIFACT_TYPE,
      );
      if (testReportArtifact?.metadata) {
        evidence.report = testReportArtifact.metadata;
      }

      // CI 自动判定（最小版）：test_report 校验通过时记录 autoChecks，
      // 供接收校验与前端展示；不自动改写 criteria（判定仍以人工为主）
      if (testReportArtifact?.metadata) {
        const v = validateTestReport(testReportArtifact.metadata);
        if (v.valid) {
          const r: TestReportPayload = v.report;
          const errored = r.errored ?? 0;
          evidence.autoChecks = {
            kind: 'test_report',
            valid: r.failed === 0 && errored === 0,
            passed: r.passed,
            failed: r.failed,
            errored,
            total: r.total,
            checkedAt: new Date().toISOString(),
          };
        }
      }

      // 不覆盖已有 evidence，除非是同一 executionRunId 重跑
      const existing = await this.prisma.acceptance.findUnique({
        where: { id: run.acceptanceId },
        select: { completionEvidence: true },
      });
      const existingEv = existing?.completionEvidence as Record<
        string,
        unknown
      > | null;
      if (existingEv && existingEv.executionRunId !== executionRunId) {
        // 先前的 evidence 来自不同 run，保留为历史
        evidence.previousEvidence = existingEv;
      }

      await this.prisma.acceptance.update({
        where: { id: run.acceptanceId },
        data: { completionEvidence: evidence as any },
      });

      // 同时把 acceptance 推入 in_review（等待人工接收/驳回）
      await this.prisma.acceptance.update({
        where: { id: run.acceptanceId },
        data: { status: 'in_review' },
      });

      this.logger.log(
        `Persisted completion evidence for acceptance ${run.acceptanceId} (${artifacts.length} artifacts)`,
      );
    } catch (e) {
      this.logger.warn(
        `persistCompletionEvidence failed for ${executionRunId}: ${(e as Error).message}`,
      );
    }
  }
}
