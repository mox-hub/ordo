import { NotFoundException } from '@nestjs/common';
import {
  AcceptanceCriteriaService,
  hasSufficientEvidence,
  isEvidenceCurrent,
  isVerifiableEvidence,
} from './acceptance-criteria.service';

/** CAP-B-01 验收标准版本化：修订即失效 + 证据 revision 快照 + 有效性判定 */

function buildPrisma() {
  const state = {
    criteria: null as Record<string, any> | null,
    updated: null as Record<string, any> | null,
    createdEvidences: [] as Array<Record<string, any>>,
  };

  const prisma = {
    acceptanceCriteria: {
      findUnique: vi.fn(async () => state.criteria),
      update: vi.fn(async ({ where, data }: any) => {
        state.updated = { ...state.criteria, id: where.id, ...data };
        return state.updated;
      }),
    },
    acceptanceEvidence: {
      create: vi.fn(async ({ data }: { data: Record<string, any> }) => {
        const row = { id: `ev-${state.createdEvidences.length + 1}`, ...data };
        state.createdEvidences.push(row);
        return row;
      }),
    },
  };

  return { prisma, state };
}

function makeCriteria(overrides: Record<string, unknown> = {}) {
  return {
    id: 'c1',
    acceptanceId: 'acc1',
    criteriaType: 'functional',
    category: null,
    content: '导出文件格式为 xlsx',
    source: 'manual',
    weight: 1,
    status: 'passed',
    severity: 'high',
    order: 0,
    revision: 1,
    revisedAt: null,
    passedAt: new Date('2026-09-01T00:00:00Z'),
    ...overrides,
  };
}

describe('AcceptanceCriteriaService.update 修订即失效（CAP-B-01）', () => {
  it('修改 content → revision+1、revisedAt 落时间、status 重置 pending、passedAt 清空', async () => {
    const { prisma, state } = buildPrisma();
    state.criteria = makeCriteria();
    const service = new AcceptanceCriteriaService(
      prisma as any,
      { setContext: vi.fn() } as any,
    );

    const updated = await service.update('c1', { content: '导出格式改为 csv' });

    expect(updated.revision).toBe(2);
    expect(updated.revisedAt).toBeInstanceOf(Date);
    expect(updated.status).toBe('pending');
    expect(updated.passedAt).toBeNull();
    expect(updated.content).toBe('导出格式改为 csv');
  });

  it('修改 content 时同请求携带 status → 修订失效优先，忽略状态直写且不落人工判定证据', async () => {
    const { prisma, state } = buildPrisma();
    state.criteria = makeCriteria();
    const service = new AcceptanceCriteriaService(
      prisma as any,
      { setContext: vi.fn() } as any,
    );

    const updated = await service.update('c1', {
      content: '修订后的标准',
      status: 'passed',
    });

    expect(updated.status).toBe('pending');
    expect(updated.revision).toBe(2);
    expect(state.createdEvidences).toHaveLength(0);
  });

  it('传入相同 content → 不触发修订（revision 不变）', async () => {
    const { prisma, state } = buildPrisma();
    state.criteria = makeCriteria();
    const service = new AcceptanceCriteriaService(
      prisma as any,
      { setContext: vi.fn() } as any,
    );

    const updated = await service.update('c1', {
      content: '导出文件格式为 xlsx',
    });

    expect(updated.revision).toBe(1);
    expect(updated.revisedAt).toBeNull();
  });

  it('仅改 severity/order 等元属性 → 不触发修订', async () => {
    const { prisma, state } = buildPrisma();
    state.criteria = makeCriteria();
    const service = new AcceptanceCriteriaService(
      prisma as any,
      { setContext: vi.fn() } as any,
    );

    const updated = await service.update('c1', {
      severity: 'critical',
      order: 5,
    });

    expect(updated.revision).toBe(1);
    expect(updated.revisedAt).toBeNull();
    expect(updated.severity).toBe('critical');
  });

  it('status=passed（无 content 修订）→ passedAt 落时间并自动落带版本快照的人工判定证据', async () => {
    const { prisma, state } = buildPrisma();
    state.criteria = makeCriteria({ status: 'pending', passedAt: null });
    const service = new AcceptanceCriteriaService(
      prisma as any,
      { setContext: vi.fn() } as any,
    );

    const updated = await service.update('c1', { status: 'passed' }, 'u1');

    expect(updated.revision).toBe(1);
    expect(updated.passedAt).toBeInstanceOf(Date);
    expect(state.createdEvidences).toHaveLength(1);
    expect(state.createdEvidences[0]).toMatchObject({
      criteriaId: 'c1',
      evidenceType: 'human_approval',
      submittedBy: 'u1',
      criteriaRevision: 1,
    });
  });

  it('标准不存在 → NotFoundException', async () => {
    const { prisma } = buildPrisma();
    const service = new AcceptanceCriteriaService(
      prisma as any,
      { setContext: vi.fn() } as any,
    );
    await expect(service.update('missing', { content: 'x' })).rejects.toThrow(
      NotFoundException,
    );
  });
});

