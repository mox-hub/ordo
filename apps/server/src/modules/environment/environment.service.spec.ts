/**
 * EnvironmentService 单测（ADR-023 退役 AI CLI 探测后代役重写）。
 *
 * 覆盖：node/git spawn `--version` 探测（成功/非零退出/spawn 抛错/超时）。
 * child_process 全 mock 防真拉进程（daemon-ops.service.spec 同解）。
 * 原 AI CLI detectAll 映射/整批降级/一键代装用例随 cli-provider 与
 * CAP-A-30 退役删除。
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EventEmitter } from 'events';

type SpawnBehavior = {
  code?: number;
  stdout?: string;
  stderr?: string;
  error?: Error;
  hang?: boolean;
};

const spawnMock = vi.fn();

vi.mock('child_process', () => ({
  spawn: (...args: unknown[]) => spawnMock(...(args as [])),
}));

import { EnvironmentService } from './environment.service';

/** 伪造 ChildProcess：stdout/stderr EventEmitter + close/error 异步派发 */
function mockSpawnWith(behavior: Record<string, SpawnBehavior>) {
  spawnMock.mockImplementation((command: string) => {
    const proc = new EventEmitter() as EventEmitter & {
      stdout: EventEmitter;
      stderr: EventEmitter;
      kill: ReturnType<typeof vi.fn>;
    };
    proc.stdout = new EventEmitter();
    proc.stderr = new EventEmitter();
    proc.kill = vi.fn();
    queueMicrotask(() => {
      const b = behavior[command] ?? { code: 0, stdout: '' };
      if (b.hang) return;
      if (b.error) {
        proc.emit('error', b.error);
        return;
      }
      if (b.stdout) proc.stdout.emit('data', Buffer.from(b.stdout));
      if (b.stderr) proc.stderr.emit('data', Buffer.from(b.stderr));
      proc.emit('close', b.code ?? 0);
    });
    return proc;
  });
}

beforeEach(() => {
  spawnMock.mockReset();
});

describe('EnvironmentService（本地基础环境检测）', () => {
  it('node/git 探测可用并透出版本', async () => {
    mockSpawnWith({
      node: { code: 0, stdout: 'v22.14.0\n' },
      git: { code: 0, stdout: 'git version 2.47.0' },
    });
    const service = new EnvironmentService();

    const report = await service.check();

    expect(report.tools).toHaveLength(2);
    expect(report.tools[0]).toEqual({
      key: 'node',
      installed: true,
      version: 'v22.14.0',
      error: null,
    });
    expect(report.tools[1]).toEqual({
      key: 'git',
      installed: true,
      version: 'git version 2.47.0',
      error: null,
    });
    expect(report.checkedAt).toBeTruthy();
  });

  it('命令非零退出（未安装/不可执行）→ installed=false 带 error', async () => {
    mockSpawnWith({
      node: { code: 0, stdout: 'v22.14.0' },
      git: { code: 1, stderr: 'git: command not found' },
    });
    const service = new EnvironmentService();

    const report = await service.check();

    const git = report.tools.find((tool) => tool.key === 'git');
    expect(git).toMatchObject({
      key: 'git',
      installed: false,
      version: null,
      error: 'git: command not found',
    });
  });

  it('spawn 抛错（ENOENT 等）→ installed=false，不炸整个端点', async () => {
    mockSpawnWith({
      node: { error: new Error('spawn node ENOENT') },
      git: { code: 0, stdout: 'git version 2.47.0' },
    });
    const service = new EnvironmentService();

    const report = await service.check();

    expect(report.tools.find((tool) => tool.key === 'node')).toMatchObject({
      installed: false,
      error: 'spawn node ENOENT',
    });
  });

  it('探测挂起 5s 超时：kill 并报 Detection timeout', async () => {
    vi.useFakeTimers();
    try {
      mockSpawnWith({
        node: { hang: true },
        git: { code: 0, stdout: 'git version 2.47.0' },
      });
      const service = new EnvironmentService();

      const pending = service.check();
      const assertion = expect(pending).resolves.toMatchObject({
        tools: [
          { key: 'node', installed: false, error: 'Detection timeout' },
          { key: 'git', installed: true },
        ],
      });
      await vi.advanceTimersByTimeAsync(5100);
      await assertion;
      expect(spawnMock).toHaveBeenCalled();
      const killed = (
        spawnMock.mock.results[0]?.value as { kill: ReturnType<typeof vi.fn> }
      ).kill;
      expect(killed).toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });
});
