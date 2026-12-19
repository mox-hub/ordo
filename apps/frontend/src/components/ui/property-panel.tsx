/**
 * PropertyPanel - 通用属性面板组件
 * 从 unified-create-dialog 抽出，供详情页等场景复用
 *
 * 包含:
 * - Capsule / CapsuleSelect / DateCapsuleField (Linear 风格下拉胶囊)
 * - AutoSizeTextarea (自适应高度 textarea)
 * - PropertyRow / PropsCard (属性行 + 折叠卡片)
 * - MemberAvatar (成员头像)
 * - SubTaskCard (子任务输入卡片 + SmallCaps 内部组件)
 */
import * as React from 'react';
import { forwardRef, type ComponentType, type SVGProps } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Loader2 as Loader2Icon,
  AlertCircle as AlertCircleIcon,
  CheckCircle as CheckCircleIcon,
  XCircle as XCircleIcon,
  X,
  Plus,
  Calendar as CalendarIcon,
  Tag as TagIcon,
  User as UserIcon,
  ListTodo,
  Sparkles,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { SidebarPanel } from './sidebar-panel';
import { DatePicker } from '@/components/ui/date-picker';
import { Button } from '@/components/ui/button';
import { MemberAvatar as StandardMemberAvatar } from '@/modules/team-member/components/member-avatar';
import {
  CapsuleField,
  CapsuleSelect as MoxhubCapsuleSelect,
} from '@/components/moxhub/capsule-field';
import { InlineInput } from '@/components/moxhub/inline-input';
import { SurfaceProvider } from '@/components/moxhub/surface-context';

// ============================================================================
// Local icon fallbacks (Linear-style status icons)
// ============================================================================

