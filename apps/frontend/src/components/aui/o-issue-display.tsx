/**
 * o-issue-display —— Linear 风格「显示」选项 Popover（aui 自建件，D3 登记制）。
 *
 * 来源：affectui screens 视觉语言重排（批 7）——替代 semantic/view-display-popover
 * （@mox-hub/patterns ViewDisplayPopover）在工单列表页的消费。aui Popover +
 * SegmentedControl + Checkbox 拼装：视图模式 / 分组 / 排序字段与方向 / 完成度
 * 过滤 / 子工单与空分组开关 / 展示属性胶囊开集，全部真实生效（props 与旧件同构，
 * 未传段不渲染）。
 */
import { useState, type ReactNode } from 'react';
import { ArrowDownAZ, ArrowUpAZ, SlidersHorizontal } from 'lucide-react';
import { Popover } from '@/components/aui/popover';
import { SegmentedControl, type SegmentOption } from '@/components/aui/segmented-control';
import { Checkbox } from '@/components/aui/checkbox';
import { cn } from '@/lib/utils';

export interface ODisplayPropertyItem {
  key: string;
  label: string;
}

export interface OIssueDisplayPopoverProps {
  title?: ReactNode;
  /** 触发按钮文案（缺省 Display） */
  label?: string;
  aiId?: string;
  /** 视图模式切换（如 list / board / gantt / table） */
  viewMode?: string;
  onViewModeChange?: (mode: string) => void;
  viewOptions?: Array<{ value: string; label: string; icon?: ReactNode }>;
  /** 主分组 */
  groupBy?: string;
  onGroupByChange?: (value: string) => void;
  groupByOptions?: Array<{ value: string; label: string }>;
  /** 排序字段与排序方向 */
  orderBy?: string;
  onOrderByChange?: (value: string) => void;
  orderByOptions?: Array<{ value: string; label: string }>;
  orderDirection?: 'asc' | 'desc';
  onOrderDirectionToggle?: () => void;
  /** 完成项显示控制：all / active / completed */
  completedFilter?: 'all' | 'active' | 'completed';
  onCompletedFilterChange?: (filter: 'all' | 'active' | 'completed') => void;
  /** 显示子工单开关 */
  showSubIssues?: boolean;
  onShowSubIssuesChange?: (show: boolean) => void;
  /** 显示空分组开关 */
  showEmptyGroups?: boolean;
  onShowEmptyGroupsChange?: (show: boolean) => void;
  /** 展示属性胶囊开/关 */
  displayProperties?: Record<string, boolean>;
  onToggleDisplayProperty?: (propertyKey: string) => void;
  availableProperties?: ODisplayPropertyItem[];
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-1">
      <span className="shrink-0 text-xs text-muted-foreground">{label}</span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

function SwitchRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 py-1 text-xs text-foreground">
      <span className="text-muted-foreground">{label}</span>
      <Checkbox checked={checked} onChange={(e) => onChange((e.target as HTMLInputElement).checked)} aria-label={label} />
    </label>
  );
}

function segOptions(options: Array<{ value: string; label: string }>): SegmentOption[] {
  return options.map((o) => ({ value: o.value, label: o.label }));
}

