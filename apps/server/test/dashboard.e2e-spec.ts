import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../src/app.module';
import {
  createIsolatedWorkspace,
  initTestApp,
  wsRequest,
  type IsolatedWorkspace,
  type WsRequest,
} from './helpers/ws-app';

const OVERVIEW_SECTIONS = [
  'team',
  'ai',
  'cost',
  'delivery',
  'health',
  'risks',
  'trends',
] as const;

/**
 * 全局仪表盘端点（ADR-023 修剪批补位，2026-12-24）。
 *
 * `dashboard` 模块是保留页「全局仪表盘」（默认钉住标签页 /app/projects/dashboard）的
 * 唯一供血端点；基线由随 playbook 模块删除的 playbook.e2e-spec 顺带覆盖，模块恢复
 * 保留后在此独立承接。全派生聚合、不触 LLM：空工作区诚实为零，建一个项目 + 一张
 * 工单后交付 / 健康两段随之变化；档案健康 / 剧本健康两卡只读聚合遗留数据。
 */
describe('Dashboard overview (e2e)', () => {
  let app: INestApplication;
  let accessToken: string;
  let ws: IsolatedWorkspace;
  let wsHttp: WsRequest;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = await initTestApp(moduleFixture);

    ws = createIsolatedWorkspace('Dashboard e2e');
    wsHttp = wsRequest(app, ws.id);

    const loginRes = await wsHttp.post('/_api/auth/login').send({
      username: 'admin',
      password: 'password123',
    });
    accessToken = loginRes.body.data.accessToken;
  });

  afterAll(async () => {
    await app.close();
    await ws.cleanup();
  });

  const auth = () => ({ Authorization: `Bearer ${accessToken}` });

  it('空工作区：七段结构完整，交付 / AI 用量计数为零', async () => {
    const res = await wsHttp
      .get('/_api/dashboard/overview')
      .set(auth())
      .expect(200);
    const data = res.body.data;
    for (const section of OVERVIEW_SECTIONS) {
      expect(data[section], `overview 缺少 ${section} 段`).toBeDefined();
    }
    expect(data.delivery).toMatchObject({
      totalTasks: 0,
      activeTasks: 0,
      openBugs: 0,
    });
    expect(data.ai).toMatchObject({ conversations: 0, tokensUsed: 0 });
    expect(Array.isArray(data.health.projects)).toBe(true);
    expect(Array.isArray(data.risks.items)).toBe(true);
    expect(Array.isArray(data.trends.productivity)).toBe(true);
  });

  it('建项目与工单后：交付 / 健康两段随之反映', async () => {
    const project = await ws.db.project.create({
      data: {
        name: 'Dashboard e2e Project',
        type: 'team',
        visibility: 'internal',
        status: 'active',
        createdBy: 'e2e',
      },
    });
    await ws.db.issue.create({
      data: {
        title: 'e2e 仪表盘任务',
        status: 'todo',
        priority: 'high',
        type: 'task',
        projectId: project.id,
      },
    });

    const res = await wsHttp
      .get('/_api/dashboard/overview')
      .set(auth())
      .expect(200);
    const data = res.body.data;
    expect(data.delivery).toMatchObject({ totalTasks: 1, activeTasks: 1 });
    expect(data.delivery.byPriority).toContainEqual({
      priority: 'high',
      count: 1,
    });
    expect(data.health.projects).toEqual([
      {
        id: project.id,
        name: project.name,
        score: expect.any(Number),
        status: expect.any(String),
      },
    ]);
  });

  it('档案健康 / 剧本健康：无遗留数据时为空且不报错', async () => {
    const profileHealth = await wsHttp
      .get('/_api/dashboard/profile-health')
      .set(auth())
      .expect(200);
    expect(Array.isArray(profileHealth.body.data.items)).toBe(true);
    expect(typeof profileHealth.body.data.generatedAt).toBe('string');

    const playbookHealth = await wsHttp
      .get('/_api/dashboard/playbook-health')
      .set(auth())
      .expect(200);
    expect(playbookHealth.body.data).toMatchObject({
      stages: expect.any(Array),
      mountedProjects: 0,
    });
  });

  it('未登录：401', async () => {
    await wsHttp.get('/_api/dashboard/overview').expect(401);
  });
});
