import { createHash } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AcceptanceProbabilityService } from './acceptance-probability.service';

/**
 * CAP-A-27 扩展批二 → ADR-023：验收标准预估达成概率。
 * quick-judge 通道已随 ai-hub 退役——不再发起新判定，仅保留存量缓存
 * 读取语义（指纹命中的概率继续返回，未命中的项回 null）。
 */

function buildCriteria(overrides: Record<string, unknown> = {}) {
  return {
    id: 'cr1',
    acceptanceId: 'acc1',
    criteriaType: 'functional',
    content: '用户可以登录',
    status: 'pending',
    severity: 'medium',
    revision: 1,
    metadata: null,
    evidences: [{ evidenceType: 'ci_result' }] as Array<
      Record<string, unknown>
    >,
    ...overrides,
  };
}

function buildDeps({ criteria = [buildCriteria()] } = {}) {
  const updates: Array<Record<string, any>> = [];
  const prisma = {
    acceptanceCriteria: {
      findMany: vi.fn(async () => criteria),
      update: vi.fn(async ({ data }: any) => {
        updates.push(data);
        return data;
      }),
    },
  };
  const logger = { setContext: vi.fn(), warn: vi.fn(), log: vi.fn() };
  const service = new AcceptanceProbabilityService(
    prisma as any,
    logger as any,
  );
  return { service, prisma, updates };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('AcceptanceProbabilityService（ADR-023 判定通道退役）', () => {
  it('无缓存 → 逐项回 probability null（不再发起判定，advisory 纪律）', async () => {
    const { service } = buildDeps();

    const res = await service.judgeAcceptance({ acceptanceId: 'acc1' });

    expect(res.items).toHaveLength(1);
    expect(res.items[0]).toMatchObject({
      criteriaId: 'cr1',
      probability: null,
      confidence: null,
      cached: false,
    });
    expect(res.model).toBeUndefined();
  });

  it('指纹命中的存量缓存继续可读（cached=true，概率原样返回）', async () => {
    // 指纹算法 = sha1(criteriaId:revision:status:content:证据签名)
    const fingerprint = createHash('sha1')
      .update('cr1:1:pending:用户可以登录:ci_result')
      .digest('hex');
    const criteria = [
      buildCriteria({
        metadata: {
          acceptanceProbability: {
            fingerprint,
            probability: 80,
            confidence: 0.88,
            model: 'jev-1.13-free',
            judgedAt: '2026-01-01T00:00:00.000Z',
          },
        },
      }),
    ];
    const { service, updates } = buildDeps({ criteria });

    const res = await service.judgeAcceptance({ acceptanceId: 'acc1' });

    expect(res.items[0]).toMatchObject({
      criteriaId: 'cr1',
      probability: 80,
      confidence: 0.88,
      cached: true,
      model: 'jev-1.13-free',
    });
    // 只读缓存：不再回写 metadata
    expect(updates).toHaveLength(0);
  });

  it('criteriaIds 过滤仍生效（只读取请求的子集）', async () => {
    const criteria = [
      buildCriteria({ id: 'cr1' }),
      buildCriteria({ id: 'cr2' }),
    ];
    const { service, prisma } = buildDeps({ criteria });

    await service.judgeAcceptance({
      acceptanceId: 'acc1',
      criteriaIds: ['cr2'],
    });

    expect(prisma.acceptanceCriteria.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { acceptanceId: 'acc1', id: { in: ['cr2'] } },
      }),
    );
    expect(prisma.acceptanceCriteria.findMany).toHaveBeenCalledTimes(1);
  });
});