export function OIssueDisplayPopover({
  title = '显示',
  label = 'Display',
  aiId,
  viewMode,
  onViewModeChange,
  viewOptions,
  groupBy,
  onGroupByChange,
  groupByOptions,
  orderBy,
  onOrderByChange,
  orderByOptions,
  orderDirection,
  onOrderDirectionToggle,
  completedFilter,
  onCompletedFilterChange,
  showSubIssues,
  onShowSubIssuesChange,
  showEmptyGroups,
  onShowEmptyGroupsChange,
  displayProperties,
  onToggleDisplayProperty,
  availableProperties,
}: OIssueDisplayPopoverProps) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={label}
        title={label}
        data-ai-component={aiId ? `${aiId}.display-menu` : undefined}
        data-ai-action={aiId ? `${aiId}.display-menu.open` : undefined}
        className="flex h-7 items-center gap-1.5 rounded-full border border-border/60 bg-card px-2.5 text-xs font-medium text-muted-foreground transition-colors select-none hover:border-border hover:text-foreground"
      >
        <SlidersHorizontal className="size-3.5" strokeWidth={1.75} />
        <span>{label}</span>
      </button>
      <Popover open={open} onClose={() => setOpen(false)} title={title} width={304} side="bottom" align="end">
        <div className="flex flex-col divide-y divide-border/60">
          {viewOptions && viewOptions.length > 0 && (
            <div className="pb-2">
              <Row label="布局">
                <SegmentedControl
                  size="sm"
                  variant="buttons"
                  value={viewMode}
                  onChange={(v) => onViewModeChange?.(v)}
                  options={viewOptions.map((o) => ({ value: o.value, label: o.label, icon: o.icon }))}
                  aria-label="布局"
                />
              </Row>
            </div>
          )}
          {groupByOptions && groupByOptions.length > 0 && (
            <div className="py-2">
              <Row label="分组">
                <SegmentedControl
                  size="sm"
                  variant="buttons"
                  value={groupBy}
                  onChange={(v) => onGroupByChange?.(v)}
                  options={segOptions(groupByOptions)}
                  aria-label="分组"
                />
              </Row>
            </div>
          )}
          {orderByOptions && orderByOptions.length > 0 && (
            <div className="py-2">
              <Row label="排序">
                <div className="flex items-center gap-1.5">
                  <select
                    value={orderBy}
                    onChange={(e) => onOrderByChange?.(e.target.value)}
                    aria-label="排序字段"
                    className="h-7 max-w-40 rounded-md border border-border bg-card px-1.5 text-xs text-foreground outline-none transition-colors hover:border-border"
                  >
                    {orderByOptions.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                  {onOrderDirectionToggle ? (
                    <button
                      type="button"
                      onClick={onOrderDirectionToggle}
                      aria-label={orderDirection === 'desc' ? '降序（点击切换升序）' : '升序（点击切换降序）'}
                      title={orderDirection === 'desc' ? '降序' : '升序'}
                      className={cn(
                        'flex size-7 items-center justify-center rounded-md border border-border text-muted-foreground transition-colors hover:text-foreground',
                      )}
                    >
                      {orderDirection === 'desc' ? <ArrowDownAZ className="size-3.5" /> : <ArrowUpAZ className="size-3.5" />}
                    </button>
                  ) : null}
                </div>
              </Row>
            </div>
          )}
          {onCompletedFilterChange ? (
            <div className="py-2">
              <Row label="完成项">
                <SegmentedControl
                  size="sm"
                  variant="buttons"
                  value={completedFilter}
                  onChange={(v) => onCompletedFilterChange?.(v as 'all' | 'active' | 'completed')}
                  options={[
                    { value: 'all', label: '全部' },
                    { value: 'active', label: '未完成' },
                    { value: 'completed', label: '已完成' },
                  ]}
                  aria-label="完成项过滤"
                />
              </Row>
            </div>
          ) : null}
          {(onShowSubIssuesChange || onShowEmptyGroupsChange) && (
            <div className="flex flex-col py-1.5">
              {onShowSubIssuesChange ? (
                <SwitchRow label="显示子工单" checked={!!showSubIssues} onChange={onShowSubIssuesChange} />
              ) : null}
              {onShowEmptyGroupsChange ? (
                <SwitchRow label="显示空分组" checked={!!showEmptyGroups} onChange={onShowEmptyGroupsChange} />
              ) : null}
            </div>
          )}
          {availableProperties && availableProperties.length > 0 && (
            <div className="pt-1.5">
              <div className="pb-1 text-3xs font-medium text-muted-foreground/70">展示属性</div>
              <div className="flex flex-wrap gap-1.5 pb-1">
                {availableProperties.map((prop) => {
                  const on = displayProperties?.[prop.key] ?? false;
                  return (
                    <button
                      key={prop.key}
                      type="button"
                      aria-pressed={on}
                      onClick={() => onToggleDisplayProperty?.(prop.key)}
                      className={cn(
                        'rounded-full border px-2 py-0.5 text-3xs transition-colors select-none',
                        on
                          ? 'border-primary/40 bg-primary/5 text-primary'
                          : 'border-border/60 bg-card text-muted-foreground hover:text-foreground',
                      )}
                    >
                      {prop.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </Popover>
    </div>
  );
}
