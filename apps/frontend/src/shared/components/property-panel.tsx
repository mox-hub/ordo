import { useTranslation } from 'react-i18next';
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
import { useState, forwardRef, type ComponentType, type SVGProps } from 'react';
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
import { Spinner } from '@/components/aui/spinner';
import { cn } from '@/lib/utils';
import { ODetailSection } from '@/components/aui/o-detail-section';
import {
  Popover,
} from '@/components/aui/popover';
import { DayField } from './day-field';
import { Button } from '@/components/aui/button';
import { TextField } from '@/components/aui/text-field';
import { TextArea } from '@/components/aui/text-area';
import './property-controls.css';
import { MemberAvatar as StandardMemberAvatar } from '@/modules/team-member/components/member-avatar';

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
  active?: boolean;
  onClick?: () => void;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'inline-flex items-center gap-1.5 max-w-32.5 h-6 px-2 rounded-md border border-border/80 bg-background/60 text-xs font-medium text-muted-foreground whitespace-nowrap transition-colors hover:bg-accent hover:text-foreground hover:border-border',
        active && 'bg-accent border-border text-foreground',
        className,
      )}
    >
      <span className="overflow-hidden text-ellipsis max-w-22.5 truncate">{children}</span>
      <ChevronDown className="size-3 opacity-50 shrink-0" />
    </button>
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
  return <DayField compact label={placeholder} value={value} onChange={onChange}
    placeholder={placeholder} clearLabel={clearLabel}/>;
}

// ============================================================================
// CapsuleSelect - 可下拉选择胶囊
// ============================================================================

export interface CapsuleSelectOption {
  value: string;
  label: string;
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
  kanban = false,
}: {
  value: string;
  options: CapsuleSelectOption[];
  onChange: (v: string) => void;
  active?: boolean;
  placeholder?: string;
  contentClassName?: string;
  /** 使用本地 kanban 属性槽的原屏触发器。 */
  kanban?: boolean;
}) {
  const { t } = useTranslation();
  const current = options.find(o=>o.value===value);
  const [open, setOpen] = useState(false);
  const [filter,setFilter] = useState('');
  const toggle = () => {setFilter('');setOpen(!open)};
  const close = () => {setOpen(false);setFilter('')};
  const terms=filter.trim().toLocaleLowerCase();
  const choices = [{value:'', label:placeholder} as CapsuleSelectOption, ...options.filter(o=>o.value!=='')]
    .filter(o=>!terms || o.label.toLocaleLowerCase().includes(terms));
  const title = current?.label || placeholder;
  const pick = (next:string) => {
    close();
    // 详情会展示推导值，显式选择相同文字也要写入实际字段。
    onChange(next);
  };
  return (
    <span className="inline-flex min-w-0">
      {kanban ? (
        <button type="button" className="ui-kbn-props__value" aria-haspopup="dialog"
          aria-expanded={open} onClick={toggle}>
          {current?.icon}
          <span title={title}>{title}</span>
          <ChevronDown className="size-3 shrink-0 opacity-50" />
        </button>
      ) : (
        <Button size="sm" variant={active?'secondary':'ghost'} aria-haspopup="dialog" aria-expanded={open}
          icon={current?.icon} iconRight={<ChevronDown size={12}/>} onClick={toggle} className="ordo-property-trigger">
          <span title={title} className="block max-w-24 truncate">{title}</span>
        </Button>
      )}
      <Popover open={open} onClose={close} align="end" offset={4} width={232} className={contentClassName}
        aria-label={title} onClick={e=>e.stopPropagation()}
        onKeyDown={event=>{
          event.stopPropagation();
          if(event.nativeEvent.isComposing || event.nativeEvent.keyCode===229)return;
          const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[data-prop-option]'));
          if(!buttons.length)return;
          const index=buttons.indexOf(event.target as HTMLButtonElement);
          if(event.key==='Enter' && index<0 && event.target instanceof HTMLInputElement){
            event.preventDefault(); if(!event.repeat) buttons[0].click(); return;
          }
          if(!['ArrowUp','ArrowDown','Home','End'].includes(event.key))return;
          if(index<0 && ['Home','End'].includes(event.key)) return;
          event.preventDefault();
          const last=buttons.length-1;
          const next = event.key==='Home' ? 0 : event.key==='End' ? last :
            event.key==='ArrowDown' ? (index+1)%buttons.length : index<=0 ? last : index-1;
          buttons[next]?.focus();
        }}>
        <div className="flex flex-col gap-1">
          {options.length>=8 && <TextField size="sm" value={filter} onChange={e=>setFilter(e.target.value)}
            placeholder={t('tablePilot.searchOptions')} aria-label={t('tablePilot.searchOptions')}/>}
          <div className="flex max-h-56 flex-col gap-0.5 overflow-y-auto">
            {choices.map(opt=>
              <Button key={opt.value} size="sm" variant="ghost" data-prop-option=""
                aria-pressed={value===opt.value} className="ordo-property-option"
                icon={opt.icon} iconRight={value===opt.value?<Check size={14}/>:undefined}
                onClick={()=>pick(opt.value)}>
                <span title={opt.label} className="block truncate">{opt.label}</span>
              </Button>
            )}
            {!choices.length && <p role="status" className="p-2 text-xs text-muted-foreground">{t('tablePilot.noMatch')}</p>}
          </div>
        </div>
      </Popover>
    </span>
  );
}

