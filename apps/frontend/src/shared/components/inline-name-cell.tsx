import { useRef, useState, type ReactNode } from 'react';
import { Check, Pencil, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { IconButton } from '@/components/aui/icon-button';
import { TextField } from '@/components/aui/text-field';

type InlineNameCellProps = {
  value: string;
  label: string;
  children: ReactNode;
  onSave: (next: string) => Promise<unknown>;
};

/** 名称只在显式保存后写入，列表刷新不得覆盖正在输入的草稿。 */
export function InlineNameCell({ value, label, children, onSave }: InlineNameCellProps) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const initial = useRef(value);
  const saving = useRef(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const stale = draft !== null && initial.current !== value;
  const close = () => {
    setDraft(null);
    setError('');
    requestAnimationFrame(() => trigger.current?.focus());
  };
  const save = async () => {
    if (draft === null || stale || saving.current) return;
    const next = draft.trim();
    if (!next) {
      setError(t('tablePilot.nameMissing', { field: label }));
      input.current?.focus();
      return;
    }
    if (next === value) return close();
    saving.current = true;
    setBusy(true);
    try {
      await onSave(next);
      close();
    } catch (cause) {
      setError(cause instanceof Error && cause.message ? cause.message : t('tablePilot.saveError'));
      requestAnimationFrame(() => input.current?.focus());
    } finally {
      saving.current = false;
      setBusy(false);
    }
  };
  const title = t('tablePilot.editName', { field: label });
  if (draft === null)
    return (
      <div className="o-dtc__name">
        {children}
        <IconButton
          ref={trigger}
          size="sm"
          icon={<Pencil size={13} />}
          label={title}
          onClick={(event) => {
            event.stopPropagation();
            initial.current = value;
            setDraft(value);
          }}
        />
      </div>
    );
  return (
    <div
      className="o-dtc__editing"
      aria-busy={busy}
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229 || event.repeat) return;
        if (event.key === 'Escape' && !busy) {
          event.preventDefault();
          close();
        }
      }}
    >
      <TextField
        size="sm"
        value={draft}
        autoFocus
        ref={input}
        aria-label={title}
        disabled={busy}
        error={stale ? t('tablePilot.nameStale') : error || undefined}
        onFocus={(event) => event.target.select()}
        onChange={(event) => {
          setError('');
          setDraft(event.target.value);
        }}
        onKeyDown={(event) => {
          if (
            event.key === 'Enter' &&
            !event.nativeEvent.isComposing &&
            event.nativeEvent.keyCode !== 229
          ) {
            event.preventDefault();
            if (!event.repeat) void save();
          }
        }}
      />
      <IconButton
        size="sm"
        icon={<Check size={14} />}
        label={t('tablePilot.saveName', { field: label })}
        disabled={busy || stale}
        onClick={() => void save()}
      />
      <IconButton
        size="sm"
        icon={<X size={14} />}
        label={t('common.cancel')}
        disabled={busy}
        onClick={close}
      />
    </div>
  );
}
