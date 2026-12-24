/**
 * @ordo/shared —— Ordo 框架无关共享层
 * ADR-023：CLI 适配器（src/cli）与守护进程运行时协议（src/runtime/protocol）
 * 已随派发链退役删除；保留 HTTP 客户端/信封、领域事件、配置与 ordo-ref。
 */

export * from './errors';
export * from './ordo-ref';
export * from './config/store';
export * from './events/domain-events';
export * from './http/ordo-client';
export * from './http/envelope';