const Circle = forwardRef<SVGSVGElement, SVGProps<SVGSVGElement> & { className?: string }>(
  (props, ref) => (
    <svg ref={ref} {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="10" />
    </svg>
  ),
);
Circle.displayName = 'Circle';

export const PropertyPanelIcons = {
  Circle,
  Loader2: Loader2Icon,
  AlertCircle: AlertCircleIcon,
  CheckCircle: CheckCircleIcon,
  XCircle: XCircleIcon,
  Check,
  X,
  ChevronDown,
  ChevronUp,
  Plus,
  Calendar: CalendarIcon,
  Tag: TagIcon,
  User: UserIcon,
  ListTodo,
  Sparkles,
};

// ============================================================================
// MemberAvatar
// ============================================================================

export function MemberAvatar({
  name,
  avatarUrl,
  size = 'sm',
  className,
}: {
  name: string;
  avatarUrl?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}) {
  return (
    <StandardMemberAvatar
      name={name}
      avatarUrl={avatarUrl}
      size={size}
      className={className}
      showBadge={false}
    />
  );
}

// ============================================================================
// Capsule - 只读胶囊
// ============================================================================

export function Capsule({
  active,
  onClick,
  children,
  className,
}: {
  /** 已设置高亮语义：传递给 moxhub CapsuleField（inline 表面仅加深底色、保持常态无框） */
  active?: boolean;
  onClick?: () => void;
  children: React.ReactNode;
  className?: string;
}) {
  // Phase 2：手写胶囊收敛为 moxhub CapsuleField（h-6 档 / 常态无框 / hover·focus 显 1px 边框 / 粗指针 44px 热区）
  return (
    <CapsuleField
      size="sm"
      active={active}
      showChevron
      onClick={onClick}
      className={className}
    >
      {children}
    </CapsuleField>
  );
}

// ============================================================================
// DateCapsuleField - 日期胶囊（基于 DatePicker 组合，2026-08 收敛手写弹层）
// ============================================================================

export function DateCapsuleField({
  value,
  onChange,
  placeholder = 'None',
  clearLabel = 'Clear due date',
}: {
  value: string;
  onChange: (v: string) => void;
  /** 空值占位文案（调用方传 i18n） */
  placeholder?: string;
  /** footer 清除按钮文案（调用方传 i18n） */
  clearLabel?: string;
}) {
  const dateValue = value ? new Date(value + 'T00:00:00') : undefined;
  return (
    <DatePicker
      value={dateValue}
      onValueChange={(d) => {
        if (!d) {
          onChange('');
          return;
        }
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        onChange(`${yyyy}-${mm}-${dd}`);
      }}
      popoverAlign="end"
      formatDate={(d) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
      trigger={
        <CapsuleField
          size="sm"
          active={!!value}
          showChevron
          icon={<CalendarIcon className="size-3 shrink-0 opacity-70" />}
          className="max-w-32.5"
        >
          {value
            ? dateValue!.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
            : placeholder}
        </CapsuleField>
      }
      footer={
        value ? (
          <Button
            variant="ghost"
            size="xs"
            onClick={() => onChange('')}
            className="w-full justify-start"
          >
            {clearLabel}
          </Button>
        ) : null
      }
    />
  );
}

// ============================================================================
// CapsuleSelect - 可下拉选择胶囊
// ============================================================================

export interface CapsuleSelectOption {
  value: string;
  label: React.ReactNode;
  icon?: React.ReactNode;
  color?: string;
}

export function CapsuleSelect({
  value,
  options,
  onChange,
  active,
  placeholder = 'None',
  contentClassName,
}: {
  value: string;
  options: CapsuleSelectOption[];
  onChange: (v: string) => void;
  /** 已设置高亮语义：传递给 moxhub CapsuleSelect（inline 表面仅加深底色、保持常态无框） */
  active?: boolean;
  placeholder?: string;
  contentClassName?: string;
}) {
  // Phase 2：手写 Popover 下拉收敛为 moxhub CapsuleSelect（listbox 语义 + 键盘导航 + 44px 热区）
  return (
    <MoxhubCapsuleSelect
      size="sm"
      value={value}
      options={options}
      onChange={onChange}
      active={active}
      placeholder={placeholder}
      contentClassName={cn('w-50 max-h-65', contentClassName)}
    />
  );
}

// ============================================================================
// AutoSizeTextarea
// ============================================================================

export function AutoSizeTextarea({
  rows = 1,
  className,
  ...props
}: React.ComponentProps<'textarea'> & { rows?: number }) {
  // Phase 2：手写无框 textarea 收敛为 moxhub InlineInput（自动增高 + 焦点显 1px 边框 + 粗指针 44px）
  return <InlineInput autoSize rows={rows} className={className} {...props} />;
}

// ============================================================================
// PropertyRow - 属性行
// ============================================================================

export function PropertyRow({
  icon,
  label,
  children,
  className,
  labelClassName,
  childrenClassName,
}: {
  icon?: React.ReactNode;
  label: string;
  children: React.ReactNode;
  /** 行根元素附加类（如 group/prop，供行内 hover 显隐动作） */
  className?: string;
  /** 键名附加类（如固定键列宽 w-30，默认 flex-1 弹性占满） */
  labelClassName?: string;
  /** 值容器附加类（默认 shrink-0 靠右，可传 min-w-0 flex-1 让值占满剩余宽度） */
  childrenClassName?: string;
}) {
  return (
    <div
      data-slot="property-row"
      className={cn(
        'flex items-center gap-2 px-2 py-1.5 rounded-lg min-h-8 hover:bg-muted/40 transition-colors',
        className,
      )}
    >
      {icon && <span className="text-muted-foreground shrink-0">{icon}</span>}
      <span className={cn('text-xs text-muted-foreground flex-1 min-w-0 truncate', labelClassName)}>
        {label}
      </span>
      {/* N-3：属性行内嵌控件走 surface=inline/capsule（无框紧凑态，聚焦才显 1px 边框） */}
      <SurfaceProvider variant="inline" className={cn('shrink-0', childrenClassName)}>
        {children}
      </SurfaceProvider>
    </div>
  );
}

// ============================================================================
// PropsCard - 可折叠属性卡片
// ============================================================================

export function PropsCard({
  title,
  icon,
  iconClassName,
  collapsed,
  onToggleCollapse,
  children,
}: {
  title: string;
  /** 标题区图标（透传 SidebarPanel） */
  icon?: React.ReactNode;
  /** 图标颜色类，如 "text-accent-purple" */
  iconClassName?: string;
  collapsed: boolean;
  onToggleCollapse: () => void;
  children: React.ReactNode;
}) {
  return (
    <SidebarPanel
      title={title}
      icon={icon}
      iconClassName={iconClassName}
      collapsed={collapsed}
      onToggle={onToggleCollapse}
    >
      {children}
    </SidebarPanel>
  );
}

// ============================================================================
// SubTaskCard - 子任务输入卡片
// ============================================================================

function SmallCaps({
  icon: Icon,
  label,
  onClick,
}: {
  icon: ComponentType<SVGProps<SVGSVGElement> & { className?: string }>;
  label: string;
  onClick?: () => void;
}) {
  return (
    <Button variant="outline" size="xs" onClick={onClick}>
      <Icon className="size-3" />
      <span>{label}</span>
    </Button>
  );
}

export function SubTaskCard({
  open,
  onOpen,
  onClose,
  onSave,
  isSaving,
  title,
  desc,
  onTitleChange,
  onDescChange,
  smallChips,
}: {
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  onSave?: () => void;
  isSaving?: boolean;
  title: string;
  desc: string;
  onTitleChange: (v: string) => void;
  onDescChange: (v: string) => void;
  smallChips?: { icon: ComponentType<SVGProps<SVGSVGElement> & { className?: string }>; label: string; onClick?: () => void }[];
}) {
  if (!open) {
    return (
      <div className="px-3 py-2 border-t border-border/40 bg-card/80 backdrop-blur-xs">
        <Button
          variant="ghost"
          size="xs"
          onClick={onOpen}
          className="w-full justify-start"
        >
          <Plus className="size-3.5" />
          <span>Add sub-task</span>
        </Button>
      </div>
    );
  }
  return (
    <div className="px-3 py-2.5 border-t border-border/40 bg-card/80 backdrop-blur-xs">
      <div className="rounded-lg border border-border/80 bg-muted/20 overflow-hidden">
        <div className="flex items-center justify-between px-3 py-1.5 border-b border-border/40 bg-muted/30">
          <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <ListTodo className="size-3.5" />
            <span>Sub-task</span>
          </div>
          <Button variant="ghost" size="icon-2xs" onClick={onClose} title="关闭" aria-label="关闭">
            <X className="size-3" />
          </Button>
        </div>
        <div className="p-3 flex flex-col gap-2">
          <InlineInput
            autoFocus
            rows={1}
            placeholder="Sub-task title"
            value={title}
            onChange={(e) => onTitleChange(e.target.value)}
            className="text-sm font-semibold"
          />
          <InlineInput
            rows={1}
            placeholder="Add description…"
            value={desc}
            onChange={(e) => onDescChange(e.target.value)}
            className="text-xs font-normal"
          />
        </div>
        {smallChips && smallChips.length > 0 && (
          <div className="px-4 pb-3 flex flex-wrap gap-1.5">
            {smallChips.map((c, i) => (
              <SmallCaps key={`${c.label}-${i}`} icon={c.icon} label={c.label} onClick={c.onClick} />
            ))}
          </div>
        )}
        {onSave && (
          <div className="px-4 pb-3 flex justify-end gap-2">
            <Button variant="ghost" size="xs" onClick={onClose}>
              取消
            </Button>
            <Button
              variant="default"
              size="xs"
              onClick={onSave}
              disabled={!title.trim()}
              loading={isSaving}
            >
              保存子任务
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}