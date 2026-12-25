/**
 * LupiChartDialog - 图表精读全屏弹窗（图表双引擎·Lupi 层，CAP-C-06 切片 2026-09-30）
 *
 * 外壳 = ui/dialog size="full"（焦点陷阱/Esc/滚动锁由 base-ui 提供）；
 * 图区 = iframe srcDoc 注入参数化 lieflat 模板（模板自带纸面观感/结论标题/编码副标题/
 * 来源行四件套，不随应用主题切换）；数据契约占位符（模板内注释槽）注入 JSON 由
 * buildLupiSrcDoc 替换。「导出报告」仅预留（disabled，功能后续按 C 线立项）。
 */
import { useMemo } from 'react';
import { Button } from '@/components/aui/button';
import { Badge } from '@/components/aui/badge';
import {
 Dialog,
} from '@/components/aui/dialog';
import { useTranslation } from '@/hooks/useTranslation';
import healthHairlineHtml from './lupi/health-hairline.html?raw';
import deliveryPairedRungsHtml from './lupi/delivery-paired-rungs.html?raw';

export type LupiChartKind = 'health' | 'delivery';

export interface LupiHairlinePayload {
  title: string;
  sub: string;
  src: string;
  /** 值域上限（健康分 100），缺省 100 */
  max?: number;
  points: Array<{ label: string; value: number }>;
}

export interface LupiPairedRungsPayload {
  title: string;
  sub: string;
  src: string;
  items: Array<{ label: string; done: number; created: number }>;
}

export type LupiPayload = LupiHairlinePayload | LupiPairedRungsPayload;

const TEMPLATES: Record<LupiChartKind, string> = {
  health: healthHairlineHtml,
  delivery: deliveryPairedRungsHtml,
};

/** 模板数据注入：替换占位为 JSON 字面量（模板侧空值回落演示数据） */
export function buildLupiSrcDoc(kind: LupiChartKind, payload: LupiPayload): string {
  return TEMPLATES[kind].replace('/*__CHART_DATA__*/null', JSON.stringify(payload));
}

export function LupiChartDialog({
  kind,
  payload,
  open,
  onClose,
}: {
  kind: LupiChartKind;
  payload: LupiPayload;
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const srcDoc = useMemo(() => buildLupiSrcDoc(kind, payload), [kind, payload]);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => !next && onClose()}
      width="92vw"
      closeLabel={t('common.close', '关闭')}
      title={
        <span className="flex items-center justify-between gap-3">
          {t('dashboard.panel.lupiTitle')}
          <Badge tone="neutral">{t('dashboard.panel.lupiSource')}</Badge>
        </span>
      }
      footer={
        <>
          <p className="text-xs text-muted-foreground">{t('dashboard.panel.lupiReplayHint')}</p>
          <Button variant="secondary" size="sm" disabled title={t('dashboard.panel.lupiComingSoon')}>
            {t('dashboard.panel.lupiExport')}
          </Button>
        </>
      }
    >
        <div className="min-h-0">
          {/* 迁移注记：旧 size="full" 全屏 → aui width=92vw；iframe 高度改 70vh（aui body 自滚动） */}
          <iframe
            title={t('dashboard.panel.lupiTitle')}
            srcDoc={srcDoc}
            sandbox="allow-scripts"
            className="h-[70vh] w-full rounded-xl bg-card ring-1 ring-border/50"
          />
        </div>
    </Dialog>
  );
}
