/**
 * 产物列表页（CAP-A-32，批 9 affectui screens 化重写）：双源统一视图（upload/execution；
 * document 源已随文档管理退役），list/table 双视图 + 项目/kind 筛选 + 上传入口。
 *
 * 版式参考：D:/workspace/affectui/screens/files.tsx（中贴合：安静头部 + 计数 + 工具行 +
 * 列表区）；数据层 hooks/api 零改动复用（服务端分页/筛选契约原样）。
 * 骨架清偿：PageShell / ToolbarRow 消费退役；布局 = screens 版式自绘 flex 链 +
 * aui 件（OFilterCascadeButton / OFilterChipsRow / SegmentedControl / DataList /
 * DataTable(o-data-table)）。筛选从旧多选下拉迁移为条件条口径（is 算子），
 * 服务端参数（kind/projectId/q）仍为单值直传契约。
 */
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { List, Package, Plus, TableProperties } from 'lucide-react';
import type { ColumnDef } from '@/components/aui/o-data-table';
import { Button } from '@/components/aui/button';
import { SegmentedControl } from '@/components/aui/segmented-control';
import {
  DataList,
  ListDate,
  ListText,
} from '@/shared/components/data-list';
import { DataTable } from '@/components/aui/o-data-table';
import { FileTypeIcon } from '@/shared/components/file-type-icon';
import { ArtifactSourceBadge } from '@/components/semantic/artifact-source-badge';
import { ArtifactUploadDialog } from '@/shared/components/artifact/artifact-upload-dialog';
import {
  OFilterCascadeButton,
  OFilterChipsRow,
  filterConditionSets,
  type FilterCondition,
  type FilterFieldDef,
} from '@/components/aui/o-issue-filter';
import { useArtifacts, useDeleteArtifact } from '@/modules/artifact/hooks/use-artifacts';
import type { Artifact, ArtifactKind } from '@/modules/artifact/api/artifact-api';
import { useProjectList } from '@/modules/project/hooks/use-project-list';
import { formatBytes, formatNumber } from '@/lib/format';
import { getEntityIcon } from '@/shared/entity-icons/entity-icons';
import { TONE_TEXT_CLASS } from '@/shared/status/status-visuals';
import { cn } from '@/lib/utils';

const AI_PAGE = 'artifact-list';
/** 页头实体图标：统一从 entity-icons 注册表取（规范 v0） */
const ARTIFACT_ENTITY = getEntityIcon('artifact');

/**
 * 产物列表页。kind/project 筛选走条件条（is 算子），搜索直达服务端 q 参数。
 */
