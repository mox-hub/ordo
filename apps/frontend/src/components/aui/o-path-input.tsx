/**
 * o-path-input —— 绝对路径输入件（aui 自建件，D3 登记制，批 10；批 14 实体收编）。
 *
 * 来源：patterns path-input 收编（批 14 出依赖），真实现 = @mox-hub/patterns dist
 * chunk-DEYM5G7H 等价改写（逐行为对照），依赖替换 aui 同名件 + 本地类型收编
 * （dist/components/path-input.d.ts 逐字平移）。原 dist 直挂 shim（Electron 壳
 * pick 注入 + react-i18next 文案注入）随 @mox-hub/patterns、@mox-hub/ui 摘除退役。
 *
 * 依赖替换映射（视觉词表对齐裁决）：
 *   - Badge(@mox-hub/ui)：variant outline/secondary → aui tone "neutral"、
 *     destructive → tone "danger"（BADGE_TONE 映射表；aui 词表无边框/灰底分档，
 *     软色 pill 同构）
 *   - Button(@mox-hub/ui)：variant outline → "secondary"（白底浅钮同构），size
 *     icon → icon-only（icon 槽无 children，data-icon-only 方形），size xs → "sm"
 *     （aui 最小档）
 *   - Input/Label(@mox-hub/ui) → 本地裸 <input>/<label>（aui 无同名裸件；aui
 *     text-field 为 label+box 复合件不适用），原 className 串逐字保留
 *   - Spinner(@mox-hub/ui) size="sm" → aui Spinner size={16}（size-4 等值）
 *   - lucide FolderOpen(className size-4) → HugeiconsIcon + FolderOpenIcon
 *     size={16}（16px 等值）
 *   - usePatternTranslate → props.translate 优先，缺省 react-i18next t()（key
 *     不变）；PATH_INPUT_LABELS 中文缺省表逐字保留作资源缺失兜底（主仓
 *     zh-CN/en 资源 path-input 命名空间齐全）
 */
"use client";

import { useState, type ChangeEvent, type ReactNode } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { FolderOpenIcon } from '@hugeicons/core-free-icons';
import { useTranslation } from 'react-i18next';

import { Badge, type BadgeTone } from '@/components/aui/badge';
import { Button } from '@/components/aui/button';
import { Spinner } from '@/components/aui/spinner';
import { invoke, isDesktopShellAvailable } from '@/shared/types/electron-api';
import { cn } from '@/lib/utils';

/** 文案覆写契约（原 @mox-hub/patterns lib/translate.d.ts 逐字平移）。
 *  translate(key) / translate(key, fallback) / translate(key, { name: value })，
 *  模板占位符沿用 i18next 的 {{name}} 语法。 */
type PatternTranslate = (
  key: string,
  fallbackOrOptions?: string | Record<string, unknown>,
) => string;

/** 系统选择器请求：库内不直连桌面壳桥，由消费方注入 pick 实现。 */
export interface PathPickRequest {
  kind: 'directory' | 'file';
  title?: string;
  filters?: {
    name: string;
    extensions: string[];
  }[];
}

/** 后端实测校验结果（与 WorkspaceValidationResult 同形，机器字段 missing 驱动创建动作） */
export interface PathCheckResult {
  status: 'valid' | 'invalid' | 'unknown';
  error?: string;
  suggestion?: string;
  gitRepoDetected?: boolean;
  /** 路径不存在——onCreate 在场时出现「创建目录」动作 */
  missing?: boolean;
}

export interface PathInputProps {
  /** 受控值（绝对路径） */
  value: string;
  onChange: (next: string) => void;
  /** 选择器种类：目录（默认）或单文件 */
  kind?: 'directory' | 'file';
  /** 字段标签 */
  label?: ReactNode;
  /** helper 说明 */
  description?: ReactNode;
  placeholder?: string;
  /** 输入框 id（表单关联/测试锚点） */
  id?: string;
  /** 远端配置加载中——输入与全部动作禁用 */
  loading?: boolean;
  disabled?: boolean;
  /** 系统选择器窗口标题；缺省按 kind 取组件文案 */
  pickerTitle?: string;
  /** 单文件选择器扩展名过滤（仅 Windows 有意义，按平台条件传入） */
  pickerFilters?: {
    name: string;
    extensions: string[];
  }[];
  /** 后端验证（入参 = 输入框当前值）；不传则无验证钮与状态徽标 */
  onValidate?: (path: string) => Promise<PathCheckResult>;
  /** 失效建目录（仅 kind='directory' 且验证结果 missing 时出现在动作区） */
  onCreate?: (path: string) => Promise<PathCheckResult>;
  /** 已存记录的验证回显（来自 DB，如 workspace.validationStatus）——无即时结果时展示 */
  savedStatus?: 'valid' | 'invalid' | 'unknown' | null;
  savedValidatedAt?: string | null;
  /** 输入框文体（等宽等）；仅作用于输入框 */
  inputClassName?: string;
  /** 系统选择器入口；不传则隐藏选择按钮（纯 web / 库消费方默认无壳桥）。 */
  pick?: (request: PathPickRequest) => Promise<string | null>;
  /** 文案覆写（默认 zh-CN；主仓 i18n 适配层集中传入 t() 包装）。 */
  translate?: PatternTranslate;
}

