import { ArtifactVersionList } from '@/shared/components/artifact/artifact-version-list';
import { useRef, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Download, Upload, PanelRight, ExternalLink } from 'lucide-react';
import { Button } from '@/components/aui/button';
import { IconButton } from '@/components/aui/icon-button';

import { Skeleton } from '@/components/aui/skeleton';
import { toast } from '@/components/aui/toaster';
import { FileTypeIcon } from '@/shared/components/file-type-icon';
import { ArtifactSourceBadge } from '@/shared/components/artifact-source-badge';
import { FilePreviewer } from '@/shared/components/artifact/file-previewer';
import { EmptyState } from '@/shared/components/empty-state';
import { useArtifactDetail, useArtifactVersions, useUploadArtifactVersion } from '../hooks/use-artifacts';
import { artifactApi } from '../api/artifact-api';
import { formatBytes, formatDateTime } from '@/lib/format';
import { FolderHeading } from '@/shared/layout/affectui/collection';
import { Facts } from '@/shared/layout/affectui/inbox';
import { useProjectDetail } from '@/modules/project/hooks/use-project-detail';
import '@/shared/layout/affectui/inbox.css';
import './files.css';

const AI_PAGE = 'artifact-artifact-detail';

export function ArtifactDetailPage() {
  const { artifactId } = useParams<{ artifactId: string }>();
  return <ArtifactReader key={artifactId} id={artifactId} />;
}

