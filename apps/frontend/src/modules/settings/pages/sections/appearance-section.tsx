import { Button } from '@/components/aui/button';
import { TextField as Input } from '@/components/aui/text-field';
import { FavoriteToggle } from '@/shared/components/favorite-toggle';
import { useTheme } from '@/shared/theme/theme-context';
import { LanguageSwitcher } from '@/shared/components/language-switcher';
import {
  ALargeSmall,
  Languages,
  MonitorCog,
  Moon,
  Palette,
  Sun,
  Type,
  ZoomIn,
  type LucideIcon,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { Select } from '@/components/aui/select';

const SANS_FONT_PRESETS = ['Inter', 'Source Han Sans SC', 'Microsoft YaHei', 'PingFang SC'];
const MONO_FONT_PRESETS = ['JetBrains Mono', 'Cascadia Code', 'Consolas', 'Courier New'];

/** Local Font Access API（渐进增强：仅部分 Chromium 支持，宪法/方案批 2.5） */
interface LocalFontMetadata {
  family: string;
}

declare global {
  interface Window {
    queryLocalFonts?: () => Promise<LocalFontMetadata[]>;
  }
}

/** 单个字体槽位选择器：预置列表 + 系统字体（如可用）+ 手动输入实时预览 */
function FontPickerField({
  label,
  value,
  presets,
  onChange,
}: {
  label: string;
  value: string;
  presets: string[];
  onChange: (font: string) => void;
}) {
  const { t } = useTranslation();
  const [systemFonts, setSystemFonts] = useState<string[] | null>(null);
  const [systemUnavailable, setSystemUnavailable] = useState(false);
  const supportsLocalFonts = typeof window !== 'undefined' && typeof window.queryLocalFonts === 'function';

  const pickFromSystem = async () => {
    if (!window.queryLocalFonts) return;
    try {
      const fonts = await window.queryLocalFonts();
      setSystemFonts([...new Set(fonts.map((f) => f.family))].sort((a, b) => a.localeCompare(b)));
    } catch {
      setSystemUnavailable(true);
    }
  };

  const previewStyle = value.trim()
    ? { fontFamily: `"${value.trim().replace(/["']/g, '')}", Inter, sans-serif` }
    : undefined;

  return (
    <div className="rounded-lg border border-border p-4">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-foreground">{label}</p>
        {value && (
          <button type="button" onClick={() => onChange('')} className="text-xs text-muted-foreground hover:text-foreground">
            {t('settings.fontDefault')}
          </button>
        )}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {presets.map((font) => (
          <button
            key={font}
            type="button"
            onClick={() => onChange(font)}
            className={cn(
              'rounded-md border px-2.5 py-1 text-xs transition-colors',
              value === font
                ? 'border-ring bg-accent text-accent-foreground'
                : 'border-border text-muted-foreground hover:bg-accent hover:text-accent-foreground',
            )}
          >
            {font}
          </button>
        ))}
      </div>
      <div className="mt-3 flex items-center gap-2">
        <Input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={t('settings.fontCustomPlaceholder')}
          inputClassName="text-xs"
        />
        {supportsLocalFonts && (
          <Button variant="secondary" size="sm" className="h-8 shrink-0" onClick={pickFromSystem}>
            {t('settings.fontFromSystem')}
          </Button>
        )}
      </div>
      {systemFonts && (
        <div className="mt-2">
          <Select
            value=""
            onChange={(font) => onChange(font)}
            options={systemFonts.map((font) => ({ value: font, label: font }))}
            placeholder={t('settings.fontsCount', { count: systemFonts.length })}
            size="sm"
          />
        </div>
      )}
      {systemUnavailable && (
        <p className="mt-2 text-xs text-muted-foreground">{t('settings.fontFromSystemUnavailable')}</p>
      )}
      <div className="mt-3 rounded-md bg-muted/40 px-3 py-2">
        <p className="text-xs text-muted-foreground">{t('settings.fontPreview')}</p>
        <p className="mt-1 text-sm" style={previewStyle}>
          {t('settings.fontPreviewSample')}
        </p>
      </div>
    </div>
  );
}

/** 主题模式三档瓦片（semantic/theme-mode-card 屏版式重绘：图标 + 标签 + 描述，选中描边） */
const THEME_MODE_META: Record<'light' | 'dark' | 'system', { icon: LucideIcon }> = {
  light: { icon: Sun },
  dark: { icon: Moon },
  system: { icon: MonitorCog },
};

function ThemeModePicker({
  value,
  onChange,
  title,
  description,
  options,
}: {
  value: 'light' | 'dark' | 'system';
  onChange: (mode: 'light' | 'dark' | 'system') => void;
  title: string;
  description: string;
  options: Record<'light' | 'dark' | 'system', { label: string; desc: string }>;
}) {
  return (
    <section aria-label={title} className="rounded-xl border border-border bg-card">
      <div className="flex items-start justify-between gap-4 border-b border-border/60 px-5 py-4">
        <div className="flex min-w-0 items-center gap-2">
          <Palette className="size-4 shrink-0 text-accent-blue" />
          <h2 className="text-sm font-medium text-foreground">{title}</h2>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 px-5 py-4 sm:grid-cols-3">
        {(['light', 'dark', 'system'] as const).map((mode) => {
          const meta = THEME_MODE_META[mode];
          const Icon = meta.icon;
          const active = value === mode;
          return (
            <button
              key={mode}
              type="button"
              onClick={() => onChange(mode)}
              aria-pressed={active}
              className={cn(
                'flex flex-col items-start gap-1.5 rounded-lg border p-3 text-left transition-colors',
                active
                  ? 'border-accent-blue bg-accent-blue/5'
                  : 'border-border hover:border-ring hover:bg-accent/50',
              )}
            >
              <span
                className={cn(
                  'flex size-7 items-center justify-center rounded-md',
                  active ? 'bg-accent-blue/10 text-accent-blue' : 'bg-muted/60 text-muted-foreground',
                )}
              >
                <Icon className="size-4" />
              </span>
              <span className={cn('text-sm font-medium', active ? 'text-accent-blue' : 'text-foreground')}>
                {options[mode].label}
              </span>
              <span className="text-xs leading-normal text-muted-foreground">{options[mode].desc}</span>
            </button>
          );
        })}
      </div>
      <p className="sr-only">{description}</p>
    </section>
  );
}

/** 外观设置子页：主题模式 / 界面缩放 / 字体 / 字号 / 语言（批 12 affectui 化：scrubber 退役，导航由左侧栏承担） */
export function AppearanceSettingsSection() {
  const { t } = useTranslation();
  const { mode, setTheme, appearance, setAppearance } = useTheme();

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-6 py-8">
      {/* 页头（screens 安静形态） */}
      <header className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-1 flex size-6 shrink-0 items-center justify-center rounded-md bg-accent-purple/10 text-accent-purple">
            <Palette className="size-4" />
          </span>
          <div className="min-w-0">
            <h1 className="text-2xl font-medium leading-normal text-foreground">
              {t('settings.appearance')}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">{t('settings.appearanceDesc')}</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <FavoriteToggle label={t('settings.appearance').trim()} />
        </div>
      </header>

      {/* 主题模式：三档（日间 / 夜间 / 跟随系统） */}
      <ThemeModePicker
        value={mode}
        onChange={setTheme}
        title={t('settings.themeMode')}
        description={t('settings.appearanceDesc')}
        options={{
          light: { label: t('settings.lightMode'), desc: t('settings.lightModeDesc') },
          dark: { label: t('settings.darkMode'), desc: t('settings.darkModeDesc') },
          system: { label: t('settings.systemMode'), desc: t('settings.systemModeDesc') },
        }}
      />

      {/* 界面缩放 */}
      <section
        id="appearance-zoom"
        aria-label={t('settings.interfaceZoom')}
        className="rounded-xl border border-border bg-card"
      >
        <div className="flex items-start justify-between gap-4 border-b border-border/60 px-5 py-4">
          <div className="flex min-w-0 items-center gap-2">
            <ZoomIn className="size-4 shrink-0 text-accent-green" />
            <h2 className="text-sm font-medium text-foreground">{t('settings.interfaceZoom')}</h2>
          </div>
          <p className="min-w-0 text-xs text-muted-foreground">{t('settings.interfaceZoomDesc')}</p>
        </div>
        <div className="px-5 py-4">
          <div className="flex items-center gap-3">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setAppearance({ zoom: Math.max(50, appearance.zoom - 10) })}
              disabled={appearance.zoom <= 50}
            >
              <span className="text-lg">−</span>
            </Button>
            <input
              type="range"
              min="50"
              max="200"
              step="10"
              value={appearance.zoom}
              onChange={(e) => setAppearance({ zoom: Number(e.target.value) })}
              className="flex-1 accent-accent-blue"
            />
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setAppearance({ zoom: Math.min(200, appearance.zoom + 10) })}
              disabled={appearance.zoom >= 200}
            >
              <span className="text-lg">+</span>
            </Button>
            <span className="w-12 text-right font-mono text-sm text-muted-foreground">
              {appearance.zoom}%
            </span>
          </div>
        </div>
      </section>

      {/* 字体选择（批 2.5：--font-user-* 变量，字体只管 family，字号缩放走独立机制） */}
      <section
        id="appearance-fonts"
        aria-label={t('settings.appearanceFonts')}
        className="rounded-xl border border-border bg-card"
      >
        <div className="flex items-start justify-between gap-4 border-b border-border/60 px-5 py-4">
          <div className="flex min-w-0 items-center gap-2">
            <Type className="size-4 shrink-0 text-accent-purple" />
            <h2 className="text-sm font-medium text-foreground">{t('settings.appearanceFonts')}</h2>
          </div>
          <p className="min-w-0 text-xs text-muted-foreground">{t('settings.appearanceFontsDesc')}</p>
        </div>
        <div className="px-5 py-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <FontPickerField
              label={t('settings.fontUserSans')}
              value={appearance.userSansFont}
              presets={SANS_FONT_PRESETS}
              onChange={(font) => setAppearance({ userSansFont: font })}
            />
            <FontPickerField
              label={t('settings.fontUserMono')}
              value={appearance.userMonoFont}
              presets={MONO_FONT_PRESETS}
              onChange={(font) => setAppearance({ userMonoFont: font })}
            />
          </div>
        </div>
      </section>

      {/* 字号调整 */}
      <section
        id="appearance-fontsize"
        aria-label={t('settings.fontSize')}
        className="rounded-xl border border-border bg-card"
      >
        <div className="flex items-start justify-between gap-4 border-b border-border/60 px-5 py-4">
          <div className="flex min-w-0 items-center gap-2">
            <ALargeSmall className="size-4 shrink-0 text-accent-yellow" />
            <h2 className="text-sm font-medium text-foreground">{t('settings.fontSize')}</h2>
          </div>
          <p className="min-w-0 text-xs text-muted-foreground">{t('settings.fontSizeDesc')}</p>
        </div>
        <div className="px-5 py-4">
          <div className="flex items-center justify-between rounded-lg border border-border p-4">
            <button
              type="button"
              onClick={() => setAppearance({ fontSize: 'small' })}
              className={cn(
                'flex-1 text-center',
                appearance.fontSize === 'small'
                  ? 'text-accent-blue font-medium'
                  : 'text-muted-foreground',
              )}
            >
              <p className="text-sm">{t('settings.fontSizeSmall')}</p>
            </button>
            <div className={`mx-4 flex-1 text-center ${appearance.fontSize === 'medium' ? 'text-accent-blue font-medium' : 'text-muted-foreground'}`}>
              <p className="text-base">{t('settings.fontSizeMedium')}</p>
            </div>
            <button
              type="button"
              onClick={() => setAppearance({ fontSize: 'large' })}
              className={cn(
                'flex-1 text-center',
                appearance.fontSize === 'large'
                  ? 'text-accent-blue font-medium'
                  : 'text-muted-foreground',
              )}
            >
              <p className="text-lg">{t('settings.fontSizeLarge')}</p>
            </button>
          </div>
        </div>
      </section>

      {/* 语言设置 */}
      <section
        id="appearance-language"
        aria-label={t('settings.language.title')}
        className="rounded-xl border border-border bg-card"
      >
        <div className="flex items-start justify-between gap-4 border-b border-border/60 px-5 py-4">
          <div className="flex min-w-0 items-center gap-2">
            <Languages className="size-4 shrink-0 text-accent-blue" />
            <h2 className="text-sm font-medium text-foreground">{t('settings.language.title')}</h2>
          </div>
          <p className="min-w-0 text-xs text-muted-foreground">{t('settings.language.description')}</p>
        </div>
        <div className="px-5 py-4">
          <LanguageSwitcher />
        </div>
      </section>
    </div>
  );
}
