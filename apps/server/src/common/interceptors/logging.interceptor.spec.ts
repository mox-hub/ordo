import { ExecutionContext } from '@nestjs/common';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { LoggingInterceptor } from './logging.interceptor';

type MockLogger = {
  log: ReturnType<typeof vi.fn>;
  debug: ReturnType<typeof vi.fn>;
  error: ReturnType<typeof vi.fn>;
  setContext: ReturnType<typeof vi.fn>;
};

function buildLogger(): MockLogger {
  return {
    log: vi.fn(),
    debug: vi.fn(),
    error: vi.fn(),
    setContext: vi.fn(),
  };
}

function runInterceptor(
  logger: MockLogger,
  url: string,
  responseData: unknown,
) {
  const interceptor = new LoggingInterceptor(logger as never);
  const request = {
    method: 'GET',
    url,
    ip: '127.0.0.1',
    query: { limit: '50' },
    get: () => 'jest-agent',
  };
  const response = { statusCode: 200 };
  const context = {
    getType: () => 'http',
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: () => response,
    }),
  } as unknown as ExecutionContext;

  interceptor
    .intercept(context, { handle: () => of(responseData) } as never)
    .subscribe();
}

describe('LoggingInterceptor', () => {
  it('should be defined', () => {
    const interceptor = new LoggingInterceptor(buildLogger() as never);
    expect(interceptor).toBeDefined();
  });

  describe('静默路径降噪', () => {
    // 内置静默路径已随 ADR-023 清空（原唯一条目 /_api/runtime/dispatches 随派发链退役）；
    // 降噪机制改经 LOG_QUIET_PATHS 注入样本前缀验证：运行时读取，改动即时生效。
    const QUIET_PREFIX = '/_api/polls/summary';
    beforeEach(() => {
      process.env.LOG_QUIET_PATHS = QUIET_PREFIX;
    });
    afterEach(() => {
      delete process.env.LOG_QUIET_PATHS;
    });

    it('轮询端点请求/响应日志降为 debug，不打 info', () => {
      const logger = buildLogger();
      runInterceptor(logger, `${QUIET_PREFIX}?limit=50`, { data: [] });

      expect(logger.debug).toHaveBeenCalledTimes(2);
      expect(logger.log).not.toHaveBeenCalled();
    });

    it('前缀匹配覆盖子路径（子路径轻端点同样降噪）', () => {
      const logger = buildLogger();
      runInterceptor(logger, `${QUIET_PREFIX}/light`, {
        data: { active: false, pending: 0, running: 0 },
      });

      expect(logger.debug).toHaveBeenCalledTimes(2);
      expect(logger.log).not.toHaveBeenCalled();
    });

    it('LOG_QUIET_PATHS 逗号分隔可追加多个静默前缀', () => {
      process.env.LOG_QUIET_PATHS = `${QUIET_PREFIX},/_api/decisions/summary`;
      const logger = buildLogger();
      runInterceptor(logger, '/_api/decisions/summary?projectId=p1', {
        data: {},
      });

      expect(logger.debug).toHaveBeenCalledTimes(2);
      expect(logger.log).not.toHaveBeenCalled();
    });

    it('非静默路径保持 info 级别', () => {
      const logger = buildLogger();
      runInterceptor(logger, '/_api/issues', { data: [] });

      expect(logger.log).toHaveBeenCalledTimes(2);
      expect(logger.debug).not.toHaveBeenCalled();
    });
  });

  describe('sample 收紧', () => {
    it('list 形状 sample 中长字符串截断到 120 字符', () => {
      const logger = buildLogger();
      const longPrompt = 'x'.repeat(500);
      runInterceptor(logger, '/_api/issues', {
        data: [{ prompt: longPrompt }],
      });

      const responseCall = logger.log.mock.calls[1] as [
        string,
        { sample: Array<{ prompt: string }> },
      ];
      expect(responseCall[1].sample[0].prompt).toBe(`${'x'.repeat(120)}…`);
    });

    it('page 形状 sample 同样收紧', () => {
      const logger = buildLogger();
      const longText = 'y'.repeat(300);
      runInterceptor(logger, '/_api/issues/page', {
        items: [{ title: longText }],
        total: 1,
      });

      const responseCall = logger.log.mock.calls[1] as [
        string,
        { sample: Array<{ title: string }> },
      ];
      expect(responseCall[1].sample[0].title).toBe(`${'y'.repeat(120)}…`);
    });

    it('sample 中的敏感键仍脱敏', () => {
      const logger = buildLogger();
      runInterceptor(logger, '/_api/issues', {
        data: [{ token: 'secret-value', name: 'issue-1' }],
      });

      const responseCall = logger.log.mock.calls[1] as [
        string,
        { sample: Array<Record<string, string>> },
      ];
      expect(responseCall[1].sample[0].token).toBe('***');
      expect(responseCall[1].sample[0].name).toBe('issue-1');
    });
  });

  describe('错误路径', () => {
    it('静默路径出错仍用 error 级别（不降级吞掉故障）', () => {
      process.env.LOG_QUIET_PATHS = '/_api/polls/summary';
      try {
        const logger = buildLogger();
        const interceptor = new LoggingInterceptor(logger as never);
        const request = {
          method: 'GET',
          url: '/_api/polls/summary?limit=50',
          ip: '127.0.0.1',
          query: { limit: '50' },
          get: () => 'jest-agent',
        };
        const context = {
          getType: () => 'http',
          switchToHttp: () => ({
            getRequest: () => request,
            getResponse: () => ({ statusCode: 200 }),
          }),
        } as unknown as ExecutionContext;

        interceptor
          .intercept(context, {
            handle: () => throwError(() => new Error('boom')),
          } as never)
          .subscribe({
            error: () => undefined,
          });

        expect(logger.error).toHaveBeenCalledTimes(1);
        expect(logger.log).not.toHaveBeenCalled();
      } finally {
        delete process.env.LOG_QUIET_PATHS;
      }
    });
  });

  describe('WS 短路', () => {
    it('非 http 上下文（WS 消息）直接透传：不读 socket、不打日志、数据原样通过', () => {
      const logger = buildLogger();
      const interceptor = new LoggingInterceptor(logger as never);
      const socket = {}; // WS 上下文 request 是 socket，无 method/url/get
      const context = {
        getType: () => 'ws',
        switchToHttp: () => ({
          getRequest: () => socket,
          getResponse: () => socket,
        }),
      } as unknown as ExecutionContext;

      const received: unknown[] = [];
      interceptor
        .intercept(context, { handle: () => of('ws-payload') } as never)
        .subscribe((v) => received.push(v));

      expect(received).toEqual(['ws-payload']);
      expect(logger.log).not.toHaveBeenCalled();
      expect(logger.debug).not.toHaveBeenCalled();
      expect(logger.error).not.toHaveBeenCalled();
    });
  });
});
