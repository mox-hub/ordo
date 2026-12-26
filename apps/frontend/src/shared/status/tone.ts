/**
 * tone.ts —— 视觉层 tone 词表（tone → class）
 *
 * 批 14（affectui 清偿退役）vendored：原实现 `components/ui/tone.ts`（再上层为
 * @mox-hub/ui tone.ts，2026-09-28 批 0b 抽取，纯重构、零视觉变更）——ui/ 目录随
 * affectui 重构收口退役，tone 词表作为**视觉层唯一真相**落 `shared/status/`，
 * 消费方向保持 §19.1 分层：业务状态 → `shared/status/status-visuals.ts`（① 业务层
 * 映射）→ 本文件（② 视觉层映射 tone → { text, dot, light, bg, border }）。
 *
 * E 类方案 §19.5「状态色唯一映射」的下层。全库有且仅有一条状态色链路：
 *
 *   业务状态（task.status / project.status / run.status …）
 *     │  ① 业务层映射（知道业务语义）
 *     ▼
 *   src/shared/status/status-visuals.ts   →  status ──► tone
 *     │
 *     │  ② 视觉层映射（只知道 tone，不知道业务）
 *     ▼
 *   src/shared/status/tone.ts             →  tone ──► { text, dot, light, bg, border }
 *     │
 *     ▼
 *   Badge / StatusIconFrame / 甘特条 / 看板卡 …
 *
 * 分层（§19.1）：本文件属**视觉工具层**，只依赖已注册的 `--color-*` token，
 * 不 import 任何 `modules/*`。消费方向只能是页面/组件 → 本文件，禁止反向。
 */

/** 五档语义 tone（§19.4 封闭词表：default / info / warning / success / danger） */
export type Tone = 'default' | 'info' | 'warning' | 'success' | 'danger';

/** tone 的五个视觉槽位 */
export interface ToneClass {
  /** 文字色（前景） */
  text: string;
  /** 色点 / 进度条填充（实心点） */
  dot: string;
  /** 浅底胶囊（浅底 + 配套文字色） */
  light: string;
  /** 实心 tone 底 */
  bg: string;
  /** tone 描边 */
  border: string;
}

/**
 * tone → class 唯一词表（§19.5 视觉层唯一真相源）。
 *
 * ⚠️ 修改本词表 = 全库状态视觉变更，须按 §11.2 走宪法修订，不得在页面上另写映射覆盖。
 */
export const TONE_CLASS: Record<Tone, ToneClass> = {
  default: {
    text: 'text-muted-foreground',
    dot: 'bg-muted-foreground',
    light: 'bg-muted/50 text-muted-foreground',
    bg: 'bg-muted',
    border: 'border-border',
  },
  info: {
    text: 'text-accent-blue',
    dot: 'bg-accent-blue',
    light: 'bg-accent-blue-light text-accent-blue',
    bg: 'bg-accent-blue',
    border: 'border-accent-blue/40',
  },
  warning: {
    text: 'text-accent-yellow',
    dot: 'bg-accent-yellow',
    light: 'bg-accent-yellow-light text-accent-yellow',
    bg: 'bg-accent-yellow',
    border: 'border-accent-yellow/50',
  },
  success: {
    text: 'text-accent-green',
    dot: 'bg-accent-green',
    light: 'bg-accent-green-light text-accent-green',
    bg: 'bg-accent-green',
    border: 'border-accent-green/40',
  },
  danger: {
    // 审计 P2-08：危险色统一到 --destructive（与 Badge destructive / 计数角标同源），
    // 不再让状态胶囊的 accent-red 与 Badge 的 destructive 同屏出现两套红。
    text: 'text-destructive',
    dot: 'bg-destructive',
    light: 'bg-destructive/10 text-destructive',
    bg: 'bg-destructive',
    border: 'border-destructive/40',
  },
};
