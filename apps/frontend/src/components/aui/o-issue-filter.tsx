/**
 * o-issue-filter —— Linear 形态筛选组合（aui 自建件，D3 登记制）。
 *
 * 来源：affectui screens 视觉语言重排（批 7）——替代 semantic/filter-chips
 * （@mox-hub/patterns FilterCascadeMenu / FilterChipsRow）在工单列表页的消费。
 * 交互按「aui Popover + Checkbox 组合」重排（冻结适配器消费替换，登记项）：
 * - OFilterCascadeButton：漏斗按钮 + Popover（内容搜索框 + 字段清单 → 值勾选
 *   两段式；值行 = aui Checkbox + 计数 hint；字段级排除值经行尾「排除」钮 = is ↔
 *   notInclude/isNot 算子）；
 * - OFilterChipsRow：条件 chips 行（字段 + 值胶囊逐值移除 + 算子切换 + 清除 +
 *   保存到视图/另存新视图）；追加条件/值选取复用 FilterPickerBody；
 * - 纯函数（filterConditionSets / matchesConditionSets / countBy /
 *   createFilterCondition / normalizeFilterSelection / toggleFilterValue）与
 *   类型原样内联收编（与 @mox-hub/patterns 逐字同义），页面 import 不再触达 semantic/。
 */
import { useState, type ReactNode } from 'react';
import { ArrowLeft, Check, ChevronDown, EyeOff, Filter, Plus, X } from 'lucide-react';
import { Popover } from '@/components/aui/popover';
import { Checkbox } from '@/components/aui/checkbox';
import { Button } from '@/components/aui/button';
import { TextField } from '@/components/aui/text-field';
import { cn } from '@/lib/utils';

/* ── 类型与纯函数（与 @mox-hub/patterns filter-chips 同义收编） ───────── */

export type FilterOperatorId = 'is' | 'isNot' | 'include' | 'notInclude';

export interface FilterValueOption {
  value: string;
  label: string;
  /** 候选值图标（状态图标/色点/头像等，页面自定义） */
  icon?: ReactNode;
  /** 候选值右侧辅助文字（如计数） */
  hint?: string;
}

export interface FilterFieldDef {
  id: string;
  label: string;
  icon?: ReactNode;
  /** 该字段支持的算子，首个为新建条件时的默认值 */
  operators: FilterOperatorId[];
  options: FilterValueOption[];
  /** 值面板是否带搜索框（候选较多时开，如项目） */
  searchable?: boolean;
}

export interface FilterCondition {
  id: string;
  fieldId: string;
  operator: FilterOperatorId;
  values: string[];
}

export function createFilterCondition(fieldId: string, operator: FilterOperatorId = 'is'): FilterCondition {
  return { id: `cond-${Math.random().toString(36).slice(2, 10)}`, fieldId, operator, values: [] };
}

/** 聚合某字段的 包含/排除 集合：is/include → include，isNot/notInclude → exclude；include 空 = 不限制 */
export function filterConditionSets(conditions: FilterCondition[], fieldId: string): {
  include: string[];
  exclude: string[];
} {
  const include: string[] = [];
  const exclude: string[] = [];
  for (const condition of conditions) {
    if (condition.fieldId !== fieldId) continue;
    if (condition.operator === 'isNot' || condition.operator === 'notInclude') exclude.push(...condition.values);
    else include.push(...condition.values);
  }
  return { include, exclude };
}

/** 单值字段判定：include 空则不限；命中 exclude 一票否决 */
export function matchesConditionSets(
  value: string | null | undefined,
  sets: { include: string[]; exclude: string[] },
): boolean {
  if (value == null) return sets.include.length === 0;
  if (sets.exclude.includes(value)) return false;
  if (sets.include.length === 0) return true;
  return sets.include.includes(value);
}

