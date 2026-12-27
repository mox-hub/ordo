import { useTranslation } from 'react-i18next';
/**
 * Diff 查看器（批 11 affectui 接线重写）。
 *
 * tree-view 语义落地：aui/tree-view（affectui TreeView Clean 拷贝件，批 2~5 物料期入库后
 * 首个消费方）——变更文件平铺卡退役，换目录树（目录折叠 + 引导线 + 文件图标 + 行尾
 * 增删计数 meta），点选文件行在树下展示该文件状态详情（A/D/M/R 徽标 + 增删统计）。
 * 数据零加工：DiffResult.files 逐字段直映射，路径按 / 分组建树（不造不存在的信息）。
 */
import { useMemo, useState } from 'react';
import { Folder } from 'lucide-react';
import { TreeView, type TreeNode } from '@/components/aui/tree-view';
import { FileTypeIcon } from '@/shared/components/file-type-icon';
import type { DiffResult } from '../api/git-api';
import { cn } from '@/lib/utils';

interface DiffViewerProps {
  diff: DiffResult | null;
  loading?: boolean;
}

/** 文件状态 → 徽标字符与语义色（A/D/M/R 与 git status 短格式同源） */
const STATUS_BADGE: Record<string, { label: string; className: string }> = {
  added: { label: 'A', className: 'bg-accent-green text-primary-foreground' },
  deleted: { label: 'D', className: 'bg-accent-red text-primary-foreground' },
  modified: { label: 'M', className: 'bg-accent-yellow text-primary-foreground' },
  renamed: { label: 'R', className: 'bg-accent-purple text-primary-foreground' },
};

interface DiffFile {
  path: string;
  status: string;
  additions?: number;
  deletions?: number;
  changes?: number;
}

/** 变更文件按路径分组建目录树（同目录内保持 API 顺序） */
function buildFileTree(files: DiffFile[]): TreeNode[] {
  const roots: TreeNode[] = [];
  const dirMap = new Map<string, TreeNode>();
  for (const file of files) {
    const parts = file.path.split('/');
    let key = '';
    let container = roots;
    for (let i = 0; i < parts.length - 1; i++) {
      key = key ? `${key}/${parts[i]}` : parts[i];
      let dir = dirMap.get(key);
      if (!dir) {
        dir = {
          id: `dir:${key}`,
          label: parts[i],
          icon: <Folder className="size-3.5" />,
          children: [],
        };
        dirMap.set(key, dir);
        container.push(dir);
      }
      container = dir.children!;
    }
    const badge = STATUS_BADGE[file.status];
    const adds = file.additions ?? 0;
    const dels = file.deletions ?? 0;
    container.push({
      id: `file:${file.path}`,
      label: parts[parts.length - 1],
      icon: <FileTypeIcon name={file.path} />,
      meta: (
        <span className="flex items-center gap-1.5">
          {badge ? (
            <span
              className={cn(
                'flex size-4 items-center justify-center rounded-sm text-3xs font-semibold',
                badge.className,
              )}
            >
              {badge.label}
            </span>
          ) : null}
          {adds > 0 && <span className="text-accent-green">+{adds}</span>}
          {dels > 0 && <span className="text-accent-red">−{dels}</span>}
        </span>
      ),
    });
  }
  return roots;
}

export function DiffViewer({ diff, loading = false }: DiffViewerProps) {
  const { t } = useTranslation();
  const [selectedPath, setSelectedPath] = useState<string | null>(null);

  const files = useMemo(() => diff?.files ?? [], [diff]);
  const tree = useMemo(() => buildFileTree(files), [files]);
  // 首层目录默认展开（树一屏可读，深层折叠）
  const defaultExpanded = useMemo(() => tree.filter((n) => n.children).map((n) => n.id), [tree]);
  const selected = useMemo(
    () => (selectedPath ? files.find((f) => f.path === selectedPath) : undefined),
    [files, selectedPath],
  );

  if (loading) {
    return <div className="p-6 text-center text-muted-foreground">{t('common.loading')}</div>;
  }

  if (!diff || diff.files.length === 0) {
    return <div className="p-6 text-center text-muted-foreground">{t('flat.p4NoDiff')}</div>;
  }

  const selectedBadge = selected ? STATUS_BADGE[selected.status] : undefined;

  return (
    <div className="rounded-xl border border-border bg-card shadow-xs">
      {/* 汇总行（数据保持）：总变更 / 增 / 删 */}
      <div className="flex flex-wrap items-center justify-between border-b border-border/60 px-4 py-2.5">
        <h3 className="text-sm font-medium text-foreground">{t('flat.p4Change')}</h3>
        <div className="flex gap-4 text-sm">
          {diff.totalChanges > 0 && (
            <span className="text-foreground">
              <strong>{diff.totalChanges}</strong>
            </span>
          )}
          {diff.totalAdditions > 0 && (
            <span className="text-accent-green">
              +<strong>{diff.totalAdditions}</strong>
            </span>
          )}
          {diff.totalDeletions > 0 && (
            <span className="text-accent-red">
              -<strong>{diff.totalDeletions}</strong>
            </span>
          )}
        </div>
      </div>

      {/* 变更文件目录树（aui tree-view 首个消费方） */}
      <div className="p-2">
        <TreeView
          items={tree}
          defaultExpanded={defaultExpanded}
          selected={selected ? 'file:' + selected.path : null}
          onSelect={(_, node) => {
            const path = node.id.startsWith('file:') ? node.id.slice(5) : null;
            setSelectedPath(path);
          }}
          emptyText={t('flat.p4NoDiff')}
        />
      </div>

      {/* 点选文件的状态详情行（A/D/M/R 徽标 + 增删统计 + 完整路径） */}
      {selected && (
        <div className="flex flex-wrap items-center gap-2 border-t border-border/60 px-4 py-2.5">
          {selectedBadge ? (
            <span
              className={cn(
                'flex size-5 items-center justify-center rounded-sm text-3xs font-semibold',
                selectedBadge.className,
              )}
            >
              {selectedBadge.label}
            </span>
          ) : null}
          <span className="min-w-0 flex-1 truncate font-mono text-xs text-foreground" title={selected.path}>
            {selected.path}
          </span>
          <span className="flex flex-wrap gap-3 text-xs text-muted-foreground">
            {selected.changes != null && selected.changes > 0 && (
              <span>
                {t('flat.p4Change')} {selected.changes}
              </span>
            )}
            {(selected.additions ?? 0) > 0 && (
              <span className="text-accent-green">+{selected.additions}</span>
            )}
            {(selected.deletions ?? 0) > 0 && <span className="text-accent-red">-{selected.deletions}</span>}
          </span>
        </div>
      )}
    </div>
  );
}
