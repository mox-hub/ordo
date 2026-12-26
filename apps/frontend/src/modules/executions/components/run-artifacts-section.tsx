import { useState } from 'react';
import { ChevronRight, PackageOpen } from 'lucide-react';
import { ODetailSection } from '@/components/aui/o-detail-section';
import { FileTypeIcon } from '@/shared/components/file-type-icon';
import { useArtifacts } from '@/modules/artifact/hooks/use-artifacts';
import type { Artifact } from '@/modules/artifact/api/artifact-api';
import { ArtifactPreviewDialog } from '@/shared/components/artifact/artifact-preview-dialog';
import { formatBytes } from '@/lib/format';
import { useTranslation } from '@/hooks/useTranslation';

/**
 * 执行详情产出区块（CAP-A-32 批二）：本次执行自动登记的变更文件产物，
 * 点击开预览（代码/图片读执行现场源文件）。无产物不占位。
 * 批 9 affectui 化：DetailSection（semantic 冻结件）→ o-detail-section 换壳；
 * 行尾「预览此版本」由嵌套 Button（button 套 button 非法 DOM）改为安静文字提示，
 * 预览动线保持整行点击不变。
 */

const INTEGRATION_BADGE: Record<string, { label: string; className: string }> = {
  'pending-review': {
    label: '未合入',
    className: 'bg-accent-yellow-light text-accent-yellow',
  },
  merged: {
    label: '已合入',
    className: 'bg-accent-green-light text-accent-green',
  },
  rejected: {
    label: '已拒绝',
    className: 'bg-accent-red-light text-accent-red',
  },
};

export function RunArtifactsSection({
  executionId,
  metadata,
}: {
  executionId: string;
  metadata?: Record<string, unknown> | null;
}) {
  const { t } = useTranslation();
  const [previewing, setPreviewing] = useState<Artifact | null>(null);
  const { data, isLoading } = useArtifacts({ executionId, pageSize: 50 });
  const items = data?.data ?? [];
  const integration = (metadata?.integration as { status?: string } | undefined)?.status;
  const integrationBadge = integration ? INTEGRATION_BADGE[integration] : undefined;

  if (!isLoading && items.length === 0) {
    return null;
  }

  return (
    <>
      <ODetailSection
        icon={<PackageOpen className="size-3.5" />}
        title={t('artifact.section.title', '产物')}
        count={items.length}
        collapsible={false}
        headerClassName="px-4"
        action={
          integrationBadge ? (
            <span
              className={`rounded-full px-2 py-0.5 text-2xs font-semibold ${integrationBadge.className}`}
            >
              {integrationBadge.label}
            </span>
          ) : undefined
        }
      >
        <ul className="flex flex-col">
          {items.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => setPreviewing(item)}
                data-ai-component="executions.run-details.artifact-row"
                data-ai-action="executions.run-details.artifact-row.click"
                className="group flex w-full items-center gap-2.5 px-4 py-1.5 text-left transition-colors hover:bg-muted/50"
              >
                <FileTypeIcon name={item.name} mimeType={item.mimeType} />
                <span className="min-w-0 flex-1 truncate font-mono text-xs text-muted-foreground">
                  {item.logicalPath}
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  {item.sizeBytes != null && (
                    <span className="font-mono text-xs tabular-nums text-muted-foreground">
                      {formatBytes(item.sizeBytes)}
                    </span>
                  )}
                  <span className="flex items-center text-2xs text-muted-foreground/60 transition-colors group-hover:text-muted-foreground">
                    {t('artifact.versions.preview', '预览此版本')}
                    <ChevronRight className="size-3" />
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </ODetailSection>

      <ArtifactPreviewDialog
        artifact={previewing}
        open={previewing !== null}
        onOpenChange={(open) => {
          if (!open) setPreviewing(null);
        }}
      />
    </>
  );
}
