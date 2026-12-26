/**
 * FileTypeIcon 适配器（affectui 批 5B 换芯，2026-12-26）：旧 @mox-hub/patterns file-type-icon → 主仓自持。
 *
 * aui 无文件图标件（aui 图标规约：图标对象由宿主传入）——不硬造，保留旧「扩展名（优先）→
 * MIME（兜底）→ 默认」判定树逐字移植，仅图标源换 @hugeicons/core-free-icons 对象
 * （lucide File* 组件退役；渲染统一 <HugeiconsIcon icon={XxxIcon}/>），tone 语义不变：
 * default=muted · info=accent-blue · warning=accent-yellow · success=accent-green ·
 * danger=destructive（与 @mox-hub/ui TONE_CLASS.text 逐字同源）。
 * 旧 API 保留（name/mimeType/size），消费方只改 import。
 *
 * semantic/ 冻结门禁：适配器实体放 shared/components（跨模块共享组件位）。
 */
import {
  FileArchiveIcon,
  FileAudioIcon,
  FileCodeIcon,
  FileEmptyIcon,
  FileImageIcon,
  FileSpreadsheetIcon,
  FileTextIcon,
  FileVideoIcon,
  Presentation01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { cn } from '@/lib/utils';

export interface FileTypeIconProps {
  /** 文件名（含扩展名），扩展名判定优先 */
  name?: string | null;
  /** MIME 兜底（扩展名无法判定时） */
  mimeType?: string | null;
  size?: 'sm' | 'md';
}

/** tone → 文字色（唯一出口与旧 TONE_CLASS.text 同源） */
const TONE_TEXT_CLASS = {
  default: 'text-muted-foreground',
  info: 'text-accent-blue',
  warning: 'text-accent-yellow',
  success: 'text-accent-green',
  danger: 'text-destructive',
} as const;

type Tone = keyof typeof TONE_TEXT_CLASS;

const CODE_EXTENSIONS = new Set([
  'ts', 'tsx', 'js', 'jsx', 'mjs', 'cjs', 'py', 'go', 'rs', 'java', 'c', 'h', 'cpp', 'hpp',
  'cs', 'rb', 'php', 'swift', 'kt', 'sh', 'bat', 'ps1', 'sql', 'html', 'htm', 'css', 'scss',
  'less', 'json', 'yaml', 'yml', 'toml', 'xml', 'vue', 'svelte', 'graphql', 'prisma',
]);
const IMAGE_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'ico', 'tiff']);
const ARCHIVE_EXTENSIONS = new Set(['zip', '7z', 'rar', 'tar', 'gz', 'tgz', 'bz2']);
const AUDIO_EXTENSIONS = new Set(['mp3', 'wav', 'flac', 'ogg', 'm4a']);
const VIDEO_EXTENSIONS = new Set(['mp4', 'mov', 'avi', 'mkv', 'webm']);

function resolveVisual(name: string | null | undefined, mimeType: string | null | undefined): { icon: typeof FileTextIcon; tone: Tone } {
  const ext = name?.includes('.') ? (name.split('.').pop() ?? '').toLowerCase() : undefined;
  if (ext) {
    if (ext === 'md' || ext === 'mdx' || ext === 'txt' || ext === 'pdf') {
      return { icon: FileTextIcon, tone: ext === 'pdf' ? 'danger' : 'info' };
    }
    if (ext === 'doc' || ext === 'docx' || ext === 'rtf' || ext === 'odt') {
      return { icon: FileTextIcon, tone: 'info' };
    }
    if (ext === 'xls' || ext === 'xlsx' || ext === 'csv' || ext === 'ods') {
      return { icon: FileSpreadsheetIcon, tone: 'success' };
    }
    if (ext === 'ppt' || ext === 'pptx' || ext === 'odp') {
      return { icon: Presentation01Icon, tone: 'warning' };
    }
    if (CODE_EXTENSIONS.has(ext)) return { icon: FileCodeIcon, tone: 'info' };
    if (IMAGE_EXTENSIONS.has(ext)) return { icon: FileImageIcon, tone: 'info' };
    if (ARCHIVE_EXTENSIONS.has(ext)) return { icon: FileArchiveIcon, tone: 'warning' };
    if (AUDIO_EXTENSIONS.has(ext)) return { icon: FileAudioIcon, tone: 'default' };
    if (VIDEO_EXTENSIONS.has(ext)) return { icon: FileVideoIcon, tone: 'default' };
  }
  if (mimeType) {
    if (mimeType.startsWith('image/')) {
      return { icon: mimeType === 'image/svg+xml' ? FileCodeIcon : FileImageIcon, tone: 'info' };
    }
    if (mimeType.startsWith('text/')) return { icon: FileTextIcon, tone: 'info' };
    if (mimeType.startsWith('audio/')) return { icon: FileAudioIcon, tone: 'default' };
    if (mimeType.startsWith('video/')) return { icon: FileVideoIcon, tone: 'default' };
    if (mimeType === 'application/pdf') return { icon: FileTextIcon, tone: 'danger' };
    if (mimeType.includes('zip') || mimeType.includes('compressed')) {
      return { icon: FileArchiveIcon, tone: 'warning' };
    }
  }
  return { icon: FileEmptyIcon, tone: 'default' };
}

/** 文件类型图标（CAP-A-32）：产物列表/预览/上传对话框 leading 图标唯一出口；禁页面自拼 File* 映射 */
export function FileTypeIcon({ name, mimeType, size = 'sm' }: FileTypeIconProps) {
  const { icon, tone } = resolveVisual(name, mimeType);
  return (
    <HugeiconsIcon
      icon={icon}
      aria-hidden
      size={size === 'md' ? 20 : 16}
      className={cn('shrink-0', TONE_TEXT_CLASS[tone])}
    />
  );
}
