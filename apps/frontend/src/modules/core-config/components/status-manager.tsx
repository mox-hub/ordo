import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Layers } from 'lucide-react';
import { FavoriteToggle } from '@/shared/components/favorite-toggle';
import { SegmentedControl } from '@/components/aui/segmented-control';
import { StatusFamilyPanel, type StatusFamily } from './status-family-panel';

/**
 * 设置·状态（CAP-P-02 增强 2026-10-01 真实化重做）：
 * 任务/项目两族切换 + StatusFamilyPanel 装配（分组列表/真实视觉/拖拽/流转配置）。
 * 新建入口在各分组头「+」（贴齐 Linear 形态，可指定目标分组）。
 * 批 14 affectui 化：PageShell/SettingsHeader 退役 → 屏版式页头自绘（批 12 版式）。
 */
export function StatusManager() {
  const { t } = useTranslation();
  const [family, setFamily] = useState<StatusFamily>('task');

  return (
    <div
      className="mx-auto w-full max-w-3xl space-y-6 px-6 py-8 bg-background text-foreground"
      data-ai-page="settings.statuses"
      data-ai-component="settings.statuses.shell"
      data-ai-role="page"
    >
      {/* 页头（screens 安静形态，批 12 版式自绘） */}
      <header className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-1 flex size-6 shrink-0 items-center justify-center rounded-md bg-accent-yellow/10 text-accent-yellow">
            <Layers className="size-4" />
          </span>
          <div className="min-w-0">
            <h1 className="text-2xl font-medium leading-normal text-foreground">
              {t('settings.statuses')}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">{t('settings.statusesDesc')}</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <FavoriteToggle label={String(t('settings.statuses')).trim()} />
        </div>
      </header>
      <div className="flex justify-center">
        <SegmentedControl
          variant="tray"
          value={family}
          onChange={(value) => setFamily(value as StatusFamily)}
          options={[
            { value: 'task', label: t('settings.typeTask') },
            { value: 'project', label: t('settings.typeProject') },
          ]}
        />
      </div>

      <StatusFamilyPanel family={family} withCounts withViewTasks />
    </div>
  );
}
