/**
 * 契约自动种生（project.created → ContractProjectSubscriber）的 e2e 同步助手。
 *
 * 背景：`POST /projects` 里的 `project.created` 是 fire-and-forget 事件——
 * message-bus 只 `emit` 不等待订阅器，订阅器随后异步 `resolveRoot` 再种生。
 * 若用例在它落定前登记工作区（repository/projectWorkspace），自动种生会抢在
 * 显式 `POST /contract/seed` 之前把三件套写进工作区：显式 seed 的 action 就会
 * 在 `created` 与 `skipped_unchanged/skipped_existing` 之间随调度顺序摇摆
 * （2026-11-27 夜航 e2e 实失败；contract-bindings-api 曾用 150ms sleep 临时绕过）。
 *
 * 做法：在 app 初始化后包一层 `ContractSeedService.seedProjectContractFiles`，
 * 捕获每个项目**首次**调用（即 project.created 自动种生）的 promise；用例在
 * 「登记工作区 / 显式 seed」前 `await settle(projectId)`，把该后台任务纳入测试
 * 时序。不 sleep、不重试、不放宽断言，也不改生产行为（订阅器仍不阻塞建项目）。
 */
import type { INestApplication } from '@nestjs/common';
import { vi } from 'vitest';
import {
  ContractSeedService,
  type SeedResult,
} from '../../src/modules/contract/contract-seed.service';

export interface ContractAutoSeedHarness {
  /** 等待指定项目的自动种生完成（含诚实跳过），返回种生结果 */
  settle(projectId: string): Promise<SeedResult>;
  /** 还原对 seed 服务的包装（afterAll 调用，避免影响同进程其它套件） */
  restore(): void;
}

const SETTLE_POLL_INTERVAL_MS = 5;
const SETTLE_MAX_ATTEMPTS = 400; // ≈2s 上限：订阅器未触发的真异常要显式报错

export function watchContractAutoSeed(
  app: INestApplication,
): ContractAutoSeedHarness {
  const service = app.get(ContractSeedService);
  const observed = new Map<string, Promise<SeedResult>>();
  const original = service.seedProjectContractFiles.bind(service);

  const spy = vi
    .spyOn(service, 'seedProjectContractFiles')
    .mockImplementation((projectId, options) => {
      const promise = original(projectId, options);
      // 首次调用 = project.created 自动种生；显式 seed 一律发生在 settle 之后
      if (!observed.has(projectId)) observed.set(projectId, promise);
      return promise;
    });

  return {
    async settle(projectId: string): Promise<SeedResult> {
      for (let i = 0; i < SETTLE_MAX_ATTEMPTS; i += 1) {
        const promise = observed.get(projectId);
        if (promise) return promise;
        await new Promise((resolve) =>
          setTimeout(resolve, SETTLE_POLL_INTERVAL_MS),
        );
      }
      throw new Error(
        `等待项目 ${projectId} 的契约自动种生超时：未观察到 project.created 订阅器调用`,
      );
    },
    restore(): void {
      spy.mockRestore();
    },
  };
}