export function ArtifactsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [conditions, setConditions] = useState<FilterCondition[]>([]);
  const [viewMode, setViewMode] = useState('list');
  const [page, setPage] = useState(1);
  const [uploadOpen, setUploadOpen] = useState(false);
  const deleteMutation = useDeleteArtifact();

  const projectsQuery = useProjectList();
  const projects = useMemo(() => projectsQuery.data?.items ?? [], [projectsQuery.data]);

  // kind/project 条件集合（服务端单值契约：include 单值直传，多值由客户端兜底口径外不做——
  // 列表接口 kind/projectId 为单值参数，与旧版单选语义一致）
  const kindSets = useMemo(() => filterConditionSets(conditions, 'kind'), [conditions]);
  const projectSets = useMemo(() => filterConditionSets(conditions, 'project'), [conditions]);

  const { data, isLoading } = useArtifacts({
    q: search || undefined,
    kind: kindSets.include.length === 1 ? (kindSets.include[0] as ArtifactKind) : 'all',
    projectId: projectSets.include.length === 1 ? projectSets.include[0] : undefined,
    page,
    pageSize: 20,
  });
  const items = data?.data ?? [];
  const meta = data?.meta;

  // 筛选字段定义（值面板与条件条共用；列表接口分页拉取，计数 hint 不造假——省略）
  const filterFields = useMemo<FilterFieldDef[]>(
    () => [
      {
        id: 'kind',
        label: t('artifact.filter.kindGroup', '来源类型'),
        icon: <Package className="size-3.5" />,
        operators: ['is', 'isNot'],
        options: [
          { value: 'upload', label: t('artifact.kind.upload', '上传') },
          { value: 'execution', label: t('artifact.kind.execution', '执行产物') },
        ],
      },
      {
        id: 'project',
        label: t('artifact.filter.projectGroup', '项目'),
        icon: <Package className="size-3.5 text-accent-blue" />,
        operators: ['is', 'isNot'],
        searchable: true,
        options: projects.map((p) => ({ value: p.id, label: p.name })),
      },
    ],
    [t, projects],
  );

  const hasActiveFilters = search.trim() !== '' || conditions.some((c) => c.values.length > 0);

  // document 来源已随文档管理退役（2026-12）：产物只剩 upload / execution，一律进详情页
  const handleItemClick = (item: Artifact) => {
    navigate(`/app/artifacts/${item.id}`);
  };

  const clearFilters = () => {
    setSearch('');
    setConditions([]);
    setPage(1);
  };

  const columns: ColumnDef<Artifact, unknown>[] = [
    {
      accessorKey: 'name',
      header: t('artifact.columns.name', '名称'),
      cell: ({ row }) => (
        <span className="flex items-center gap-2">
          <FileTypeIcon name={row.original.name} mimeType={row.original.mimeType} />
          <span className="truncate">{row.original.name}</span>
        </span>
      ),
    },
    {
      accessorKey: 'kind',
      header: t('artifact.columns.kind', '来源'),
      cell: ({ row }) => (
        <ArtifactSourceBadge kind={row.original.kind as Artifact['kind']} />
      ),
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
  ];

  return (
    <div
      className="flex min-h-0 flex-1 flex-col overflow-hidden bg-content-bg text-content-text"
      data-ai-page={AI_PAGE}
      data-ai-component={`${AI_PAGE}.shell`}
      data-ai-role="page"
    >
      {/* Header（screens 安静头部：实体图标 + 标题 + 计数 + 动作） */}
      <header className="flex h-12 shrink-0 items-center gap-3 px-5 [box-shadow:inset_0_-0.5px_0_var(--border)]">
        <span className={cn('flex size-6 shrink-0 items-center justify-center rounded-md', TONE_TEXT_CLASS[ARTIFACT_ENTITY.tone])}>
          <ARTIFACT_ENTITY.icon className="size-4" />
        </span>
        <h1 className="flex items-baseline gap-2 truncate text-sm font-medium leading-normal text-foreground">
          <span>{t('artifact.title', '产物')}</span>
          <span className="text-xs font-normal tabular-nums text-muted-foreground/70">
            {t('artifact.metrics.total', '产物总数')}{' '}
            <span className="tabular-nums">{formatNumber(meta?.total ?? 0)}</span>
          </span>
        </h1>
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          <Button
            size="sm"
            icon={<Plus className="size-3.5" />}
            data-ai-action="artifact.artifact-list.upload.click"
            onClick={() => setUploadOpen(true)}
          >
            {t('artifact.list.upload', '上传产物')}
          </Button>
        </div>
      </header>

      {/* Toolbar（screens 安静工具行：视图样式 | 筛选/搜索；旧页无已保存视图，功能口径持平） */}
      <header
        className="flex h-10 w-full shrink-0 items-center gap-3 border-b border-border/60 bg-background px-5"
        data-ai-component="artifacts.list.context-bar"
        data-ai-role="filter"
      >
        <SegmentedControl<string>
          size="sm"
          variant="buttons"
          value={viewMode}
          onChange={(v) => setViewMode(v)}
          options={[
            { value: 'list', label: t('viewDisplay.views.list', '列表'), icon: <List className="size-3.5" /> },
            { value: 'table', label: t('viewDisplay.views.table', '表格'), icon: <TableProperties className="size-3.5" /> },
          ]}
          aria-label={t('viewDisplay.display', 'Display')}
        />
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <OFilterCascadeButton
            aiId="artifacts.list"
            fields={filterFields}
            conditions={conditions}
            onChange={(next) => {
              setConditions(next);
              setPage(1);
            }}
            badge={conditions.filter((c) => c.values.length > 0).length}
            search={{
              value: search,
              onChange: (v) => {
                setSearch(v);
                setPage(1);
              },
              placeholder: t('artifact.filter.searchPlaceholder', '搜索产物名称…'),
            }}
            label={t('common.filters', 'Filter')}
          />
        </div>
      </header>

      {/* 筛选条件条（Linear 形态，单开一行；有条件才占行） */}
      {conditions.length > 0 ? (
        <OFilterChipsRow
          aiId="artifacts.list.filter-chips"
          className="mx-5 mb-2 mt-2"
          fields={filterFields}
          conditions={conditions}
          onChange={(next) => {
            setConditions(next);
            setPage(1);
          }}
        />
      ) : null}

      {/* 内容区：list = DataList 行；table = o-data-table（服务端分页） */}
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        {viewMode === 'list' ? (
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
                <span className="truncate text-sm font-medium text-foreground">
                  {item.name}
                </span>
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
            onItemContextMenu={(item) => [
              {
                id: 'open',
                label: t('artifact.menu.open', '打开'),
                onSelect: () => handleItemClick(item),
              },
              ...(item.kind === 'upload'
                ? [
                    {
                      id: 'delete',
                      label: t('artifact.menu.delete', '删除'),
                      danger: true,
                      onSelect: () => deleteMutation.mutate(item.id),
                    },
                  ]
                : []),
            ]}
          />
        ) : (
          <DataTable
            columns={columns}
            data={items}
            getRowId={(row) => row.id}
            onRowClick={handleItemClick}
            emptyContent={t('artifact.list.empty', '暂无产物')}
            manualPagination={
              meta && meta.totalPages > 1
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

        {viewMode === 'list' && meta && meta.totalPages > 1 && (
          <div className="flex items-center justify-end gap-2 py-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              {t('common.previousPage', '上一页')}
            </Button>
            <span className="font-mono text-xs tabular-nums text-muted-foreground">
              {meta.page} / {meta.totalPages}
            </span>
            <Button
              variant="secondary"
              size="sm"
              disabled={page >= meta.totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              {t('common.nextPage', '下一页')}
            </Button>
          </div>
        )}

        {!isLoading && items.length === 0 && hasActiveFilters ? (
          <div className="pt-2 text-center">
            <Button variant="secondary" size="sm" onClick={clearFilters}>
              {t('common.filterClear', '清除筛选')}
            </Button>
          </div>
        ) : null}
      </div>

      <ArtifactUploadDialog
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        projectId={projectIdOf(conditions, projects) || projects[0]?.id || ''}
      />
    </div>
  );
}

/** 上传对话框预选项目：当前项目筛选条件优先（单值时），否则回落项目列表首项 */
function projectIdOf(
  conditions: FilterCondition[],
  projects: Array<{ id: string; name: string }>,
): string {
  const sets = filterConditionSets(conditions, 'project');
  const single = sets.include.length === 1 ? sets.include[0] : '';
  return single && projects.some((p) => p.id === single) ? single : '';
}
