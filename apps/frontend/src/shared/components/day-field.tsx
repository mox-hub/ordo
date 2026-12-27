import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { DatePicker } from '@/components/aui/date-picker';
import { IconButton } from '@/components/aui/icon-button';

/** 业务日历日不经 UTC 转换。兼容后端返回的日历日加时间后缀。 */
export function parseCalendarDay(text: string | null | undefined): Date | null {
  const part = text?.split('T')[0];
  if (!part || !/^\d{4}-\d{2}-\d{2}$/.test(part)) return null;
  const date = new Date(part + 'T00:00:00');
  return formatCalendarDay(date) === part ? date : null;
}
export function formatCalendarDay(date: Date) {
  return [
    String(date.getFullYear()).padStart(4, '0'),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}
export function DayField({
  id,
  label,
  value,
  onChange,
  error,
  required,
  placeholder,
  clearLabel,
  compact,
}: {
  id?: string;
  label: string;
  value?: string | null;
  onChange: (next: string) => void;
  error?: string;
  required?: boolean;
  placeholder?: string;
  clearLabel?: string;
  compact?: boolean;
}) {
  const { t, i18n } = useTranslation();
  const selected = parseCalendarDay(value);
  return (
    <div className="flex min-w-0 items-start gap-1">
      <DatePicker
        id={id}
        locale={i18n?.resolvedLanguage ?? 'zh-CN'}
        size={compact ? 'sm' : 'md'}
        aria-label={label}
        value={selected}
        error={error}
        required={required}
        placeholder={placeholder || t('tablePilot.chooseDay')}
        onChange={(date) => onChange(formatCalendarDay(date))}
        className={compact ? undefined : 'min-w-0 flex-1'}
      />
      {selected && (
        <IconButton
          size="sm"
          label={clearLabel || t('tablePilot.clearDay', { field: label })}
          icon={<X size={14} />}
          onClick={() => onChange('')}
        />
      )}
    </div>
  );
}
