import { FavoriteToggle } from '@/shared/components/favorite-toggle';
import { FolderOpen } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { TagManager } from '@/modules/core-config/components/tag-manager';
import { StatusManager } from '@/modules/core-config/components/status-manager';
import { RoleManager } from '@/modules/core-config/components/role-manager';
import { TemplateManager } from '@/modules/core-config/components/template-manager';
import { StorageSettings } from '@/modules/settings/components/storage-settings';

/**
 * 工作区配置类子页：复用 core-config 的 Manager 组件（Manager 自带外壳，批 12 不动）。
 * 存储子页批 12 affectui 化：PageShell/SettingsHeader 退役 → 屏版式页头自绘。
 */

export function LabelsSettingsSection() {
  return <TagManager />;
}

export function StatusesSettingsSection() {
  return <StatusManager />;
}

export function RolesSettingsSection() {
  return <RoleManager />;
}

export function TemplatesSettingsSection() {
  return <TemplateManager />;
}

export function StorageSettingsSection() {
  const { t } = useTranslation();
  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-6 py-8">
      {/* 页头（screens 安静形态） */}
      <header className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-1 flex size-6 shrink-0 items-center justify-center rounded-md bg-accent-yellow/10 text-accent-yellow">
            <FolderOpen className="size-4" />
          </span>
          <div className="min-w-0">
            <h1 className="text-2xl font-medium leading-normal text-foreground">
              {t('settings.storageSection')}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">{t('settings.storageDesc')}</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <FavoriteToggle label={t('settings.storageSection').trim()} />
        </div>
      </header>
      <StorageSettings />
    </div>
  );
}
