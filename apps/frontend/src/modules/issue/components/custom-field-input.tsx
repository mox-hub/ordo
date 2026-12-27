import { NumberInput } from '@/components/aui/number-input';
import { DayField } from '@/shared/components/day-field';
/**
 * CustomFieldInput / CustomFieldsSection - 自定义字段动态渲染器（IssueType fieldSchema 适配引擎二期）
 *
 * - 按字段 type 渲染对应控件：text→TextField、textarea→TextArea、select→Select、
 *   multiselect→Checkbox 组、number→NumberInput、date→DayField
 * - label 必显示，required 加标记；值统一走 onChange(unknown)，空值以 null 表示
 * - 值格式化工具 formatCustomFieldValue 供只读展示复用
 */
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { TextField } from '@/components/aui/text-field';
import { TextArea } from '@/components/aui/text-area';
import { Select } from '@/components/aui/select';
import { Checkbox } from '@/components/aui/checkbox';
import type { FieldSchemaDef } from '@/modules/issue/api/issue-type-api';

/** 按字段定义渲染单个自定义字段控件（label + 控件） */
export function CustomFieldInput({
  field,
  value,
  onChange,
}: {
  field: FieldSchemaDef;
  value: unknown;
  onChange: (value: unknown) => void;
}) {
  const id = useId();

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-xs text-muted-foreground">
        {field.label}
        {field.required ? <span className="text-destructive">*</span> : null}
      </label>
      <FieldControl field={field} value={value} onChange={onChange} id={id} />
    </div>
  );
}

function FieldControl({
  field,
  value,
  onChange,
  id,
}: {
  field: FieldSchemaDef;
  value: unknown;
  onChange: (value: unknown) => void;
  id: string;
}) {
  const { t } = useTranslation();

  switch (field.type) {
    case 'textarea':
      return (
        <TextArea
          id={id}
          minRows={3}
          value={value == null ? '' : String(value)}
          onChange={(e) => onChange(e.target.value)}
        />
      );
    case 'select':
      return (
        <Select
          id={id}
          value={value == null || value === '' ? '' : String(value)}
          onChange={(v) => onChange(v === '' ? null : v)}
          options={[
            { value: '', label: t('common.none') },
            ...(field.options ?? []).map((option) => ({ value: option, label: option })),
          ]}
        />
      );
    case 'multiselect': {
      const selected = Array.isArray(value) ? value.map(String) : [];
      return (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2" id={id}>
          {(field.options ?? []).map((option) => {
            const checked = selected.includes(option);
            return (
              <Checkbox
                key={option}
                label={option}
                checked={checked}
                onChange={(e) =>
                  onChange(
                    e.target.checked
                      ? [...selected, option]
                      : selected.filter((item) => item !== option),
                  )
                }
              />
            );
          })}
        </div>
      );
    }
    case 'number':
      return <NumberInput id={id} aria-label={field.label} required={field.required}
        value={value == null || value === '' || !Number.isFinite(Number(value)) ? null : Number(value)}
        formatOptions={{maximumFractionDigits:15}} onValueChange={onChange}/>;
    case 'date':
      return <DayField id={id} label={field.label} required={field.required}
        value={value == null ? '' : String(value)} onChange={next=>onChange(next || null)}/>;
    case 'text':
    default:
      return (
        <TextField
          id={id}
          value={value == null ? '' : String(value)}
          onChange={(e) => onChange(e.target.value)}
        />
      );
  }
}

/** 字段定义组合：按 order 排序逐字段渲染，值集中放在 values（key → value） */
export function CustomFieldsSection({
  fields,
  values,
  onChange,
}: {
  fields: FieldSchemaDef[];
  values: Record<string, unknown>;
  onChange: (key: string, value: unknown) => void;
}) {
  const sorted = [...fields].sort((a, b) => (a.order ?? 100) - (b.order ?? 100));
  return (
    <div className="space-y-4">
      {sorted.map((field) => (
        <CustomFieldInput
          key={field.key}
          field={field}
          value={values[field.key]}
          onChange={(value) => onChange(field.key, value)}
        />
      ))}
    </div>
  );
}

/** 只读展示格式化：空值返回 ''（由调用方决定占位符），数组/对象做扁平化 */
export function formatCustomFieldValue(value: unknown): string {
  if (value == null || value === '') return '';
  if (Array.isArray(value)) return value.map((item) => String(item)).join(', ');
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}
