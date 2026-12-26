/**
 * ConfidenceBar 适配器（affectui 批 5B 换芯，2026-12-26）：旧 semantic/confidence-bar（主仓 i18n
 * 适配层 + patterns 实现）→ aui o-meters ConfidenceBar（o- 自建件，D3）。
 *
 * 本文件只负责把 react-i18next 文案注入 o-meters 的 labels，业务调用方 API 不变：
 * - advisory ← t('aiJudge.advisoryTooltip')、estimatedProbability ← t('aiJudge.estimatedProbability')；
 * - 其余 props（value/signal/label/hidePercent/labels/className）直传；档位换算、
 *   data-confidence / data-confidence-signal 契约在 o-meters 内承载。
 */
import { useTranslation } from 'react-i18next';
import { ConfidenceBar as OuiConfidenceBar, type ConfidenceBarProps } from '@/components/aui/o-meters';

export type { ConfidenceBarProps };

export function ConfidenceBar(props: ConfidenceBarProps) {
  const { t } = useTranslation();
  return (
    <OuiConfidenceBar
      {...props}
      labels={{
        advisory: t('aiJudge.advisoryTooltip'),
        estimatedProbability: t('aiJudge.estimatedProbability'),
        ...props.labels,
      }}
    />
  );
}
