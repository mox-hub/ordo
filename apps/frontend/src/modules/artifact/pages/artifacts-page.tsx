import { InlineNameCell } from '@/shared/components/inline-name-cell';
import type { SortingState } from '@tanstack/react-table';
import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Grid2X2, List, Package, Plus, Search, TableProperties, MoreHorizontal } from 'lucide-react';
import { DataTable, type ColumnDef } from '@/components/aui/o-data-table';
import { Button } from '@/components/aui/button';
import { Select } from '@/components/aui/select';
import { Skeleton } from '@/components/aui/skeleton';
import { TextField } from '@/components/aui/text-field';
import { DropdownMenu } from '@/components/aui/dropdown-menu';
import { IconButton } from '@/components/aui/icon-button';
import { SegmentedControl } from '@/components/aui/segmented-control';
import { DataList, ListDate, ListText } from '@/shared/components/data-list';
import { EmptyState } from '@/shared/components/empty-state';
import { FileTypeIcon } from '@/shared/components/file-type-icon';
import { ArtifactSourceBadge } from '@/shared/components/artifact-source-badge';
import { ArtifactUploadDialog } from '@/shared/components/artifact/artifact-upload-dialog';
import { useArtifacts, useDeleteArtifact, useUpdateArtifact } from '../hooks/use-artifacts';
import type { Artifact } from '../api/artifact-api';
import { useProjectList } from '@/modules/project/hooks/use-project-list';
import { formatBytes } from '@/lib/format';
import { useConfirm } from '@/shared/confirm/use-confirm';
import { toast } from '@/components/aui/toaster';
import { FolderButton, FileCard, SectionHead } from '@/shared/layout/affectui/collection';
import './files.css';

const AI_PAGE = 'artifact-list';

