/**
 * 产物详情页（CAP-A-32，批 9 affectui screens 化重写）：主栏 = 分级预览器 + 版本账；
 * 右栏 = 属性（类型/大小/指纹/时间）与溯源（工单/项目/文档/执行）。
 *
 * 骨架清偿：DetailPageFrame / SubPageToolbar / AsyncState 消费退役；布局 = screens
 * 详情母版自绘（OSubPageToolbar + 主区自滚动 max-w-4xl + 右栏 360px 发丝边框，
 * 批 7 task-detail-page 同款；双栏走白名单 grid-cols-[1fr_360px]）。
 * data-ai 协议：aiPage/sub-page-toolbar/download 值逐字保留。
 */
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Download, ExternalLink, Package } from 'lucide-react';
import { OSubPageToolbar } from '@/components/aui/o-subpage-toolbar';
import { PropertyRow, PropsCard } from '@/shared/components/property-panel';
import { Button } from '@/components/aui/button';
import { Spinner } from '@/components/aui/spinner';
import { EmptyState } from '@/shared/components/empty-state';
import { cn } from '@/lib/utils';
import { FileTypeIcon } from '@/shared/components/file-type-icon';
import { ArtifactSourceBadge } from '@/components/semantic/artifact-source-badge';
import { FilePreviewer } from '@/shared/components/artifact/file-previewer';
import { ArtifactVersionList } from '@/shared/components/artifact/artifact-version-list';
import { ArtifactPreviewDialog } from '@/shared/components/artifact/artifact-preview-dialog';
import { useArtifactDetail, useArtifactVersions } from '@/modules/artifact/hooks/use-artifacts';
import { artifactApi, type Artifact } from '@/modules/artifact/api/artifact-api';
import { formatBytes, formatDateTime } from '@/lib/format';

const AI_PAGE = 'artifact-artifact-detail';