/** 按键聚合计数（值菜单 hint 计数用；null/undefined 键跳过） */
export function countBy<T>(items: T[], keyOf: (item: T) => string | null | undefined): Map<string, number> {
  const counts = new Map<string, number>();
  for (const item of items) {
    const key = keyOf(item);
    if (key == null) continue;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

/** 旧快照筛选值归一：'all' 剔除、单值转数组 */
export function normalizeFilterSelection(value: unknown): string[] {
  if (Array.isArray(value)) return value.filter((v): v is string => typeof v === 'string' && v !== 'all');
  return typeof value === 'string' && value !== 'all' ? [value] : [];
}

export function toggleFilterValue(values: string[], value: string): string[] {
  return values.includes(value) ? values.filter((v) => v !== value) : [...values, value];
}

/* ── 选值面板体（Popover 内容；漏斗与 chips 共用） ───────────────────── */

function FilterPickerBody({
  fields,
  conditions,
  onChange,
  activeFieldId,
  onActiveFieldChange,
}: {
  fields: FilterFieldDef[];
  conditions: FilterCondition[];
  onChange: (conditions: FilterCondition[]) => void;
  activeFieldId: string | null;
  onActiveFieldChange: (fieldId: string | null) => void;
}) {
  const [query, setQuery] = useState('');
  const field = fields.find((f) => f.id === activeFieldId) ?? null;

  const setCondition = (fieldId: string, operator: FilterOperatorId, values: string[]) => {
    const existing = conditions.find((c) => c.fieldId === fieldId && c.operator === operator);
    if (values.length === 0) {
      onChange(conditions.filter((c) => c !== existing));
      return;
    }
    if (existing) {
      onChange(conditions.map((c) => (c === existing ? { ...c, values } : c)));
    } else {
      onChange([...conditions, { id: `cond-${Math.random().toString(36).slice(2, 10)}`, fieldId, operator, values }]);
    }
  };

  if (!field) {
    return (
      <div className="flex flex-col">
        {fields.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => {
              setQuery('');
              onActiveFieldChange(f.id);
            }}
            className="flex items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs text-foreground transition-colors hover:bg-muted/60"
          >
            {f.icon ? <span className="flex size-3.5 shrink-0 items-center justify-center">{f.icon}</span> : null}
            <span className="min-w-0 flex-1 truncate">{f.label}</span>
            <ChevronDown className="size-3 shrink-0 -rotate-90 text-muted-foreground/60" />
          </button>
        ))}
      </div>
    );
  }

  const valuesOf = (operator: FilterOperatorId): string[] =>
    conditions.filter((c) => c.fieldId === field.id && c.operator === operator).flatMap((c) => c.values);
  const includeSet = valuesOf('is');
  const notIncludeSet = valuesOf('notInclude');
  const isNotSet = valuesOf('isNot');
  const excludeOperator: FilterOperatorId = notIncludeSet.length > 0 || isNotSet.length > 0 ? (notIncludeSet.length > 0 ? 'notInclude' : 'isNot') : 'notInclude';
  const excludeSet = [...notIncludeSet, ...isNotSet];

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onActiveFieldChange(null)}
          aria-label="返回字段清单"
          className="flex size-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
        </button>
        <span className="min-w-0 flex-1 truncate text-xs font-medium">{field.label}</span>
        {includeSet.length > 0 || excludeSet.length > 0 ? (
          <span className="flex shrink-0 items-center gap-1 text-3xs">
            {includeSet.length > 0 ? (
              <span className="rounded-full bg-primary/10 px-1.5 py-0.5 font-medium text-primary">包含 {includeSet.length}</span>
            ) : null}
            {excludeSet.length > 0 ? (
              <span className="rounded-full bg-destructive/10 px-1.5 py-0.5 font-medium text-destructive">排除 {excludeSet.length}</span>
            ) : null}
          </span>
        ) : null}
      </div>
      {field.searchable ? (
        <TextField
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="搜索…"
          size="sm"
          aria-label="搜索候选值"
        />
      ) : null}
      <div className="max-h-64 overflow-y-auto">
        {field.options
          .filter((option) => !query.trim() || option.label.toLowerCase().includes(query.trim().toLowerCase()))
          .map((option) => {
            const includeOn = includeSet.includes(option.value);
            const excludeOn = excludeSet.includes(option.value);
            const flip = (which: 'in' | 'ex') => {
              if (which === 'in') {
                setCondition(field.id, 'is', toggleFilterValue(includeSet, option.value));
              } else {
                setCondition(field.id, excludeOperator, toggleFilterValue(excludeSet, option.value));
              }
            };
            return (
              <div
                key={option.value}
                className="flex items-center gap-1.5 rounded-md px-2 py-1.5 transition-colors hover:bg-muted/50"
              >
                <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-xs text-foreground">
                  <Checkbox
                    checked={includeOn}
                    onChange={() => flip('in')}
                    aria-label={`包含 ${option.label}`}
                  />
                  {option.icon ? (
                    <span className="flex size-3.5 shrink-0 items-center justify-center">{option.icon}</span>
                  ) : null}
                  <span className="min-w-0 flex-1 truncate">{option.label}</span>
                  {option.hint ? (
                    <span className="shrink-0 text-3xs tabular-nums text-muted-foreground">{option.hint}</span>
                  ) : null}
                </label>
                <button
                  type="button"
                  title={excludeOn ? '取消排除' : '排除该值'}
                  aria-label={excludeOn ? `取消排除 ${option.label}` : `排除 ${option.label}`}
                  aria-pressed={excludeOn}
                  onClick={() => flip('ex')}
                  className={cn(
                    'flex size-6 shrink-0 items-center justify-center rounded-md transition-colors',
                    excludeOn
                      ? 'bg-destructive/10 text-destructive'
                      : 'text-muted-foreground/50 hover:bg-muted/60 hover:text-foreground',
                  )}
                >
                  {excludeOn ? <EyeOff className="size-3.5" /> : <Plus className="size-3.5" />}
                </button>
              </div>
            );
          })}
      </div>
    </div>
  );
}