/** PATH_INPUT_LABELS —— dist chunk-DEYM5G7H 中文缺省表逐字保留（react-i18next
 *  资源缺失时的兜底，与原 usePatternTranslate("pathInput", …) 缺省词表同值）。 */
const PATH_INPUT_LABELS: Record<string, string> = {
  'path-input.pickFile': '选择文件…',
  'path-input.pickDirectory': '选择目录…',
  'path-input.status.unknown': '未验证',
  'path-input.status.checking': '验证中…',
  'path-input.status.creating': '创建中…',
  'path-input.status.valid': '路径有效',
  'path-input.status.invalid': '无效',
  'path-input.savedAt': '已于 {{time}} 验证',
  'path-input.actionFailed': '操作失败：{{message}}',
  'path-input.action.validate': '验证',
  'path-input.action.create': '创建目录',
};

/** @mox-hub/ui Badge variant → aui BadgeTone 映射（outline/secondary 均灰 pill，
 *  destructive 软红同构 aui danger）。 */
const BADGE_TONE: Record<'outline' | 'secondary' | 'destructive', BadgeTone> = {
  outline: 'neutral',
  secondary: 'neutral',
  destructive: 'danger',
};

/** @mox-hub/ui Input 内核样式（dist chunk-PSPGE767，controlSize 缺省 md）逐字保留。 */
const INPUT_CLASS =
  'w-full min-w-0 rounded-md border border-input bg-transparent px-2.5 py-1 text-base shadow-xs transition-[color,box-shadow] outline-none file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:bg-input/30 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40';

/** @mox-hub/ui Label 内核样式（dist chunk-5ARRIRQV）逐字保留。 */
const LABEL_CLASS =
  'flex items-center gap-2 text-sm leading-none font-medium select-none group-data-disabled:pointer-events-none group-data-disabled:opacity-50 peer-disabled:cursor-not-allowed peer-disabled:opacity-50';

async function pickWithDesktopShell(request: PathPickRequest): Promise<string | null> {
  const result = await invoke<{ path: string | null }>(
    request.kind === 'file' ? 'choose_file' : 'choose_directory',
    { title: request.title, filters: request.filters },
  );
  return result.path ?? null;
}

