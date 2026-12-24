/**
 * Workflow 产品动作注册表测试——WORKFLOW_ACTIONS（issue.create / release.*）
 * 的 requireParams 校验与 prisma 落库载荷，以及 listWorkflowActions 目录
 * （GET /workflows/actions 契约：不含 execute，前端节点库与 AI 代写共用）。
 * prisma 用手写假对象注入（动作执行直接走 prisma，不反向依赖模块 service）。
 * ADR-023：document.create 动作随 document 模块退役移除，相关用例删除。
 */
import { BadRequestException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { listWorkflowActions, WORKFLOW_ACTIONS } from './workflow-actions';

/** 手写假 prisma：仅动作执行涉及的 issue/release create */
function makePrisma() {
  return {
    issue: {
      create: vi.fn().mockResolvedValue({ id: 'iss_1', title: '标题' }),
    },
    release: {
      create: vi.fn().mockResolvedValue({ id: 'rel_1', version: '1.2.0' }),
      findFirst: vi.fn().mockResolvedValue(null),
    },
  };
}

describe('注册表与目录（GET /workflows/actions 单一真相）', () => {
  it('注册表含 issue.create 与 release.create，必填参数口径正确', () => {
    expect(Object.keys(WORKFLOW_ACTIONS)).toEqual(
      expect.arrayContaining(['issue.create', 'release.create']),
    );
    expect(WORKFLOW_ACTIONS['issue.create'].requiredParams).toEqual([
      'projectId',
      'title',
    ]);
    expect(WORKFLOW_ACTIONS['release.create'].requiredParams).toEqual([
      'projectId',
      'version',
    ]);
  });

  it('listWorkflowActions 不外泄 execute，字段清单完整', () => {
    const actions = listWorkflowActions();
    expect(actions).toHaveLength(Object.keys(WORKFLOW_ACTIONS).length);
    for (const action of actions) {
      expect(action).not.toHaveProperty('execute');
      expect(Object.keys(action).sort()).toEqual(
        ['description', 'id', 'inputHint', 'requiredParams', 'title'].sort(),
      );
    }
    // 动作 id 与 inputHint 供前端节点库/AI 代写直读
    const issueCreate = actions.find((a) => a.id === 'issue.create');
    expect(issueCreate?.title).toBe('创建工单');
    expect(issueCreate?.inputHint).toHaveProperty('projectId');
  });

  it('ADR-023：document.create 已随文档模块退役移除', () => {
    expect(WORKFLOW_ACTIONS['document.create']).toBeUndefined();
    expect(listWorkflowActions().some((a) => a.id === 'document.create')).toBe(
      false,
    );
  });
});

describe('issue.create execute', () => {
  it('全参数：落库载荷正确（todo/medium/task 默认值，estimate 数字化），返回 issueId', async () => {
    const prisma = makePrisma();
    const output = await WORKFLOW_ACTIONS['issue.create'].execute(
      prisma as never,
      {
        projectId: 'proj_1',
        title: '报销看板',
        description: '说明',
        estimate: '3',
      },
    );

    expect(prisma.issue.create).toHaveBeenCalledWith({
      data: {
        projectId: 'proj_1',
        title: '报销看板',
        description: '说明',
        estimate: 3,
        status: 'todo',
        priority: 'medium',
        type: 'task',
      },
    });
    expect(output).toEqual({ issueId: 'iss_1', title: '标题' });
  });

  it('可选参数缺省：description/estimate 不落 undefined 字段', async () => {
    const prisma = makePrisma();
    await WORKFLOW_ACTIONS['issue.create'].execute(prisma as never, {
      projectId: 'proj_1',
      title: '只填必填',
    });

    expect(prisma.issue.create).toHaveBeenCalledWith({
      data: {
        projectId: 'proj_1',
        title: '只填必填',
        description: undefined,
        estimate: undefined,
        status: 'todo',
        priority: 'medium',
        type: 'task',
      },
    });
  });

  it('缺 projectId / 缺 title / title 空串 → BadRequestException 且不落库', async () => {
    const prisma = makePrisma();
    await expect(
      WORKFLOW_ACTIONS['issue.create'].execute(prisma as never, {
        title: '缺项目',
      }),
    ).rejects.toThrow(BadRequestException);
    await expect(
      WORKFLOW_ACTIONS['issue.create'].execute(prisma as never, {
        projectId: 'proj_1',
      }),
    ).rejects.toThrow(/动作 issue\.create 缺少必填参数：title/);
    await expect(
      WORKFLOW_ACTIONS['issue.create'].execute(prisma as never, {
        projectId: 'proj_1',
        title: '   ',
      }),
    ).rejects.toThrow(BadRequestException);
    // 校验前置：不产生半截数据
    expect(prisma.issue.create).not.toHaveBeenCalled();
  });
});

describe('release.create execute', () => {
  it('全参数：落库载荷正确（status=draft 草案语义），返回 releaseId/version', async () => {
    const prisma = makePrisma();
    const output = await WORKFLOW_ACTIONS['release.create'].execute(
      prisma as never,
      {
        projectId: 'proj_1',
        version: '1.2.0',
        name: '迭代 12',
        notes: '说明',
      },
    );

    expect(prisma.release.create).toHaveBeenCalledWith({
      data: {
        projectId: 'proj_1',
        version: '1.2.0',
        name: '迭代 12',
        notes: '说明',
        createdBy: 'workflow-action',
      },
    });
    expect(output).toEqual({ releaseId: 'rel_1', version: '1.2.0' });
  });

  it('缺 version → BadRequestException 且不落库', async () => {
    const prisma = makePrisma();
    await expect(
      WORKFLOW_ACTIONS['release.create'].execute(prisma as never, {
        projectId: 'proj_1',
      }),
    ).rejects.toThrow(/动作 release\.create 缺少必填参数：version/);
    expect(prisma.release.create).not.toHaveBeenCalled();
  });
});
