/**
 * @file 设置页 · 关于区块
 * @description 产品信息（运行模式徽标/版本/外链）+ 桌面壳偏好卡收编（自动更新/
 *              关窗行为/诊断导出，ADR-015 补记 4 自 runtime 页迁入）。web 模式下
 *              桌面偏好卡内部自渲染 null，产品卡始终可见。
 *              web 模式不显示版本号：发版主版本随 desktop 包 bump（0.7.x），
 *              frontend/server 包版本（0.6.2）落后于发版，展示会误导。
 *              批 12 affectui 化：PageShell/SettingsHeader/SettingsSectionCard
 *              退役，版式 = settings-* 屏「标题+副题 + 行卡」自绘（IA/data-ai 不变）。
 */
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ExternalLink, Info, Package } from 'lucide-react';
import {
  invoke,
  isDesktopShellAvailable,
  type DesktopAppInfo,
} from '@/shared/types/electron-api';
import { DesktopPreferencesCard } from '@/modules/desktop';
import { FavoriteToggle } from '@/shared/components/favorite-toggle';
import { Badge } from '@/components/aui/badge';
import { buttonCss } from '@/components/aui/button';

const RELEASES_URL = 'https://github.com/mox-hub/ordo/releases';
const REPO_URL = 'https://github.com/mox-hub/ordo';

export function AboutSection() {
  const { t } = useTranslation();
  const isDesktop = isDesktopShellAvailable();
  const [appVersion, setAppVersion] = useState<string | null>(null);

  useEffect(() => {
    if (!isDesktop) {
      return;
    }
    void invoke<DesktopAppInfo>('get_app_info')
      .then((info) => setAppVersion(info.version))
      .catch(() => undefined);
  }, [isDesktop]);

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-6 py-8" data-ai-page="settings.about">
      {/* 页头（screens 安静形态：标题 + 副题 + 收藏槽） */}
      <header className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-1 flex size-6 shrink-0 items-center justify-center rounded-md bg-accent-blue/10 text-accent-blue">
            <Info className="size-4" />
          </span>
          <div className="min-w-0">
            <h1 className="text-2xl font-medium leading-normal text-foreground">
              {t('settings.aboutTitle')}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">{t('settings.aboutDesc')}</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <FavoriteToggle label={t('settings.aboutTitle').trim()} />
        </div>
      </header>

      {/* 产品卡（行卡：左侧产品名+版本，右侧运行模式徽标） */}
      <section
        id="about-product"
        aria-label={t('settings.aboutProductTitle')}
        className="rounded-xl border border-border bg-card"
      >
        <div className="flex items-start justify-between gap-4 border-b border-border/60 px-5 py-4">
          <div className="flex min-w-0 items-center gap-2">
            <Package className="size-4 shrink-0 text-accent-blue" />
            <h2 className="text-sm font-medium text-foreground">{t('settings.aboutProductTitle')}</h2>
          </div>
          <p className="min-w-0 text-xs text-muted-foreground">{t('settings.aboutProductDesc')}</p>
        </div>
        <div className="space-y-3 px-5 py-4">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-medium">Ordo</p>
              <p className="text-xs text-content-text-muted">
                {appVersion
                  ? t('settings.aboutVersionLine', { version: appVersion })
                  : t('settings.aboutVersionFallback')}
              </p>
            </div>
            <Badge tone="neutral" className="text-xs">
              {isDesktop ? t('settings.aboutModeDesktop') : t('settings.aboutModeWeb')}
            </Badge>
          </div>
          <div className="flex flex-wrap gap-2">
            {/* aui Button 无 render prop：外链改真 <a> 挂 aui 按钮类（本节无其他 Button 渲染，
                显式注入按钮样式），保留 href/中键/读屏链接语义，测试按 href 断言 */}
            <style href="ui-buttonc" precedence="default">{buttonCss}</style>
            <a className="ui-buttonc" data-variant="secondary" data-size="sm" href={RELEASES_URL} target="_blank" rel="noreferrer">
              <ExternalLink className="mr-1 size-3.5" />
              {t('settings.aboutReleases')}
            </a>
            <a className="ui-buttonc" data-variant="secondary" data-size="sm" href={REPO_URL} target="_blank" rel="noreferrer">
              <ExternalLink className="mr-1 size-3.5" />
              {t('settings.aboutRepository')}
            </a>
          </div>
        </div>
      </section>

      {/* 桌面模式：自动更新（版本对照/进度/更新日志）+ 关窗行为 + 诊断导出（web 模式自渲染 null） */}
      <DesktopPreferencesCard />
    </div>
  );
}
