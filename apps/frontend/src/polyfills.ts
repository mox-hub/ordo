// 浏览器端 Node 全局 polyfill。
// 历史动因：gray-matter（文档 frontmatter 解析/序列化）内部使用裸 Buffer 全局，浏览器环境
// 没有 Buffer，曾让文档编辑页「保存」在 mergeFrontmatter 处同步抛 ReferenceError。
// 文档模块与 gray-matter 已随 ADR-023 退役（2026-12-22），当前已知的直接动因消失；
// 本垫片暂留作浏览器端 Buffer 兜底——确认其余依赖无裸 Buffer 依赖后可连同 `buffer` 包一并摘除。
// 必须在应用入口最先引入。
import { Buffer as BufferPolyfill } from 'buffer';

if (typeof globalThis.Buffer === 'undefined') {
  (globalThis as unknown as { Buffer: typeof BufferPolyfill }).Buffer =
    BufferPolyfill;
}

export {};