describe('AcceptanceCriteriaService.addEvidence 证据版本快照（CAP-B-01）', () => {
  it('创建证据时快照当前标准 revision', async () => {
    const { prisma, state } = buildPrisma();
    state.criteria = makeCriteria({ revision: 3 });
    const service = new AcceptanceCriteriaService(
      prisma as any,
      { setContext: vi.fn() } as any,
    );

    await service.addEvidence(
      'c1',
      { evidenceType: 'test_result', content: '全量用例通过' },
      'u1',
    );

    expect(state.createdEvidences[0].criteriaRevision).toBe(3);
  });
});

describe('isEvidenceCurrent 有效性判定口径（CAP-B-01）', () => {
  it('存量证据无快照（null）按初版 1 处理：对 revision=1 有效，对 revision=2 待复核', () => {
    expect(isEvidenceCurrent({ criteriaRevision: null }, 1)).toBe(true);
    expect(isEvidenceCurrent({}, 1)).toBe(true);
    expect(isEvidenceCurrent({ criteriaRevision: null }, 2)).toBe(false);
  });

  it('快照与当前 revision 一致 → 有效；落后 → 待复核', () => {
    expect(isEvidenceCurrent({ criteriaRevision: 2 }, 2)).toBe(true);
    expect(isEvidenceCurrent({ criteriaRevision: 1 }, 2)).toBe(false);
  });
});

describe('证据充分性判定（CAP-B-01）', () => {
  it('可核验类型：机器产出直接可核验；附件类必须有 storageRef', () => {
    expect(isVerifiableEvidence({ evidenceType: 'ci_result' })).toBe(true);
    expect(isVerifiableEvidence({ evidenceType: 'test_result' })).toBe(true);
    expect(isVerifiableEvidence({ evidenceType: 'pr_review' })).toBe(true);
    expect(isVerifiableEvidence({ evidenceType: 'screenshot' })).toBe(false);
    expect(
      isVerifiableEvidence({
        evidenceType: 'screenshot',
        storageRef: 's3://shot.png',
      }),
    ).toBe(true);
    expect(
      isVerifiableEvidence({ evidenceType: 'log', storageRef: '   ' }),
    ).toBe(false);
    expect(isVerifiableEvidence({ evidenceType: 'human_approval' })).toBe(
      false,
    );
    expect(isVerifiableEvidence({ evidenceType: 'model_evaluation' })).toBe(
      false,
    );
  });

  it('critical/high：仅判定类证据不充分，需可核验当版证据', () => {
    const criteria = { severity: 'critical', revision: 1 };
    expect(
      hasSufficientEvidence(criteria, [
        { criteriaRevision: 1, evidenceType: 'human_approval' },
        { criteriaRevision: 1, evidenceType: 'model_evaluation' },
      ]),
    ).toBe(false);
    expect(
      hasSufficientEvidence(criteria, [
        { criteriaRevision: 1, evidenceType: 'human_approval' },
        { criteriaRevision: 1, evidenceType: 'test_result' },
      ]),
    ).toBe(true);
  });

  it('严格等级只认当版可核验证据：旧版 CI 结果不算充分', () => {
    expect(
      hasSufficientEvidence({ severity: 'high', revision: 2 }, [
        { criteriaRevision: 1, evidenceType: 'ci_result' },
      ]),
    ).toBe(false);
    expect(
      hasSufficientEvidence({ severity: 'high', revision: 2 }, [
        { criteriaRevision: 2, evidenceType: 'ci_result' },
      ]),
    ).toBe(true);
  });

  it('medium/low：当版任意证据即充分（人工判定可放行非关键标准）', () => {
    expect(
      hasSufficientEvidence({ severity: 'medium', revision: 1 }, [
        { criteriaRevision: 1, evidenceType: 'human_approval' },
      ]),
    ).toBe(true);
    expect(hasSufficientEvidence({ severity: 'low', revision: 1 }, [])).toBe(
      false,
    );
  });
});