/* ── 漏斗按钮（ToolbarRow filterMenu 替代） ─────────────────────────── */

export function OFilterCascadeButton({
  fields,
  conditions,
  onChange,
  badge,
  search,
  aiId,
  label = 'Filter',
}: {
  fields: FilterFieldDef[];
  conditions: FilterCondition[];
  onChange: (conditions: FilterCondition[]) => void;
  /** 漏斗按钮生效筛选数角标 */
  badge?: number;
  /** 页面内容搜索框（保持旧版漏斗菜单内的搜索能力） */
  search?: { value: string; onChange: (value: string) => void; placeholder?: string };
  aiId?: string;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const [activeFieldId, setActiveFieldId] = useState<string | null>(null);
  return (
    <div className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={label}
        title={label}
        data-ai-component={aiId ? `${aiId}.filter-menu` : undefined}
        data-ai-action={aiId ? `${aiId}.filter-menu.open` : undefined}
        className={cn(
          'flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition-colors select-none',
          badge
            ? 'border-primary/40 bg-primary/5 text-primary hover:bg-primary/10'
            : 'border-border/60 bg-card text-muted-foreground hover:border-border hover:text-foreground',
        )}
      >
        <Filter className="size-3.5" strokeWidth={1.75} />
        <span>{label}</span>
        {badge ? (
          <span className="flex size-4 items-center justify-center rounded-full bg-primary text-3xs font-semibold text-primary-foreground">
            {badge}
          </span>
        ) : null}
      </button>
      <Popover open={open} onClose={() => setOpen(false)} title={label} width={272} side="bottom" align="end">
        <div className="flex flex-col gap-2">
          {search ? (
            <TextField
              value={search.value}
              onChange={(e) => search.onChange(e.target.value)}
              placeholder={search.placeholder}
              size="sm"
              aria-label={search.placeholder ?? '搜索'}
            />
          ) : null}
          <FilterPickerBody
            fields={fields}
            conditions={conditions}
            onChange={onChange}
            activeFieldId={activeFieldId}
            onActiveFieldChange={setActiveFieldId}
          />
        </div>
      </Popover>
    </div>
  );
}

/* ── 条件 chips 行（FilterChipsRow 替代） ───────────────────────────── */

export function OFilterChipsRow({
  fields,
  conditions,
  onChange,
  onSaveToView,
  onSaveAsNewView,
  aiId,
  className,
}: {
  fields: FilterFieldDef[];
  conditions: FilterCondition[];
  onChange: (conditions: FilterCondition[]) => void;
  /** 保存到当前视图（页面接 useIssueViews 的当前快照即为最新态） */
  onSaveToView?: () => void;
  /** 另存为新视图，参数为用户输入的视图名 */
  onSaveAsNewView?: (name: string) => void;
  aiId?: string;
  className?: string;
}) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerFieldId, setPickerFieldId] = useState<string | null>(null);
  const [saveAsOpen, setSaveAsOpen] = useState(false);
  const [viewName, setViewName] = useState('');
  const canSave = Boolean(onSaveToView || onSaveAsNewView);

  const updateCondition = (id: string, patch: Partial<FilterCondition>) =>
    onChange(conditions.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  const removeCondition = (id: string) => onChange(conditions.filter((c) => c.id !== id));

  return (
    <div
      className={cn(
        'flex items-center gap-1.5 rounded-lg border border-border bg-muted/30 px-2 py-1.5',
        className,
      )}
      data-ai-component={aiId ?? 'ui.filter-chips-row'}
      data-ai-role="filter"
    >
      <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto">
        {conditions.map((condition) => {
          const field = fields.find((f) => f.id === condition.fieldId);
          if (!field) return null;
          const excluding = condition.operator === 'isNot' || condition.operator === 'notInclude';
          return (
            <span
              key={condition.id}
              className="flex h-6 shrink-0 items-center gap-1 rounded-full border border-border bg-card py-0 pl-2 pr-1 text-xs text-foreground shadow-xs"
            >
              {excluding ? <EyeOff className="size-3 shrink-0 text-destructive/70" /> : null}
              <span className="max-w-24 truncate text-muted-foreground">{field.label}</span>
              {condition.values.map((value) => {
                const option = field.options.find((o) => o.value === value);
                return (
                  <span key={value} className="flex items-center gap-0.5 rounded-full bg-muted/60 py-0 pl-1.5 pr-0.5">
                    <span className="max-w-28 truncate">{option?.label ?? value}</span>
                    <button
                      type="button"
                      aria-label={`移除 ${option?.label ?? value}`}
                      title="移除"
                      onClick={() =>
                        updateCondition(condition.id, {
                          values: condition.values.filter((v) => v !== value),
                        })
                      }
                      className="flex size-4 items-center justify-center rounded-full text-muted-foreground/70 transition-colors hover:bg-muted hover:text-foreground"
                    >
                      <X className="size-2.5" />
                    </button>
                  </span>
                );
              })}
              <button
                type="button"
                aria-label="追加筛选值"
                title="追加筛选值"
                onClick={() => {
                  setPickerFieldId(field.id);
                  setPickerOpen(true);
                }}
                className="flex size-4 items-center justify-center rounded-full text-muted-foreground/70 transition-colors hover:bg-muted hover:text-foreground"
              >
                <Plus className="size-2.5" />
              </button>
              <button
                type="button"
                aria-label={excluding ? '切换为包含' : '切换为排除'}
                title={excluding ? '切换为包含' : '切换为排除'}
                onClick={() =>
                  updateCondition(condition.id, {
                    operator: excluding
                      ? 'is'
                      : (field.operators.find((op) => op === 'isNot' || op === 'notInclude') ?? 'is'),
                  })
                }
                className="flex size-4 items-center justify-center rounded-full text-muted-foreground/70 transition-colors hover:bg-muted hover:text-foreground"
              >
                {excluding ? <Check className="size-2.5" /> : <EyeOff className="size-2.5" />}
              </button>
              <button
                type="button"
                aria-label="删除条件"
                title="删除条件"
                onClick={() => removeCondition(condition.id)}
                className="flex size-4 items-center justify-center rounded-full text-muted-foreground/70 transition-colors hover:bg-muted hover:text-destructive"
              >
                <X className="size-2.5" />
              </button>
            </span>
          );
        })}
        <span className="relative shrink-0">
          <button
            type="button"
            aria-label="添加筛选"
            title="添加筛选"
            onClick={() => {
              setPickerFieldId(null);
              setPickerOpen(true);
            }}
            className="flex size-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <Plus className="size-3.5" strokeWidth={1.75} />
          </button>
        </span>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => onChange([])}>
          清除
        </Button>
        {canSave ? (
          <span className="relative">
            <Button
              variant="ghost"
              size="sm"
              className="gap-0.5 text-muted-foreground"
              onClick={() => {
                if (onSaveToView) onSaveToView();
                else setSaveAsOpen(true);
              }}
            >
              保存到视图
              <ChevronDown className="size-3 opacity-70" />
            </Button>
            {saveAsOpen && (
              <Popover open onClose={() => setSaveAsOpen(false)} title="另存为视图" width={224} side="bottom" align="end">
                <div className="flex flex-col gap-2">
                  <TextField
                    value={viewName}
                    onChange={(e) => setViewName(e.target.value)}
                    placeholder="视图名称"
                    size="sm"
                    aria-label="视图名称"
                    autoFocus
                  />
                  <div className="flex justify-end">
                    <Button
                      size="sm"
                      disabled={!viewName.trim()}
                      onClick={() => {
                        onSaveAsNewView?.(viewName.trim());
                        setSaveAsOpen(false);
                        setViewName('');
                      }}
                    >
                      保存
                    </Button>
                  </div>
                </div>
              </Popover>
            )}
          </span>
        ) : null}
      </div>
      <Popover
        open={pickerOpen}
        onClose={() => {
          setPickerOpen(false);
          setPickerFieldId(null);
        }}
        title={pickerFieldId ? (fields.find((f) => f.id === pickerFieldId)?.label ?? '筛选') : '添加筛选'}
        width={272}
        side="bottom"
        align="start"
      >
        <FilterPickerBody
          fields={fields}
          conditions={conditions}
          onChange={onChange}
          activeFieldId={pickerFieldId}
          onActiveFieldChange={setPickerFieldId}
        />
      </Popover>
    </div>
  );
}