export function ArtifactsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const confirmAction = useConfirm();
  const [params, setParams] = useSearchParams();
  const change = (key: string, value: string) => {
    setParams(
      (prev) => {
        if (value) prev.set(key, value);
        else prev.delete(key);
        if (!['page', 'view'].includes(key)) prev.delete('page');
        return prev;
      },
      { replace: true },
    );
  };
  const page = Math.max(1, parseInt(params.get('page') ?? '1', 10) || 1);
  const setPage = (p: number) => change('page', String(p));
  const projectId = params.get('projectId') || '';
  const key = params.get('kind');
  const kind = key === 'upload' || key === 'execution' ? key : 'all';
  const search = params.get('q') || '';
  const viewMode = params.get('view') || 'grid';
  const [uploadOpen, setUploadOpen] = useState(false);
  const deleteMutation = useDeleteArtifact();
  const {mutateAsync: rename} = useUpdateArtifact();
  const [sorting, setSorting] = useState<SortingState>([]);
  const { data: projectList } = useProjectList({ pageSize: 100 });
  const projects = projectList?.items ?? [];
  const { data, isLoading, isError, refetch } = useArtifacts({
    q: search || undefined,
    kind,
    projectId: projectId || undefined,
    page,
    pageSize: 20,
  });
  const items = data?.data ?? [],
    meta = data?.meta;
  const current = projects.find((p) => p.id === projectId);
  const hasActiveFilters = !!projectId || !!search || kind !== 'all';
  const clearFilters = () => setParams(viewMode === 'grid' ? {} : { view: viewMode }, { replace: true });
  const handleItemClick = (item: Artifact) =>
    navigate('/app/artifacts/' + item.id, { state: { returnTo: '/app/artifacts?' + params.toString() } });
  const actions = (item: Artifact) => [
    { label: t('artifact.menu.open'), onSelect: () => handleItemClick(item) },
    ...(item.kind === 'upload'
      ? [
          {
            label: t('common.delete'),
            danger: true,
            disabled: deleteMutation.isPending,
            onSelect: async () => {
              if (
                !(await confirmAction({
                  title: t('flat.p4FileRemove', { name: item.name }),
                  variant: 'destructive',
                }))
              )
                return;
              try {
                await deleteMutation.mutateAsync(item.id);
                if (items.length === 1 && page > 1) setPage(page - 1);
              } catch (e) {
                toast.error(e instanceof Error ? e.message : t('flat.accFailed'));
              }
            },
          },
        ]
      : []),
  ];
  const columns = useMemo<ColumnDef<Artifact, unknown>[]>(()=>[
    {
      accessorKey: 'name',
      header: t('artifact.columns.name', '名称'),
      cell: ({row:{original:file}}) => {
        const name = <span className="flex min-w-0 items-center gap-2">
          <FileTypeIcon name={file.name} mimeType={file.mimeType}/>
          <span title={file.name} className="truncate">{file.name}</span>
        </span>;
        return file.kind==='upload' ? <InlineNameCell value={file.name} label={t('tablePilot.fileName')}
          onSave={next=>rename({artifactId:file.id,name:next})}>{name}</InlineNameCell> : name;
      },
    },
    {
      accessorKey: 'kind',
      header: t('artifact.columns.kind', '来源'),
      cell: ({ row }) => <ArtifactSourceBadge kind={row.original.kind as Artifact['kind']} />,
    },
    {
      accessorKey: 'issueId',
      header: t('artifact.columns.issue', '归属工单'),
      cell: ({ row }) =>
        row.original.issueId ? (
          <span className="font-mono text-xs">{row.original.issueId.slice(0, 8)}</span>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      accessorKey: 'sizeBytes',
      header: t('artifact.columns.size', '大小'),
      cell: ({ row }) => (
        <span className="font-mono text-xs tabular-nums">
          {row.original.sizeBytes != null ? formatBytes(row.original.sizeBytes) : '—'}
        </span>
      ),
    },
    {
      id: 'updatedAt',
      accessorKey: 'updatedAt',
      header: t('artifact.columns.updatedAt', '更新时间'),
      cell: ({ row }) => <ListDate value={row.original.updatedAt} />,
    },
  ],[t, rename]);
  return (
    <div
      className="ui-as-page p4-main p4-files"
      data-ai-page={AI_PAGE}
      data-ai-component="artifact-list.shell"
      data-ai-role="page"
    >
      <header className="p4-title">
        <div>
          <h1 className="ui-as-page-title">{t('artifact.title')}</h1>
          <p className="ui-as-page-sub">{t('flat.p4FileIntro')}</p>
        </div>
        <Button
          size="sm"
          icon={<Plus size={14} />}
          data-ai-action="artifact.artifact-list.upload.click"
          onClick={() => setUploadOpen(true)}
          disabled={!projects.length && !projectId}
        >
          {t('artifact.list.upload')}
        </Button>
      </header>
      {projects.length > 0 && (viewMode==='table' ? (
        <div className="my-3 flex items-center gap-2">
          <Select size="sm" aria-label={t('flat.p4ChooseProject')} value={projectId || 'all'}
            onChange={id=>change('projectId',id==='all'?'':id)}
            options={[{value:'all',label:t('tablePilot.allProjects')},...projects.map(p=>({value:p.id,label:p.name}))]}/>
        </div>
      ) : (
        <>
          <SectionHead
            title={t('flat.p4Group')}
            count={projectList?.total}
            right={
              projects.length > 4 ? (
                <Select
                  size="sm"
                  aria-label={t('flat.p4ChooseProject')}
                  value={projectId || 'all'}
                  onChange={(id) => change('projectId', id === 'all' ? '' : id)}
                  options={[
                    { value: 'all', label: t('flat.p4AllProjects') },
                    ...projects.map((p) => ({ value: p.id, label: p.name })),
                  ]}
                />
              ) : projectId ? (
                <Button size="sm" variant="ghost" onClick={() => change('projectId', '')}>
                  {t('flat.p4AllProjects')}
                </Button>
              ) : null
            }
          />
          <div className="ui-as-folders">
            {projects.slice(0, 4).map((p, i) => (
              <FolderButton
                key={p.id}
                name={p.name}
                meta={p.projectCode || t('project.type.' + p.type)}
                index={i}
                selected={projectId === p.id}
                onOpen={() => change('projectId', projectId === p.id ? '' : p.id)}
              />
            ))}
          </div>
        </>
      ))}
      <div data-ai-component="artifacts.list.context-bar" data-ai-role="filter">
        <SectionHead
          title={current?.name || t('flat.p4AllFiles')}
          count={meta?.total}
          left={
            <SegmentedControl
              size="sm"
              variant="buttons"
              value={kind}
              onChange={(v) => change('kind', v === 'all' ? '' : v)}
              aria-label={t('flat.p4Source')}
              options={[
                { value: 'all', label: t('common.all') },
                { value: 'upload', label: t('artifact.kind.upload') },
                { value: 'execution', label: t('artifact.kind.execution') },
              ]}
            />
          }
          right={
            <>
              <TextField
                size="sm"
                value={search}
                prefix={<Search size={14} />}
                className="p4-search"
                placeholder={t('artifact.filter.searchPlaceholder')}
                onChange={(e) => change('q', e.target.value)}
              />
              <SegmentedControl
                size="sm"
                variant="buttons"
                value={viewMode}
                onChange={(v) => change('view', v)}
                aria-label={t('flat.p4Display')}
                options={[
                  { value: 'grid', label: t('flat.p4Grid'), icon: <Grid2X2 size={14} /> },
                  { value: 'list', label: t('flat.p4List'), icon: <List size={14} /> },
                  {
                    value: 'table',
                    label: t('viewDisplay.views.table'),
                    icon: <TableProperties size={14} />,
                  },
                ]}
              />
            </>
          }
        />
      </div>
      <div className="mt-4">
        {isLoading ? (
          <div className="ui-as-folders">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} height={156} />
            ))}
          </div>
        ) : isError ? (
          <EmptyState
            title={t('flat.p4Lost')}
            action={
              <Button variant="secondary" onClick={() => refetch()}>
                {t('common.retry')}
              </Button>
            }
          />
        ) : !items.length ? (
          <EmptyState
            icon={Package}
            title={t('artifact.list.empty')}
            action={
              hasActiveFilters ? (
                <Button variant="secondary" onClick={clearFilters}>
                  {t('flat.p4Clear')}
                </Button>
              ) : page > 1 ? (
                <Button onClick={() => setPage(1)}>{t('flat.p4AllFiles')}</Button>
              ) : undefined
            }
          />
        ) : viewMode === 'grid' ? (
          <div className="ui-as-folder-files ui-as-file-grid">
            {items.map((item) => {
              const ext = item.name.includes('.')
                ? item.name.split('.').at(-1)?.slice(0, 6).toUpperCase()
                : undefined;
              const type = ext === 'PDF' ? 'PDF' : ['CSV', 'XLSX', 'XLS'].includes(ext || '') ? 'XLS' : 'DOC';
              return (
                <div className="p4-file-tile" key={item.id}>
                  <FileCard
                    file={{ name: item.name, type, extension: ext }}
                    onOpen={() => handleItemClick(item)}
                    meta={
                      <span className="ui-as-folder-meta">
                        {[
                          t('artifact.kind.' + item.kind),
                          item.sizeBytes != null && formatBytes(item.sizeBytes),
                          item.versionsCount != null &&
                            t('artifact.list.versions', { count: item.versionsCount }),
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    }
                  />
                  <DropdownMenu
                    align="end"
                    items={actions(item)}
                    trigger={({ triggerProps }) => (
                      <IconButton
                        {...triggerProps}
                        label={t('flat.p4MoreFiles') + ' · ' + item.name}
                        size="sm"
                        icon={<MoreHorizontal size={15} />}
                      />
                    )}
                  />
                </div>
              );
            })}
          </div>
        ) : viewMode === 'list' ? (
          <DataList
            items={items}
            loading={isLoading}
            emptyMessage={t('artifact.list.empty', '暂无产物')}
            emptyDescription={t(
              'artifact.list.emptyDescription',
              '上传文件，或派发 AI 任务——执行产生的文件会自动出现在这里',
            )}
            emptyIcon={Package}
            renderLeading={(item) => (
              <span className="flex min-w-0 items-center gap-2">
                <FileTypeIcon name={item.name} mimeType={item.mimeType} />
                <span className="truncate text-sm font-medium text-foreground">{item.name}</span>
              </span>
            )}
            renderTrailing={(item) => (
              <span className="flex items-center gap-3">
                <ArtifactSourceBadge kind={item.kind as Artifact['kind']} />
                {item.sizeBytes != null && (
                  <span className="w-16 text-right font-mono text-xs tabular-nums text-muted-foreground">
                    {formatBytes(item.sizeBytes)}
                  </span>
                )}
                <ListDate value={item.updatedAt} />
                <ListText className="w-14 text-right text-xs text-muted-foreground">
                  {t('artifact.list.versions', {
                    defaultValue: '{{count}} 个版本',
                    count: item.versionsCount ?? 0,
                  })}
                </ListText>
              </span>
            )}

            onItemClick={handleItemClick}
            onItemContextMenu={actions}
          />
        ) : (
          <DataTable
            className="work-grid files-grid"
            caption={t('tablePilot.artifactTable')}
            compactColumns={['name','kind']}
            sorting={sorting}
            onSortingChange={setSorting}
            onRowContextMenu={actions}
            columns={columns}
            data={items}
            getRowId={(row) => row.id}
            onRowClick={handleItemClick}
            emptyContent={t('artifact.list.empty', '暂无产物')}
            manualPagination={
              meta
                ? {
                    page: meta.page,
                    pageSize: meta.pageSize,
                    total: meta.total,
                    onPageChange: setPage,
                  }
                : undefined
            }
          />
        )}

        {viewMode !== 'table' && meta && meta.totalPages > 1 && (
          <div className="flex items-center justify-end gap-3 py-4">
            <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
              {t('flat.accPrev')}
            </Button>
            <span>
              {meta.page} / {meta.totalPages}
            </span>
            <Button
              variant="secondary"
              size="sm"
              disabled={page >= meta.totalPages}
              onClick={() => setPage(page + 1)}
            >
              {t('flat.accNext')}
            </Button>
          </div>
        )}
      </div>
      <ArtifactUploadDialog
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        projectId={projectId || (projects.length === 1 ? projects[0].id : '')}
        projects={projects}
      />
    </div>
  );
}