export function ArtifactDetailPage() {
  const { artifactId } = useParams<{ artifactId: string }>();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { data: artifact, isLoading, isError } = useArtifactDetail(artifactId);
  const { data: versions } = useArtifactVersions(artifactId);
  const [previewing, setPreviewing] = useState<{ artifact: Artifact; version: number } | null>(
    null,
  );
  const [asideHidden, setAsideHidden] = useState(false);
  const [propsCollapsed, setPropsCollapsed] = useState(false);
  const [lineageCollapsed, setLineageCollapsed] = useState(false);

  const handleDownload = async (target: Artifact) => {
    const blob = await artifactApi.fetchBlob(target.id);
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = target.name;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };

  const executionVersion = versions?.find((v) => v.executionId);

  return (
    <>
      <div
        className="flex min-h-0 flex-1 flex-col overflow-hidden bg-content-bg text-content-text"
        data-ai-page={AI_PAGE}
        data-ai-component={`${AI_PAGE}.shell`}
        data-ai-role="page"
      >
        <OSubPageToolbar
          aiId="artifacts.detail"
          backLabel={t('common.back', '返回')}
          breadcrumbs={[
            { label: t('artifact.title', '产物'), to: '/app/artifacts' },
            ...(artifact ? [{ label: artifact.name }] : []),
          ]}
          titleIcon={<Package className="size-4" />}
          actions={
            artifact?.kind === 'upload' ? (
              <Button
                variant="secondary"
                size="sm"
                data-ai-action="artifact.artifact-detail.download.click"
                onClick={() => void handleDownload(artifact)}
              >
                <Download className="size-3.5" />
                {t('artifact.preview.download', '下载')}
              </Button>
            ) : undefined
          }
          sidebar={{ open: !asideHidden, onToggle: () => setAsideHidden((v) => !v) }}
        />

        {/* 双栏：主区自滚动 + 居中宽档；右栏 360px 发丝边框（screens 详情母版，批 7 同款） */}
        <div
          className={cn(
            'min-h-0 flex-1 overflow-hidden',
            asideHidden ? 'flex' : 'grid grid-cols-[1fr_360px]',
          )}
        >
          <div className="flex min-w-0 flex-1 flex-col overflow-y-auto">
            <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-6 py-4">
              {isLoading ? (
                <div className="flex flex-1 items-center justify-center gap-2 text-sm text-muted-foreground">
                  <Spinner className="text-accent-blue" />
                  {t('common.loading', '加载中')}
                </div>
              ) : isError || !artifact ? (
                <EmptyState
                  variant="page"
                  icon={Package}
                  title={t('artifact.detail.notFound', '产物不存在或已被删除')}
                  action={
                    <Button variant="secondary" size="sm" onClick={() => navigate('/app/artifacts')}>
                      {t('common.back', '返回')}
                    </Button>
                  }
                />
              ) : (
                <div className="flex flex-col gap-4">
                  <div className="flex min-h-96 flex-col">
                    <FilePreviewer artifact={artifact} />
                  </div>
                  <ArtifactVersionList
                    artifact={artifact}
                    onPreviewVersion={(version) => setPreviewing({ artifact, version })}
                  />
                </div>
              )}
            </div>
          </div>

          {!asideHidden && (
            <aside className="shrink-0 overflow-y-auto border-l border-border/60 bg-background/50 backdrop-blur-md">
              <div className="flex flex-col gap-3 px-3 py-3">
                <PropsCard
                  title={t('artifact.aside.properties', '属性')}
                  icon={<Package className="size-3" />}
                  collapsed={propsCollapsed}
                  onToggleCollapse={() => setPropsCollapsed((v) => !v)}
                >
                  {artifact ? (
                    <>
                      <PropertyRow
                        label={t('artifact.aside.name', '名称')}
                        icon={<FileTypeIcon name={artifact.name} mimeType={artifact.mimeType} />}
                      >
                        <span className="break-all text-sm">{artifact.name}</span>
                      </PropertyRow>
                      <PropertyRow label={t('artifact.aside.kind', '来源')}>
                        <ArtifactSourceBadge kind={artifact.kind as Artifact['kind']} />
                      </PropertyRow>
                      <PropertyRow label={t('artifact.aside.type', '类型')}>
                        <span className="font-mono text-xs">
                          {artifact.mimeType ?? t('artifact.preview.unknownType', '未知类型')}
                        </span>
                      </PropertyRow>
                      <PropertyRow label={t('artifact.aside.size', '大小')}>
                        <span className="font-mono text-xs tabular-nums">
                          {artifact.sizeBytes != null ? formatBytes(artifact.sizeBytes) : '—'}
                        </span>
                      </PropertyRow>
                      <PropertyRow label={t('artifact.aside.checksum', '指纹 (SHA-256)')}>
                        <span
                          className="font-mono text-xs break-all"
                          title={artifact.checksum ?? undefined}
                        >
                          {artifact.checksum
                            ? `${artifact.checksum.slice(0, 16)}…`
                            : t('artifact.aside.checksumSkipped', '未计算')}
                        </span>
                      </PropertyRow>
                      <PropertyRow label={t('artifact.aside.createdAt', '创建时间')}>
                        <span className="text-xs">{formatDateTime(artifact.createdAt)}</span>
                      </PropertyRow>
                      <PropertyRow label={t('artifact.aside.updatedAt', '更新时间')}>
                        <span className="text-xs">{formatDateTime(artifact.updatedAt)}</span>
                      </PropertyRow>
                    </>
                  ) : null}
                </PropsCard>

                <PropsCard
                  title={t('artifact.aside.lineage', '溯源')}
                  icon={<ExternalLink className="size-3" />}
                  collapsed={lineageCollapsed}
                  onToggleCollapse={() => setLineageCollapsed((v) => !v)}
                >
                  {artifact?.issueId && (
                    <PropertyRow label={t('artifact.aside.issue', '归属工单')}>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => navigate(`/app/issues/${artifact.issueId}`)}
                      >
                        <span className="font-mono text-xs">{artifact.issueId.slice(0, 8)}</span>
                        <ExternalLink className="size-3" />
                      </Button>
                    </PropertyRow>
                  )}
                  {executionVersion?.executionId && (
                    <PropertyRow label={t('artifact.aside.execution', '来源执行')}>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => navigate('/app/executions')}
                      >
                        <span className="font-mono text-xs">
                          {executionVersion.commitSha?.slice(0, 7) ??
                            executionVersion.executionId.slice(0, 8)}
                        </span>
                        <ExternalLink className="size-3" />
                      </Button>
                    </PropertyRow>
                  )}
                  {/* document 来源分支已随文档管理退役（2026-12） */}
                  {artifact && !artifact.issueId && !executionVersion?.executionId && (
                    <p className="text-xs text-muted-foreground">
                      {t('artifact.aside.lineageEmpty', '人工上传产物')}
                    </p>
                  )}
                </PropsCard>
              </div>
            </aside>
          )}
        </div>
      </div>

      {/* 历史版本预览（版本列表「预览此版」入口） */}
      <ArtifactPreviewDialog
        artifact={previewing?.artifact ?? null}
        version={previewing?.version}
        open={previewing !== null}
        onOpenChange={(open) => {
          if (!open) setPreviewing(null);
        }}
      />
    </>
  );
}
