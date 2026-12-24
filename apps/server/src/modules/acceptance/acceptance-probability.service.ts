import { Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { PrismaService } from '@/core/database/prisma.service';
import { LoggerService } from '@/core/logger/logger.service';

/**
 * 验收标准「预估达成概率」（CAP-A-27 扩展批二）。
 *
 * 判定语义（历史口径）：基于每条标准的当前证据状态（类型/数量/通过态），
 * 输出「该标准当前已达成」的预估概率（0-100）。**advisory 展示位**——只写
 * criteria.metadata.acceptanceProbability 供前端概率条渲染，绝不改 status/passedAt，
 * 不进任何门禁。
 *
 * ADR-023：quick-judge 判断通道随 ai-hub 退役——不再发起新判定，仅保留
 * 存量缓存读取语义（指纹命中的概率继续返回，未命中的项回 null）。
 */

export interface CriteriaProbabilityItem {
  criteriaId: string;
  /** 预估达成概率 0-100；判定不可用时 null */
  probability: number | null;
  confidence: number | null;
  cached: boolean;
  model?: string;
}

@Injectable()
export class AcceptanceProbabilityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: LoggerService,
  ) {
    this.logger.setContext('AcceptanceProbabilityService');
  }

  async judgeAcceptance(params: {
    acceptanceId: string;
    criteriaIds?: string[];
  }): Promise<{ items: CriteriaProbabilityItem[]; model?: string }> {
    const criteria = await this.prisma.acceptanceCriteria.findMany({
      where: {
        acceptanceId: params.acceptanceId,
        ...(params.criteriaIds?.length
          ? { id: { in: params.criteriaIds } }
          : {}),
      },
      orderBy: { order: 'asc' },
      include: {
        evidences: {
          select: { evidenceType: true },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    const evidenceByCriteria = new Map<string, string[]>();
    for (const c of criteria) {
      evidenceByCriteria.set(
        c.id,
        c.evidences.map((e) => e.evidenceType),
      );
    }

    const items = new Map<string, CriteriaProbabilityItem>();
    const pending: (typeof criteria)[number][] = [];

    for (const c of criteria) {
      const evidenceTypes = evidenceByCriteria.get(c.id) ?? [];
      const fingerprint = this.fingerprint(c, evidenceTypes);
      const cachedMeta = (c.metadata as Record<string, unknown> | null)
        ?.acceptanceProbability as
        | {
            fingerprint: string;
            probability: number;
            confidence: number | null;
            model?: string;
          }
        | undefined;
      if (
        cachedMeta?.fingerprint === fingerprint &&
        typeof cachedMeta.probability === 'number'
      ) {
        items.set(c.id, {
          criteriaId: c.id,
          probability: cachedMeta.probability,
          confidence: cachedMeta.confidence ?? null,
          cached: true,
          model: cachedMeta.model,
        });
      } else {
        pending.push(c);
      }
    }

    // ADR-023：quick-judge 判断通道随 ai-hub 退役，未命中缓存的项不再发起
    // 判定，直接按「判定不可用」纪律回 null（前端整块隐藏，advisory 语义）。
    // 存量缓存的概率值继续可读。
    for (const c of pending) {
      if (!items.has(c.id)) {
        items.set(c.id, {
          criteriaId: c.id,
          probability: null,
          confidence: null,
          cached: false,
        });
      }
    }

    return {
      items: criteria
        .map((c) => items.get(c.id))
        .filter((x): x is CriteriaProbabilityItem => !!x),
      model: undefined,
    };
  }

  /** 内容指纹：标准内容/版本/证据签名任一变化即失效缓存。 */
  private fingerprint(
    c: { id: string; revision: number; content: string; status: string },
    evidenceTypes: string[],
  ): string {
    const evidenceSig = [...evidenceTypes].sort().join(',');
    return createHash('sha1')
      .update(`${c.id}:${c.revision}:${c.status}:${c.content}:${evidenceSig}`)
      .digest('hex');
  }
}
