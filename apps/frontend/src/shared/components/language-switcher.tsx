/**
 * Language Switcher Component
 * Allows users to switch between supported languages at runtime
 */

import { Select } from '@/components/aui/select';
import { useTranslation } from '@/hooks/useTranslation';
import { SUPPORTED_LOCALES, LOCALE_LABELS, LOCALE_FLAGS } from '@/i18n/config';
import type { Locale } from '@/shared/types/i18n';
import { cn } from '@/lib/utils';

interface LanguageSwitcherProps {
  /** Callback when language changes */
  onChange?: (locale: Locale) => void;
  /** Current selected locale */
  value?: Locale;
  /** Show flag icons */
  showFlag?: boolean;
  /** Show full language name */
  showLabel?: boolean;
  /** Compact mode (icon only) */
  compact?: boolean;
  /** Custom className */
  className?: string;
}

/**
 * Language switcher with dropdown menu（aui Select 单组件：options 数组 + 受控 value）
 */
export function LanguageSwitcher({
  onChange,
  value,
  showFlag = true,
  showLabel = true,
  compact = false,
  className = '',
}: LanguageSwitcherProps) {
  const { i18n, changeLocale } = useTranslation();
  const currentLocale = (value || i18n.language || 'zh-CN') as Locale;

  const handleValueChange = async (newLocale: string) => {
    await changeLocale(newLocale as Locale);
    onChange?.(newLocale as Locale);
  };

  const options = SUPPORTED_LOCALES.map((locale) => ({
    value: locale,
    label: LOCALE_LABELS[locale],
    icon: showFlag ? <span aria-hidden="true">{LOCALE_FLAGS[locale]}</span> : undefined,
  }));

  if (compact) {
    return (
      <Select
        value={currentLocale}
        onChange={(v) => handleValueChange(v)}
        options={options}
        aria-label="切换语言"
        className={cn('w-fit', className)}
      />
    );
  }

  return (
    <Select
      value={currentLocale}
      onChange={(v) => handleValueChange(v)}
      options={options}
      aria-label="切换语言"
      className={cn('w-40', className)}
    />
  );
}

export default LanguageSwitcher;
