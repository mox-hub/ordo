/**
 * o-issue-views —— 已保存视图 pills（aui 自建件，D3 登记制）。
 *
 * 来源：affectui screens 视觉语言重排（批 7）——替代 semantic/toolbar-row
 * 内置视图段（ViewPill / AddViewButton / ViewEditorPanel）在列表页的消费。
 * 功能合同保持：
 * - pill 点击 = 应用视图（onSelect）；右键菜单 = 保存当前改动 / 重命名 / 删除
 *   （内置视图不可删）；active + isDirty 显示琥珀点（含未保存改动）；
 * - 「+」打开新建面板（名称 + 图标网格），提交走 onCreateView(name, icon)；
 * - 视图数据与持久化由页面侧 useIssueViews（原 useToolbarViews 移植）提供。
 */
import { useMemo, useRef, useState } from 'react';
import {
  Bot,
  Bug,
  CalendarRange,
  CheckCircle2,
  Flag,
  Inbox,
  Kanban,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  Save,
  Sparkles,
  Star,
  TableProperties,
  Tag,
  Target,
  Trash2,
  User,
  Zap,
} from 'lucide-react';
import { ContextMenu, type ContextMenuItem } from '@/components/aui/context-menu';
import { Popover } from '@/components/aui/popover';
import { TextField } from '@/components/aui/text-field';
import { Button } from '@/components/aui/button';
import { cn } from '@/lib/utils';

export interface OViewEntry {
  id: string;
  name: string;
  /** 图标 key，经 O_VIEW_ICONS 解析 */
  icon?: string;
  /** 内置视图不可删除 */
  builtIn?: boolean;
  snapshot?: Record<string, unknown>;
}

export const O_VIEW_ICONS: Record<string, typeof List> = {
  list: List,
  board: Kanban,
  gantt: CalendarRange,
  table: TableProperties,
  grid: LayoutGrid,
  bot: Bot,
  star: Star,
  flag: Flag,
  inbox: Inbox,
  tag: Tag,
  target: Target,
  zap: Zap,
  bug: Bug,
  user: User,
  check: CheckCircle2,
  sparkles: Sparkles,
};

const O_VIEW_ICON_KEYS = Object.keys(O_VIEW_ICONS);

export interface OIssueViewsProps {
  views: OViewEntry[];
  activeViewId: string;
  onSelectView: (id: string) => void;
  onCreateView?: (name: string, icon?: string) => void;
  onUpdateView?: (id: string, patch: { name?: string; icon?: string }) => void;
  onDeleteView?: (id: string) => void;
  /** 当前视图含未保存改动（active pill 显示琥珀点 + 右键「保存当前改动」） */
  isDirty?: boolean;
  onSaveCurrentView?: () => void;
  aiId?: string;
  /** 新建面板提交按钮文案 */
  createLabel?: string;
  /** 编辑面板提交按钮文案 */
  saveLabel?: string;
  nameLabel?: string;
  iconLabel?: string;
}

