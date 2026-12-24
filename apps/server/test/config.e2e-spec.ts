import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import type { Response } from 'supertest';
import { AppModule } from '../src/app.module';
import {
  createIsolatedWorkspace,
  initTestApp,
  wsRequest,
  type IsolatedWorkspace,
  type WsRequest,
} from './helpers/ws-app';

describe('Config (e2e)', () => {
  let app: INestApplication;
  let accessToken: string;
  let ws: IsolatedWorkspace;
  let wsHttp: WsRequest;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = await initTestApp(moduleFixture);

    ws = createIsolatedWorkspace('Config e2e');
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

  describe('PUT /_api/config', () => {
    it('should set global config values', () => {
      return wsHttp
        .put('/_api/config')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          scope: 'global',
          config: { 'e2e.testKey': 'e2e-value', 'e2e.answer': 42 },
        })
        .expect(200);
    });
  });

  describe('GET /_api/config', () => {
    it('should read back global config values', () => {
      return wsHttp
        .get('/_api/config?scope=global')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200)
        .expect((res: Response) => {
          expect(res.body.data).toBeTruthy();
          expect(JSON.stringify(res.body.data)).toContain('e2e.testKey');
          expect(JSON.stringify(res.body.data)).toContain('e2e-value');
        });
    });
  });

  describe('DELETE /_api/config', () => {
    it('should delete config keys', () => {
      return wsHttp
        .delete('/_api/config')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ scope: 'global', keys: ['e2e.testKey', 'e2e.answer'] })
        .expect(200)
        .expect((_res: Response) => {
          return wsHttp
            .get('/_api/config?scope=global')
            .set('Authorization', `Bearer ${accessToken}`)
            .expect(200)
            .expect((after: Response) => {
              expect(JSON.stringify(after.body.data)).not.toContain(
                'e2e.testKey',
              );
            });
        });
    });
  });

  // 本地存储配置端点自 document 模块迁入 config 模块（ADR-023），
  // URL/方法/形状保持不变——前端设置页「存储」分区零改动（CAP 锚点）
  describe('GET /_api/documents/storage/config（迁移后宿主 config 模块）', () => {
    it('返回存储配置默认值（含六个字段）', () => {
      return wsHttp
        .get('/_api/documents/storage/config')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200)
        .expect((res: Response) => {
          expect(res.body.data).toMatchObject({
            basePath: expect.any(String),
            autoSync: expect.any(Boolean),
            syncOnUpdate: expect.any(Boolean),
            fileExtension: 'md',
            defaultSubfolder: '',
            forceFileSync: expect.any(Boolean),
          });
        });
    });

    it('PUT 更新并读回；GET default-path / files 路由可达', async () => {
      const updated = await wsHttp
        .put('/_api/documents/storage/config')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ autoSync: true, defaultSubfolder: 'e2e-storage' })
        .expect(200)
        .expect((res: Response) => {
          expect(res.body.data).toMatchObject({
            autoSync: true,
            defaultSubfolder: 'e2e-storage',
          });
        });
      expect(updated.body.data.basePath.length).toBeGreaterThan(0);

      await wsHttp
        .get('/_api/documents/storage/default-path')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200)
        .expect((res: Response) => {
          expect(typeof res.body.data.path).toBe('string');
        });

      await wsHttp
        .get('/_api/documents/storage/files')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200)
        .expect((res: Response) => {
          expect(Array.isArray(res.body.data)).toBe(true);
        });

      // 还原默认，避免影响其他用例
      await wsHttp
        .put('/_api/documents/storage/config')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ autoSync: false, defaultSubfolder: '' })
        .expect(200);
    });
  });
});
