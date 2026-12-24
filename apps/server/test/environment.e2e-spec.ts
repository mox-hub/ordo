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

/**
 * 本地环境检测端点（ADR-023 修剪批补位，2026-12-24）。
 *
 * 基线由 environment-install.e2e-spec 顺带覆盖；AI CLI 探测与一键代装（CAP-A-30）
 * 随派发链退役后该套件整体删除，通用环境检查（node / git）在此独立承接。
 * 真实探测 PATH 上的 node 与 git（e2e 运行环境必装），不 spawn 任何 LLM。
 */
describe('Environment check (e2e)', () => {
  let app: INestApplication;
  let accessToken: string;
  let ws: IsolatedWorkspace;
  let wsHttp: WsRequest;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = await initTestApp(moduleFixture);

    ws = createIsolatedWorkspace('Environment e2e');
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

  it('GET /environment：仅返回 node / git 两项确定性探测事实', async () => {
    const res = await wsHttp
      .get('/_api/environment')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);
    const tools = res.body.data.tools as Array<{
      key: string;
      installed: boolean;
      version?: string | null;
      error?: string | null;
    }>;
    expect(tools.map((t) => t.key)).toEqual(['node', 'git']);
    for (const tool of tools) {
      expect(typeof tool.installed).toBe('boolean');
      expect(tool.installed).toBe(true);
      expect(typeof tool.version).toBe('string');
    }
    // AI CLI 探测键与代装白名单已随派发链退役，不得回潮
    expect(res.body.data).not.toHaveProperty('installableTools');
    expect(typeof res.body.data.checkedAt).toBe('string');
  });
});
