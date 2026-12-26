/**
 * o-ai-verdict-badge —— AI 判定徽标（aui 自建件，D3 登记制）。
 *
 * 来源：affectui screens 视觉语言重排（批 7）——替代 semantic/ai-verdict-pill
 * （@mox-hub/patterns AiVerdictPill）在验收域的消费。合同保持：
 * - label 为判定文案（调用方按场景翻译）；confidence 0-1 内部按 A4 档位折算
 *   渲染（≥0.85 强 / ≥0.60 良 / ≥0.30 弱），有限值照常显示百分比，
 *   null/undefined = 无置信度（不渲染百分比）；
 * - 弱信号（<0.3 阈值档）显式标注 lowConfidence；tooltip 标注「AI 判定仅辅助参考」。
 * 视觉换 aui Badge（purple 淡底）+ title 提示。
 */
import { Badge } from '@/components/aui/badge';
import { Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';

/** 数值置信度 → 档位折算口径（与 @mox-hub/patterns CONFIDENCE_SIGNAL_THRESHOLDS 同源） */
const SIGNAL_THRESHOLDS = { strong: 0.85, fair: 0.6, weak: 0.3 } as const;

export interface OAiVerdictBadgeProps {
  /** 判定文案（调用方按场景翻译结论，如「AI 建议覆盖 90%」） */
  label: string;
  /** 置信度 0-1；null/undefined = 无置信度（不渲染百分比） */
  confidence?: number | null;
  /** tooltip：AI 判定仅辅助参考 */
  advisory?: string;
  /** 弱信号低置信标注 */
  lowConfidence?: string;
  className?: string;
}

export function OAiVerdictBadge({
  label,
  confidence,
  advisory = 'AI 判定仅辅助参考',
  lowConfidence = '低置信',
  className,
}: OAiVerdictBadgeProps) {
  const hasConfidence = typeof confidence === 'number' && Number.isFinite(confidence);
  const weak = hasConfidence && confidence < SIGNAL_THRESHOLDS.weak;
  return (
    <Badge
      tone="purple"
      className={cn('gap-1 py-0 text-3xs', className)}
      title={weak ? `${advisory} · ${lowConfidence}` : advisory}
    >
      <Sparkles className="size-2.5 shrink-0" />
      <span className="max-w-60 truncate">{label}</span>
      {hasConfidence && (
        <span className="tabular-nums opacity-80">{Math.round(confidence * 100)}%</span>
      )}
      {weak && <span className="opacity-80">· {lowConfidence}</span>}
    </Badge>
  );
}
