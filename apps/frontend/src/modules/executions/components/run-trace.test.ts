import { describe, expect, it } from 'vitest';
import { buildWaterfall } from './run-waterfall';
import { stepWindow } from './run-trace';
import type { ExecutionRunRecord, ExecutionStepRecord } from '../api/execution-api';

const iso = '2026-12-01T23:58:00Z';
const run: ExecutionRunRecord = {
  id: 'r',
  projectId: 'p',
  subjectType: 'human',
  subjectId: 'u',
  identitySource: 'internal',
  goal: '验证',
  status: 'failed',
  createdAt: iso,
  updatedAt: iso,
  totalCost: null,
};
const step: ExecutionStepRecord = {
  id: '1',
  sequence: 1,
  executionRunId: 'r',
  status: 'completed',
  stepType: 'tool_call',
};

describe('执行台账时间窗', () => {
  it('保留原始失败和重试，按跨日时间绘制，不补成本', () => {
    const { rows, from, to } = buildWaterfall([
      { ...run, startedAt: iso, terminatedAt: '2026-12-02T00:10:00Z' },
      {
        ...run,
        id: 'r2',
        status: 'completed',
        retryOfId: 'r',
        startedAt: '2026-12-02T00:11:00Z',
        completedAt: '2026-12-02T00:22:00Z',
      },
    ]);
    expect(to - from).toBe(24 * 60000);
    expect(rows[1].run.retryOfId).toBe(rows[0].run.id);
    expect(rows[0].run.totalCost).toBeNull();
  });
  it('缺真实起始时间时保留行，不以创建时间或当前时钟虚构时长', () => {
    const { rows } = buildWaterfall([run, { ...run, id: 'r2', startedAt: iso, status: 'in_progress' }]);
    expect(rows[0].start).toBeUndefined();
    expect(rows[1].end).toBeUndefined();
  });
  it('步骤按序号排列，服务端明确提供耗时才推导结束点', () => {
    const { range, rows } = stepWindow([
      { ...step, sequence: 2, id: '2', status: 'running', startedAt: iso },
      { ...step, startedAt: iso, duration: 1500 },
    ]);
    expect(rows.map((r) => r.timed)).toEqual([true, false]);
    expect(range).toBe(1500);
    expect(stepWindow([step]).range).toBeGreaterThan(0);
  });
});
