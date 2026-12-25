/**
 * PromptEditor - 提示词编辑/查看复用组件（CAP-A-24 + 增强 A/B + 2026-09-30 形态修订）
 *
 * 分层提示词（系统/项目/执行者/团队/任务）的统一编辑与查看形态：
 * - 编辑态：固定宽度 + 固定高度（初始高度可传，标准缺省 240px），底部拖拽手柄
 *   调高（160~800px），只竖向滚动、永不横向滚动（长行/代码块自动换行不截断）。
 *   内部为 MarkdownLiveEditor 块级「输入即渲染」所见即所得（点哪编哪，
 *   非活跃块恒为渲染态）。
 * - 左上角 meta 行：字符数 · 预计 token（字符/4 粗估）。
 *   ADR-023 定位重审：注入开关徽标与「AI 起草」入口已随提示词治理退役删除。
 * - 默认提示词（defaultValue）：value 为空时回落展示 defaultValue（不做任何
 *   设置即保留默认提示词）；清空内容即回到默认。编辑回写的仍是实值。
 * - 只读态（readOnly）：MarkdownView 纯渲染 + meta 行——系统级提示词
 *   内置资产唯一查看形态（无写端点，前端不提供改写通道）；maxHeight 限高内滚。
 * - 受控组件：value/onChange 由调用方持有，保存时机（自动/手动）由调用方定。
 */
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/aui/button';
import { cn } from '@/lib/utils';
import { MarkdownLiveEditor } from './markdown-live-editor';
import { MarkdownView } from './markdown-view';

/**
 * token 粗估：字符/4 向上取整（预览数值仅供感知量级，不是精确计费）。
 */
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

/** 编辑态标准固定高度（height prop 缺省值，也是「按标准做」的基准档） */
const DEFAULT_EDITOR_HEIGHT = 240;
/** 拖拽调高的下限/上限 */
const MIN_EDITOR_HEIGHT = 160;
const MAX_EDITOR_HEIGHT = 800;

/** 代码块/长行强制换行的容器级覆盖：PromptEditor 内永不出现横向滚动 */
const NO_HORIZONTAL_SCROLL =
  'min-w-0 overflow-x-hidden [&_pre]:break-words [&_pre]:overflow-x-hidden [&_pre]:whitespace-pre-wrap';

export interface PromptEditorProps {
  value: string;
  onChange?: (value: string) => void;
  readOnly?: boolean;
  placeholder?: string;
  /** 默认提示词：value 为空时回落展示（不做任何设置即保留默认）；清空即回到默认 */
  defaultValue?: string;
  /** 空内容占位输入区的初始行数 */
  rows?: number;
  className?: string;
  /**
   * 编辑态初始固定高度（数值 px，标准缺省 240）；底部拖拽手柄可调高。
   * 只读态高度仍由 maxHeight 控制（maxHeight 仅作用于只读态）。
   */
  height?: number;
  /** 只读态查看器最大高度（数值 px 或 CSS 长度串；false/'none' 不限制；缺省 360px） */
  maxHeight?: number | string | false | null;
  /** 底部动作区（保存/撤销等，仅编辑态显示） */
  actions?: React.ReactNode;
}

/** 左上角 meta 行：字符数 · 预计 token。
 * ADR-023 定位重审：注入开关徽标（usePromptConfig）已随提示词治理退役删除。 */
function PromptEditorMeta({ value }: { value: string }) {
  return (
    <div
      className="flex items-center gap-2.5 px-0.5"
      data-ai-component="shared.prompt-editor.meta"
    >
      <CharTokenStats value={value} />
    </div>
  );
}

function CharTokenStats({ value }: { value: string }) {
  const { t } = useTranslation();
  return (
    <span className="text-xs tabular-nums text-muted-foreground/60">
      {t('promptEditor.metaStats', {
        chars: value.length,
        tokens: estimateTokens(value),
      })}
    </span>
  );
}

export function PromptEditor({
  value,
  onChange,
  readOnly = false,
  placeholder,
  defaultValue,
  rows = 5,
  className,
  height = DEFAULT_EDITOR_HEIGHT,
  maxHeight = 360,
  actions,
}: PromptEditorProps) {
  const { t } = useTranslation();
  const effectiveValue = value.trim() ? value : (defaultValue ?? '');

  // 编辑态高度：初始 = height prop，拖拽后为用户值（clamp 160~800）
  const [editorHeight, setEditorHeight] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef({ y: 0, h: height });

  const resolvedMaxHeight =
    maxHeight === false || maxHeight === null || maxHeight === 'none'
      ? undefined
      : typeof maxHeight === 'number'
        ? `${maxHeight}px`
        : maxHeight;

  const startDrag = (e: React.PointerEvent) => {
    e.preventDefault();
    dragStartRef.current = { y: e.clientY, h: editorHeight ?? height };
    setDragging(true);
  };

  useEffect(() => {
    if (!dragging) return;
    const onMove = (e: PointerEvent) => {
      const delta = Number(e.clientY) - dragStartRef.current.y;
      if (Number.isNaN(delta)) return;
      const next = dragStartRef.current.h + delta;
      setEditorHeight(
        Math.min(MAX_EDITOR_HEIGHT, Math.max(MIN_EDITOR_HEIGHT, next)),
      );
    };
    const onUp = () => setDragging(false);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [dragging]);

  if (readOnly) {
    return (
      <div
        className={cn(
          'rounded-xl border border-border bg-muted/20 px-3 py-2.5',
          className,
        )}
        data-ai-component="shared.prompt-editor.readonly"
      >
        <PromptEditorMeta value={effectiveValue} />
        <div
          className={cn('overflow-y-auto overscroll-contain pr-1', NO_HORIZONTAL_SCROLL)}
          style={{ maxHeight: resolvedMaxHeight }}
        >
          {effectiveValue.trim() ? (
            <MarkdownView content={effectiveValue} />
          ) : (
            <p className="text-sm text-muted-foreground/60">
              {placeholder ?? t('promptEditor.empty')}
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={cn('space-y-1.5', className)} data-ai-component="shared.prompt-editor">
      <PromptEditorMeta value={effectiveValue} />
      {/* 固定高度编辑器：只竖向滚动，底部手柄拖拽调高 */}
      <div
        className={cn(
          'min-w-0 overflow-y-auto overscroll-contain rounded-xl border border-border bg-background px-3 py-2.5',
          NO_HORIZONTAL_SCROLL,
        )}
        style={{ height: `${editorHeight ?? height}px` }}
        data-ai-component="shared.prompt-editor.body"
      >
        <MarkdownLiveEditor
          value={effectiveValue}
          onChange={onChange ?? (() => {})}
          placeholder={placeholder}
          rows={rows}
          maxHeight={false}
          className="bg-background"
        />
      </div>
      <div
        role="separator"
        aria-label={t('promptEditor.resizeHandle')}
        aria-orientation="horizontal"
        onPointerDown={startDrag}
        className="group -mt-0.5 flex h-2.5 cursor-row-resize touch-none items-center justify-center"
        data-ai-component="shared.prompt-editor.resize"
        data-ai-action="shared.prompt-editor.resize.drag"
      >
        <span className="h-0.5 w-10 rounded-full bg-border transition-colors group-hover:bg-muted-foreground/60" />
      </div>
      <div className="flex items-center justify-end gap-2 px-0.5">
        <div className="flex items-center gap-1">{actions}</div>
      </div>

    </div>
  );
}