export function OPathInput({
  value,
  onChange,
  kind = 'directory',
  label,
  description,
  placeholder,
  id,
  loading = false,
  disabled = false,
  pickerTitle,
  pickerFilters,
  onValidate,
  onCreate,
  savedStatus = null,
  savedValidatedAt = null,
  inputClassName,
  pick: pickProp,
  translate,
}: PathInputProps) {
  const { t: i18nT } = useTranslation();
  // translate 契约：props.translate 优先，缺省 react-i18next（原 shim 注入行为等价；
  // PATH_INPUT_LABELS 兜底即原 createTranslator 缺省词表行为）。
  const t: PatternTranslate =
    translate ??
    ((key, fallbackOrOptions) =>
      typeof fallbackOrOptions === 'string'
        ? i18nT(key, fallbackOrOptions)
        : i18nT(key, { defaultValue: PATH_INPUT_LABELS[key], ...(fallbackOrOptions ?? {}) }));
  const pick = pickProp ?? (isDesktopShellAvailable() ? pickWithDesktopShell : undefined);
  const [check, setCheck] = useState<PathCheckResult | null>(null);
  const [phase, setPhase] = useState<'idle' | 'checking' | 'creating'>('idle');
  const [actionError, setActionError] = useState<string | null>(null);
  const canPick = Boolean(pick);
  const busy = phase !== 'idle';
  const allDisabled = disabled || loading;
  const resetResult = () => {
    setCheck(null);
    setActionError(null);
  };
  const handlePick = async () => {
    if (!pick) return;
    try {
      const path = await pick({
        kind,
        title: pickerTitle ?? (kind === 'file' ? t('path-input.pickFile') : t('path-input.pickDirectory')),
        filters: pickerFilters,
      });
      if (path) {
        resetResult();
        onChange(path);
      }
    } catch {
    }
  };
  const runAction = async (
    phaseName: 'checking' | 'creating',
    action: (path: string) => Promise<PathCheckResult>,
  ) => {
    if (!value.trim()) return;
    setPhase(phaseName);
    setActionError(null);
    try {
      setCheck(await action(value.trim()));
    } catch (err) {
      setCheck(null);
      setActionError(err instanceof Error ? err.message : String(err));
    } finally {
      setPhase('idle');
    }
  };
  const showCreate = kind === 'directory' && !!onCreate && check?.missing === true;
  let statusVariant: 'outline' | 'secondary' | 'destructive' = 'outline';
  let statusLabel = t('path-input.status.unknown');
  if (phase === 'checking') {
    statusLabel = t('path-input.status.checking');
  } else if (phase === 'creating') {
    statusLabel = t('path-input.status.creating');
  } else if (check) {
    if (check.status === 'valid') {
      statusVariant = 'secondary';
      statusLabel = t('path-input.status.valid');
    } else {
      statusVariant = 'destructive';
      statusLabel = t('path-input.status.invalid');
    }
  } else if (savedStatus) {
    if (savedStatus === 'valid') {
      statusVariant = 'secondary';
      statusLabel = t('path-input.status.valid');
    } else if (savedStatus === 'invalid') {
      statusVariant = 'destructive';
      statusLabel = t('path-input.status.invalid');
    }
  }
  const showStatusRow = busy || !!check || !!savedStatus;
  return (
    <div data-slot="path-input" className="space-y-1.5">
      {label ? (
        <label data-slot="label" className={LABEL_CLASS} htmlFor={id}>
          {label}
        </label>
      ) : null}
      <div className="flex gap-2">
        <input
          data-slot="input"
          data-control-size="default"
          id={id}
          value={value}
          onChange={(e: ChangeEvent<HTMLInputElement>) => {
            resetResult();
            onChange(e.target.value);
          }}
          placeholder={placeholder}
          disabled={allDisabled}
          className={cn(INPUT_CLASS, inputClassName)}
        />
        {canPick ? (
          <Button
            type="button"
            variant="secondary"
            onClick={handlePick}
            disabled={allDisabled}
            title={pickerTitle ?? (kind === 'file' ? t('path-input.pickFile') : t('path-input.pickDirectory'))}
            aria-label={pickerTitle ?? (kind === 'file' ? t('path-input.pickFile') : t('path-input.pickDirectory'))}
            icon={<HugeiconsIcon icon={FolderOpenIcon} size={16} />}
          />
        ) : null}
      </div>
      {description ? <p className="text-xs text-muted-foreground">{description}</p> : null}
      {showStatusRow ? (
        <div className="flex items-center gap-2">
          <Badge tone={BADGE_TONE[statusVariant]}>
            {busy ? <Spinner size={16} className="text-muted-foreground" /> : null}
            {statusLabel}
          </Badge>
          {!check && !busy && savedValidatedAt ? (
            <span className="text-xs text-muted-foreground">
              {t('path-input.savedAt', { time: new Date(savedValidatedAt).toLocaleString() })}
            </span>
          ) : null}
        </div>
      ) : null}
      {check?.status === 'invalid' && (check.error || check.suggestion) ? (
        <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2">
          {check.error ? <p className="text-xs text-destructive">{check.error}</p> : null}
          {check.suggestion ? <p className="mt-0.5 text-xs text-muted-foreground">{check.suggestion}</p> : null}
        </div>
      ) : null}
      {actionError ? (
        <p className="text-xs text-destructive" role="alert">
          {t('path-input.actionFailed', { message: actionError })}
        </p>
      ) : null}
      {onValidate || showCreate ? (
        <div className="flex gap-2">
          {onValidate ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => runAction('checking', onValidate)}
              disabled={allDisabled || busy || !value.trim()}
            >
              {t('path-input.action.validate')}
            </Button>
          ) : null}
          {showCreate ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => (onCreate ? runAction('creating', onCreate) : undefined)}
              disabled={allDisabled || busy || !value.trim()}
            >
              {t('path-input.action.create')}
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