export function OIssueViews({
  views,
  activeViewId,
  onSelectView,
  onCreateView,
  onUpdateView,
  onDeleteView,
  isDirty = false,
  onSaveCurrentView,
  aiId,
  createLabel = '创建',
  saveLabel = '保存',
  nameLabel = '视图名称',
}: OIssueViewsProps) {
  const [editorFor, setEditorFor] = useState<'new' | string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [draftIcon, setDraftIcon] = useState('star');
  const nameRef = useRef<HTMLInputElement>(null);

  const openEditor = (mode: 'new' | string) => {
    const view = mode === 'new' ? null : views.find((v) => v.id === mode);
    setDraftName(view?.name ?? '');
    setDraftIcon(view?.icon ?? 'star');
    setEditorFor(mode);
  };
  const submitEditor = () => {
    const name = draftName.trim();
    if (!name) return;
    if (editorFor === 'new') onCreateView?.(name, draftIcon);
    else if (editorFor) onUpdateView?.(editorFor, { name, icon: draftIcon });
    setEditorFor(null);
  };

  const pillItems = (view: OViewEntry, active: boolean): ContextMenuItem[] => [
    ...(active && isDirty && onSaveCurrentView
      ? [{ label: '保存当前改动到视图', icon: <Save className="size-3.5" />, onSelect: () => onSaveCurrentView() }]
      : []),
    { label: '编辑名称与图标', icon: <Pencil className="size-3.5" />, onSelect: () => openEditor(view.id) },
    ...(view.builtIn
      ? []
      : [{ label: '删除视图', icon: <Trash2 className="size-3.5" />, danger: true, onSelect: () => onDeleteView?.(view.id) }]),
  ];

  return (
    <div className="flex min-w-0 items-center gap-1.5 overflow-x-auto" data-ai-component={aiId ? `${aiId}.views` : undefined}>
      {views.map((view) => {
        const active = view.id === activeViewId;
        const Icon = view.icon ? O_VIEW_ICONS[view.icon] : undefined;
        return (
          <div key={view.id} className="relative inline-flex shrink-0">
            <ContextMenu items={pillItems(view, active)} aria-label={`视图操作：${view.name}`}>
              <button
                type="button"
                onClick={() => onSelectView(view.id)}
                title={`${view.name}（右键管理）`}
                aria-label={view.name}
                aria-pressed={active}
                data-ai-action={aiId ? `${aiId}.view.select` : undefined}
                className={cn(
                  'flex h-7 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors select-none',
                  active
                    ? 'border-border bg-card text-foreground shadow-xs font-semibold'
                    : 'border-border/40 bg-transparent text-muted-foreground hover:bg-muted/60 hover:text-foreground',
                )}
              >
                {Icon ? <Icon className="size-3.5 shrink-0 opacity-80" strokeWidth={1.75} /> : null}
                <span className="max-w-32 truncate">{view.name}</span>
                {active && isDirty ? (
                  <span
                    title="包含未保存的筛选或显示改动"
                    className="size-1.5 shrink-0 rounded-full bg-accent-yellow ring-1 ring-accent-yellow/40"
                  />
                ) : null}
              </button>
            </ContextMenu>
            {editorFor === view.id && (
              <ViewEditorPopover
                anchorWidth={168}
                title={nameLabel}
                name={draftName}
                onName={setDraftName}
                icon={draftIcon}
                onIcon={setDraftIcon}
                submitLabel={saveLabel}
                onSubmit={submitEditor}
                onClose={() => setEditorFor(null)}
                nameRef={nameRef}
              />
            )}
          </div>
        );
      })}
      {onCreateView ? (
        <div className="relative inline-flex shrink-0">
          <button
            type="button"
            onClick={() => openEditor('new')}
            aria-label="Add view"
            title="Add view"
            data-ai-action={aiId ? `${aiId}.view.create` : undefined}
            className="flex h-7 shrink-0 items-center justify-center rounded-full border border-dashed border-border/70 px-2 text-xs text-muted-foreground transition-colors hover:border-primary/50 hover:bg-primary/5 hover:text-primary"
          >
            <Plus className="size-3.5" strokeWidth={2} aria-hidden />
          </button>
          {editorFor === 'new' && (
            <ViewEditorPopover
              anchorWidth={200}
              title={nameLabel}
              name={draftName}
              onName={setDraftName}
              icon={draftIcon}
              onIcon={setDraftIcon}
              submitLabel={createLabel}
              onSubmit={submitEditor}
              onClose={() => setEditorFor(null)}
              nameRef={nameRef}
            />
          )}
        </div>
      ) : null}
    </div>
  );
}

function ViewEditorPopover({
  title,
  name,
  onName,
  icon,
  onIcon,
  submitLabel,
  onSubmit,
  onClose,
  nameRef,
}: {
  anchorWidth: number;
  title: string;
  name: string;
  onName: (v: string) => void;
  icon: string;
  onIcon: (v: string) => void;
  submitLabel: string;
  onSubmit: () => void;
  onClose: () => void;
  nameRef: React.RefObject<HTMLInputElement | null>;
}) {
  const icons = useMemo(() => O_VIEW_ICON_KEYS, []);
  return (
    <Popover open onClose={onClose} title={title} width={224} side="bottom" align="start">
      <div className="flex flex-col gap-3">
        <TextField
          ref={nameRef}
          value={name}
          onChange={(e) => onName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              onSubmit();
            }
          }}
          size="sm"
          aria-label={title}
          autoFocus
        />
        <div className="grid grid-cols-8 gap-1" role="listbox" aria-label="Icon">
          {icons.map((key) => {
            const Icon = O_VIEW_ICONS[key];
            const picked = key === icon;
            return (
              <button
                key={key}
                type="button"
                role="option"
                aria-selected={picked}
                title={key}
                onClick={() => onIcon(key)}
                className={cn(
                  'flex size-7 items-center justify-center rounded-md border text-muted-foreground transition-colors',
                  picked
                    ? 'border-primary/50 bg-primary/10 text-primary'
                    : 'border-transparent hover:bg-muted/60 hover:text-foreground',
                )}
              >
                {Icon ? <Icon className="size-3.5" strokeWidth={1.75} /> : null}
              </button>
            );
          })}
        </div>
        <div className="flex justify-end">
          <Button size="sm" onClick={onSubmit} disabled={!name.trim()}>
            {submitLabel}
          </Button>
        </div>
      </div>
    </Popover>
  );
}