// ============================================================================
// AutoSizeTextarea
// ============================================================================

/** 画布标题和实体引用编辑器保留原生文本选择与组合输入。普通描述使用 Clean TextArea。 */
export function AutoSizeTextarea({
  rows = 1,
  className,
  editor = true,
  ...props
}: React.ComponentProps<'textarea'> & { editor?: boolean }) {
  if (!editor) return <TextArea minRows={rows} inputClassName={className} {...props}/>;
  return (
    <textarea
      rows={rows}
      className={cn(
        'field-sizing-content w-full bg-transparent border-0 outline-none rounded-none px-0.5 py-0 min-h-0 resize-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    />
  );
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
      className={cn(
        'flex items-center gap-2 px-2 py-1.5 rounded-lg min-h-8 hover:bg-muted/40 transition-colors',
        className,
      )}
    >
      {icon && <span className="text-muted-foreground shrink-0">{icon}</span>}
      <span className={cn('text-xs text-muted-foreground flex-1 min-w-0 truncate', labelClassName)}>
        {label}
      </span>
      <div className={cn('shrink-0', childrenClassName)}>{children}</div>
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
  // 批 14：SidebarPanel（@mox-hub/patterns）退役 → o-detail-section（aui 自建件，批 7）
  // 承接同一收展契约（受控 collapsed/onToggle + icon + action 槽），视觉换详情页分区行形态。
  return (
    <ODetailSection
      icon={
        iconClassName && icon
          ? <span className={cn('inline-flex', iconClassName)}>{icon}</span>
          : icon
      }
      title={title}
      collapsed={collapsed}
      onToggle={onToggleCollapse}
      headerClassName="px-3 py-2"
      contentClassName="px-3 pb-3"
    >
      {children}
    </ODetailSection>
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
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 h-5.5 px-2 rounded-md border border-border/80 bg-background/60 text-2xs text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
    >
      <Icon className="size-3" />
      <span>{label}</span>
    </button>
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
  const { t } = useTranslation();
  if (!open) {
    return (
      <div className="px-3 py-2 border-t border-border/40 bg-card/80 backdrop-blur-xs">
        <button
          type="button"
          onClick={onOpen}
          className="flex items-center gap-1.5 text-xs text-muted-foreground/70 hover:text-muted-foreground transition-colors w-full px-1 py-0.5"
        >
          <Plus className="size-3.5" />
          <span>{t('taskDetail.addSubtask')}</span>
        </button>
      </div>
    );
  }
  return (
    <div className="px-3 py-2.5 border-t border-border/40 bg-card/80 backdrop-blur-xs">
      <div className="rounded-lg border border-border/80 bg-muted/20 overflow-hidden">
        <div className="flex items-center justify-between px-3 py-1.5 border-b border-border/40 bg-muted/30">
          <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <ListTodo className="size-3.5" />
            <span>{t('taskDetail.subtasks')}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="size-5 inline-flex items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
            title="关闭"
          >
            <X className="size-3" />
          </button>
        </div>
        <div className="p-3 flex flex-col gap-2">
          <AutoSizeTextarea editor={false}
            autoFocus
            rows={1}
            placeholder={t('taskDetail.subtaskTitle')}
            value={title}
            onChange={(e) => onTitleChange(e.target.value)}
            className="w-full text-sm font-semibold placeholder:text-muted-foreground/50 focus-visible:ring-0"
          />
          <AutoSizeTextarea
            rows={1}
            placeholder={t('flat.subDesc')}
            value={desc}
            onChange={(e) => onDescChange(e.target.value)}
            className="w-full text-xs font-normal placeholder:text-muted-foreground/50 focus-visible:ring-0"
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
            <button
              type="button"
              onClick={onClose}
              className="h-7 px-3 rounded-md text-xs text-muted-foreground hover:bg-accent transition-colors"
            >
              取消
            </button>
            <button
              type="button"
              onClick={onSave}
              disabled={!title.trim() || isSaving}
              className="h-7 px-3 rounded-md text-xs bg-primary text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              {isSaving ? <Spinner className="size-3 text-inherit" /> : '保存子任务'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}