function ArtifactReader({ id }: { id?: string }) {
  const { t } = useTranslation();

  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const { data: artifact, isLoading, isError, refetch } = useArtifactDetail(id);
  const {
    data: versions,
    isLoading: loadingVersions,
    isError: versionError,
    refetch: refreshVersions,
  } = useArtifactVersions(id);
  const { data: project } = useProjectDetail(artifact?.projectId);
  const upload = useUploadArtifactVersion();
  const input = useRef<HTMLInputElement>(null);
  const [hidden, setHidden] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const history = [...(versions ?? [])].sort((a, b) => b.version - a.version);
  const version = params.get('version');
  const selected = version === null ? history[0] : history.find((v) => String(v.version) === version);
  const invalid = version != null && !loadingVersions && !selected;
  const back = location.state?.returnTo;
  const returnPath = typeof back === 'string' && back.startsWith('/app/artifacts?') ? back : '/app/artifacts';
  const pick = (v?: number) =>
    setParams(
      (prev) => {
        if (v) prev.set('version', String(v));
        else prev.delete('version');
        return prev;
      },
      { replace: true, state: location.state },
    );
  const download = async () => {
    if (!artifact || invalid || downloading) return;
    setDownloading(true);
    try {
      const blob = await artifactApi.fetchBlob(artifact.id, selected?.version);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.download = artifact.name;
      a.href = url;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch {
      toast.error(t('flat.p4DownloadError'));
    } finally {
      setDownloading(false);
    }
  };
  const addVersion = async (file: File) => {
    if (!id || upload.isPending) return;
    try {
      await upload.mutateAsync({ artifactId: id, file });
      await Promise.all([refetch(), refreshVersions()]);
      pick();
      toast.success(t('common.success'));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t('flat.accFailed'));
    }
  };
  const visible =
    artifact && selected
      ? { ...artifact, sizeBytes: selected.sizeBytes, checksum: selected.checksum }
      : artifact;
  return (
    <div
      className="ui-as-page p4-main p4-reader"
      data-ai-page={AI_PAGE}
      data-ai-component={AI_PAGE + '.shell'}
      data-ai-role="page"
    >
      <header className="p4-file-top" data-ai-component="artifacts.detail.sub-page-toolbar">
        <Link className="ui-as-back" to={returnPath}>
          <ArrowLeft size={14} />
          {t('artifact.title')}
        </Link>
        <IconButton
          icon={<PanelRight size={16} />}
          label={t(hidden ? 'shell.showSidebar' : 'shell.hideSidebar')}
          pressed={!hidden}
          onClick={() => setHidden(!hidden)}
        />
      </header>
      {isLoading ? (
        <Skeleton height={320} />
      ) : isError || !visible ? (
        <EmptyState
          title={t('artifact.detail.notFound')}
          action={
            <Button variant="secondary" onClick={() => refetch()}>
              {t('common.retry')}
            </Button>
          }
        />
      ) : (
        <>
          <FolderHeading
            title={visible.name}
            mark={<FileTypeIcon name={visible.name} mimeType={visible.mimeType} size="md" />}
            actions={
              visible.kind === 'upload' ? (
                <>
                  <input
                    className="hidden"
                    type="file"
                    ref={input}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (f) void addVersion(f);
                    }}
                  />
                  <Button
                    variant="secondary"
                    size="sm"
                    loading={upload.isPending}
                    icon={<Upload size={14} />}
                    disabled={upload.isPending}
                    onClick={() => input.current?.click()}
                    data-ai-action="artifact.upload-version"
                  >
                    {t('flat.p4NewVersion')}
                  </Button>
                  <Button
                    icon={<Download size={14} />}
                    size="sm"
                    loading={downloading}
                    disabled={invalid || downloading || loadingVersions || versionError}
                    data-ai-action="artifact.artifact-detail.download.click"
                    onClick={download}
                  >
                    {t('artifact.preview.download')}
                  </Button>
                </>
              ) : null
            }
          />
          <div className="p4-file-meta">
            <ArtifactSourceBadge kind={visible.kind} />
            {selected && <span>v{selected.version}</span>}
            {visible.sizeBytes != null && <span>{formatBytes(visible.sizeBytes)}</span>}
            {project && <Link to={'/app/projects/' + project.id}>{project.name}</Link>}
          </div>
          <div className="p4-file-layout" data-hidden={hidden || undefined}>
            <article className="p4-preview">
              {loadingVersions ? (
                <Skeleton height={240} />
              ) : versionError ? (
                <EmptyState
                  title={t('flat.p4Lost')}
                  action={<Button onClick={() => refreshVersions()}>{t('common.retry')}</Button>}
                />
              ) : invalid ? (
                <EmptyState
                  title={t('flat.p4BadVersion')}
                  action={<Button onClick={() => pick()}>{t('flat.p4Latest')}</Button>}
                />
              ) : (
                <FilePreviewer
                  key={selected?.version ?? 'current'}
                  artifact={visible}
                  version={selected?.version}
                />
              )}
            </article>
            {!hidden && (
              <aside>
                <ArtifactVersionList
                  artifact={visible}
                  activeVersion={selected?.version}
                  onPreviewVersion={pick}
                  compact
                />
                <h3>{t('flat.p4FileInfo')}</h3>
                <Facts
                  facts={[
                    {
                      label: t('artifact.aside.type'),
                      value: visible.mimeType || visible.name.split('.').at(-1) || '—',
                    },
                    { label: t('artifact.aside.createdAt'), value: formatDateTime(visible.createdAt) },
                    { label: t('artifact.aside.updatedAt'), value: formatDateTime(visible.updatedAt) },
                    {
                      label: t('artifact.aside.checksum'),
                      value: visible.checksum || t('artifact.aside.checksumSkipped'),
                    },
                  ]}
                />
                <h3>{t('artifact.aside.lineage')}</h3>
                {visible.issueId && (
                  <Link className="p4-entry" to={'/app/issues/' + visible.issueId}>
                    {t('flat.inIssue')} <ExternalLink size={14} />
                  </Link>
                )}
                {selected?.executionId && (
                  <Link className="p4-entry" to={'/app/executions?run=' + selected.executionId}>
                    {t('flat.inRun')} {selected.commitSha?.slice(0, 7)}
                    <ExternalLink size={14} />
                  </Link>
                )}
                {!visible.issueId && !selected?.executionId && (
                  <p>{visible.kind === 'upload' ? t('artifact.aside.lineageEmpty') : t('flat.p4Data')}</p>
                )}
              </aside>
            )}
          </div>
        </>
      )}
    </div>
  );
}
