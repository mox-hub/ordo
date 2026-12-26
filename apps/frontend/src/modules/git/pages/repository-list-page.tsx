/**
 * 仓库列表页（批 11 affectui screens 化重写）。
 *
 * 版式参考：D:/workspace/affectui/screens/files.tsx / agent-releases.tsx（中贴合：安静头部 +
 * 计数 + 工具行 + 高密列表）。骨架清偿：PageShell / PageHeader / ToolbarRow / HeaderActionButton /
 * QuickCardsToggle / AsyncState / IconStack 消费退役；布局 = screens 安静头部（h-12）+
 * 工具行（h-10）+ 主区自滚动。筛选从旧 ToolbarRow 下拉菜单迁移为条件条口径
 * （providers/projects 多值，is 算子）；已保存视图快照键 `toolbar-views:repository-list-page`
 * 与旧件一致，旧版 providers/projectIds 数组快照合成 is 条件兜底。
 * data-ai 协议：aiPage（git.repository-list.main）/ context-bar / stats-toggle /
 * bind-repository 值逐字保留。
 */
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  FolderGit2,
  GitFork,
  Globe,
  Plus,
  RefreshCw,
  SearchX,
  Settings,
  Trash2,
  XCircle,
} from 'lucide-react';
import { FavoriteToggle } from '@/shared/components/favorite-toggle';
import { StatsCard } from '@/shared/components/stats-card';
import {
  DataList,
  ListActionButton,
  ListChip,
  ListDate,
  ListIcon,
  ListText,
} from '@/shared/components/data-list';
import { EmptyState } from '@/shared/components/empty-state';
import { Spinner } from '@/components/aui/spinner';
import { Button } from '@/components/aui/button';
import { OIssueViews } from '@/components/aui/o-issue-views';
import {
  OFilterCascadeButton,
  OFilterChipsRow,
  normalizeFilterSelection,
  type FilterCondition,
  type FilterFieldDef,
} from '@/components/aui/o-issue-filter';
import type { ContextMenuItem as MenuItem } from '@/components/aui/context-menu';
import { useConfirm } from '@/shared/confirm/use-confirm';
import { usePersistentToggle } from '@/shared/hooks/use-persistent-toggle';
import { toast } from '@/components/aui/toaster';
import { cn } from '@/lib/utils';
import { BindRepositoryDialog } from '../components/bind-repository-dialog';
import {
  useRepositories,
  useDeleteRepository,
  useUpdateRepository,
} from '../hooks/use-repositories';
import { useGitToolStatus } from '../hooks/use-git-tool';
import type { GitToolStatusData } from '../api/git-api';
import type { Repository } from '../api/git-api';
import { useProjectList } from '@/modules/project/hooks/use-project-list';
import { getEntityIcon } from '@/shared/entity-icons/entity-icons';
import { TONE_TEXT_CLASS } from '@/shared/status/status-visuals';
import { CORE_AI_PAGE_IDS } from '@/shared/layout/ai-identifiers';
import { useIssueViews } from '@/modules/issue/hooks/use-issue-views';

const PROVIDER_OPTIONS = ['github', 'gitlab', 'bitbucket'] as const;

const AI_PAGE = 'git.repository-list';
const REPOSITORY_ENTITY = getEntityIcon('repository');

export function RepositoryListPage() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const confirmAction = useConfirm();

  const [showBindDialog, setShowBindDialog] = useState(false);
  const [search, setSearch] = useState('');
  const [conditions, setConditions] = useState<FilterCondition[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const stats = usePersistentToggle('repository-list-page.stats');

  const { data: repositories, isLoading, error, refetch } = useRepositories();
  const { data: gitToolStatus, isLoading: isGitLoading } = useGitToolStatus();
  const { data: projects } = useProjectList();
  const deleteRepository = useDeleteRepository();
  const updateRepository = useUpdateRepository();

  const repositoryList = useMemo(() => repositories ?? [], [repositories]);

  // 已保存视图：快照记忆搜索 + 双维度筛选（useIssueViews = 旧 useToolbarViews 移植，
  // acceptance-list-page 同款跨模块复用；持久化键不变，既有已存视图无缝延续）
  const toolbar = useIssueViews({
    key: 'repository-list-page',
    defaults: [
      {
        id: 'all',
        name: t('git.allRepositories'),
        icon: 'list',
        builtIn: true,
        snapshot: { search: '', providers: [] as string[], projectIds: [] as string[] },
      },
    ],
    onApply: (snapshot) => {
      const snap = (snapshot ?? {}) as Partial<{
        search: string;
        providers: string[];
        projectIds: string[];
      }>;
      setSearch(snap.search ?? '');
      // 旧版 providers/projectIds 数组快照合成 is 条件兜底（新快照为条件条原样）
      setConditions(
        ([
          ['provider', normalizeFilterSelection(snap.providers)],
          ['project', normalizeFilterSelection(snap.projectIds)],
        ] as const).flatMap(([fieldId, values]) =>
          values.length > 0
            ? [{ id: `legacy-${fieldId}`, fieldId, operator: 'is' as const, values }]
            : [],
        ),
      );
    },
  });
  const { updateActiveSnapshot } = toolbar;
  useEffect(() => {
    updateActiveSnapshot({ search, conditions });
  }, [updateActiveSnapshot, search, conditions]);

  const providerSets = useMemo(() => {
    const include = conditions.filter((c) => c.fieldId === 'provider' && c.operator === 'is').flatMap((c) => c.values);
    const exclude = conditions.filter((c) => c.fieldId === 'provider' && (c.operator === 'isNot' || c.operator === 'notInclude')).flatMap((c) => c.values);
    return { include, exclude };
  }, [conditions]);
  const projectSets = useMemo(() => {
    const include = conditions.filter((c) => c.fieldId === 'project' && c.operator === 'is').flatMap((c) => c.values);
    const exclude = conditions.filter((c) => c.fieldId === 'project' && (c.operator === 'isNot' || c.operator === 'notInclude')).flatMap((c) => c.values);
    return { include, exclude };
  }, [conditions]);

  const overview = useMemo(() => {
    const total = repositoryList.length;
    const withLocal = repositoryList.filter((r) => r.localPath).length;
    const withRemote = repositoryList.filter((r) => r.remoteUrl).length;
    const providerCount = new Set(repositoryList.map((r) => r.provider).filter(Boolean)).size;
    return { total, withLocal, withRemote, providerCount };
  }, [repositoryList]);

  const filteredRepositories = useMemo(() => {
    const normalizedQuery = search.trim().toLowerCase();
    return repositoryList.filter((repository) => {
      if (providerSets.include.length && (!repository.provider || !providerSets.include.includes(repository.provider))) {
        return false;
      }
      if (providerSets.exclude.includes(repository.provider ?? '')) return false;
      if (projectSets.include.length && !projectSets.include.includes(repository.projectId)) return false;
      if (projectSets.exclude.includes(repository.projectId)) return false;
      if (!normalizedQuery) return true;
      const haystack =
        `${repository.name} ${repository.localPath ?? ''} ${repository.remoteUrl ?? ''} ${repository.defaultBranch ?? ''}`.toLowerCase();
      return haystack.includes(normalizedQuery);
    });
  }, [search, providerSets, projectSets, repositoryList]);

  const activeFilterCount =
    (search.trim() ? 1 : 0) +
    (providerSets.include.length || providerSets.exclude.length ? 1 : 0) +
    (projectSets.include.length || projectSets.exclude.length ? 1 : 0);

  // 筛选字段定义（客户端全量过滤，计数 hint 不造假——省略）
  const filterFields = useMemo<FilterFieldDef[]>(
    () => [
      {
        id: 'provider',
        label: t('git.allProviders'),
        operators: ['is', 'isNot'],
        options: PROVIDER_OPTIONS.map((p) => ({ value: p, label: p })),
      },
      {
        id: 'project',
        label: t('git.filter.projects'),
        operators: ['is', 'isNot'],
        searchable: true,
        options: (projects?.items ?? []).map((project) => ({ value: project.id, label: project.name })),
      },
    ],
    [t, projects],
  );

  const handleDelete = async (repo: Repository) => {
    const ok = await confirmAction({
      title: t('git.deleteRepository'),
      description: t('git.confirmDelete', { name: repo.name }),
      confirmText: t('common.delete'),
      cancelText: t('common.cancel'),
      variant: 'destructive',
    });
    if (!ok) return;
    try {
      await deleteRepository.mutateAsync(repo.id);
      toast.success(t('git.repositoryDeleted', { name: repo.name }));
    } catch {
      toast.error(t('git.deleteRepositoryFailed', { name: repo.name }));
    }
  };

  const handleBatchDelete = async (selected: Repository[], close: () => void) => {
    const ok = await confirmAction({
      title: t('git.deleteRepository'),
      description: t('git.batchDeleteConfirm', { count: selected.length }),
      confirmText: t('common.delete'),
      cancelText: t('common.cancel'),
      variant: 'destructive',
    });
    if (!ok) return;
    close();
    await Promise.allSettled(selected.map((repo) => deleteRepository.mutateAsync(repo.id)));
    setSelectedIds(new Set());
    refetch();
  };

  const handleRefresh = async (repo: Repository) => {
    try {
      await updateRepository.mutateAsync({ repoId: repo.id, dto: {} });
      toast.success(t('git.toast.refreshed'));
      refetch();
    } catch {
      toast.error(t('git.toast.refreshFailed'));
    }
  };

  const rowMenu = (repo: Repository): MenuItem[] => [
    {
      label: t('common.refresh'),
      icon: <RefreshCw className="size-3.5" />,
      onSelect: () => handleRefresh(repo),
    },
    {
      label: t('git.menu.settings'),
      icon: <Settings className="size-3.5" />,
      onSelect: () => navigate(`/app/repositories/${repo.id}/settings`),
    },
    {
      label: t('common.delete'),
      icon: <Trash2 className="size-3.5" />,
      danger: true,
      divider: true,
      onSelect: () => handleDelete(repo),
    },
  ];

  // 空态由页面接管（页面层级标准）：仓库池为空走 A 类整页空态，筛选后为空走 C 类；
  // EmptyState 必须直挂下方 flex-1 素块容器——经 DataList emptyMessage 渲染会被
  // 其自动高度根元素隔断 h-full，整页空态回落 min-h-100 只占半屏
  const emptyState =
    repositoryList.length === 0 ? (
      <EmptyState
        variant="page"
        icon={FolderGit2}
        title={t('git.noRepositories')}
        description={t('git.noRepositoriesHint')}
        action={
          <Button onClick={() => setShowBindDialog(true)}>
            <Plus className="size-3.5" />
            {t('git.bindRepository.title')}
          </Button>
        }
      />
    ) : (
      <EmptyState
        icon={SearchX}
        title={t('git.filter.noMatch')}
        description={t('git.filter.noMatchHint')}
        action={
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setSearch('');
              setConditions([]);
            }}
          >
            {t('common.filterClear', '清除筛选')}
          </Button>
        }
      />
    );

  return (
    <div
      className="flex min-h-0 flex-1 flex-col overflow-hidden bg-content-bg text-content-text"
      data-ai-page={CORE_AI_PAGE_IDS.repositoryList}
      data-ai-component={`${AI_PAGE}.shell`}
      data-ai-role="page"
    >
      {/* Header（screens 安静头部：实体图标 + 标题 + 计数 + 动作） */}
      <header className="flex h-12 shrink-0 items-center gap-3 px-5 [box-shadow:inset_0_-0.5px_0_var(--border)]">
        <span className={cn('flex size-6 shrink-0 items-center justify-center rounded-md', TONE_TEXT_CLASS[REPOSITORY_ENTITY.tone])}>
          <REPOSITORY_ENTITY.icon className="size-4" />
        </span>
        <h1 className="truncate text-sm font-medium leading-normal text-foreground">
          {t('git.title')}
        </h1>
        <span className="shrink-0 text-xs font-normal tabular-nums text-muted-foreground/70">
          {filteredRepositories.length}
        </span>
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          <FavoriteToggle label={t('git.title').toString().trim()} aiId={AI_PAGE} />
          <Button
            variant="ghost"
            size="sm"
            icon={<BarChart3 className="size-3.5" />}
            title={t('common.stats', '统计')}
            aria-pressed={stats.visible}
            className="text-muted-foreground"
            data-ai-component="git.repository-list.stats-toggle"
            data-ai-action="git.repository-list.stats-toggle.click"
            onClick={stats.toggle}
          >
            {t('common.stats', '统计')}
          </Button>
          <Button
            size="sm"
            icon={<Plus className="size-3.5" />}
            data-ai-component="git.repository-list.header.bind-repository"
            data-ai-action="git.repository-list.header.bind-repository.click"
            data-ai-role="submit"
            onClick={() => setShowBindDialog(true)}
          >
            {t('git.bindRepository.title')}
          </Button>
        </div>
      </header>

      {/* 统计卡区（默认隐藏，页头幽灵按钮切换） */}
      {stats.visible ? (
        <div className="shrink-0 border-b border-border/60 bg-background px-5 py-4">
          <StatsCard
            items={[
              { key: 'total', value: overview.total, label: t('git.stats.total'), icon: REPOSITORY_ENTITY.icon, tone: 'blue' },
              { key: 'local', value: overview.withLocal, label: t('git.stats.local'), icon: FolderGit2, tone: 'green' },
              { key: 'remote', value: overview.withRemote, label: t('git.stats.remote'), icon: Globe, tone: 'purple' },
              { key: 'providers', value: overview.providerCount, label: t('git.stats.providers'), icon: GitFork, tone: 'gray' },
            ]}
            columns={4}
          />
        </div>
      ) : null}

      {/* Toolbar（screens 安静工具行：视图 pills | 筛选/搜索 | Git 工具状态 + 刷新） */}
      <header
        className="flex h-10 w-full shrink-0 items-center gap-3 border-b border-border/60 bg-background px-5"
        data-ai-component={`${AI_PAGE}.context-bar`}
        data-ai-role="filter"
      >
        <OIssueViews
          aiId={AI_PAGE}
          views={toolbar.views}
          activeViewId={toolbar.activeViewId}
          onSelectView={toolbar.selectView}
          onCreateView={toolbar.createView}
          onUpdateView={toolbar.updateView}
          onDeleteView={toolbar.deleteView}
          isDirty={toolbar.isDirty}
          onSaveCurrentView={toolbar.saveCurrentToActive}
        />
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <GitStatusPill
            status={gitToolStatus}
            isLoading={isGitLoading}
            onSettingsClick={() => navigate('/app/settings')}
          />
          <Button
            variant="ghost"
            size="sm"
            icon={<RefreshCw className="size-3.5" />}
            aria-label={t('common.refresh')}
            title={t('common.refresh')}
            className="text-muted-foreground"
            onClick={() => refetch()}
          />
          <OFilterCascadeButton
            aiId={AI_PAGE}
            fields={filterFields}
            conditions={conditions}
            onChange={setConditions}
            badge={activeFilterCount}
            search={{ value: search, onChange: setSearch, placeholder: t('git.searchRepositories') }}
            label={t('common.filters', 'Filter')}
          />
        </div>
      </header>

      {/* 筛选条件条（Linear 形态，单开一行；有条件才占行） */}
      {conditions.length > 0 ? (
        <OFilterChipsRow
          aiId={`${AI_PAGE}.filter-chips`}
          className="mx-5 mb-2 mt-2"
          fields={filterFields}
          conditions={conditions}
          onChange={setConditions}
          onSaveToView={() => updateActiveSnapshot({ search, conditions })}
          onSaveAsNewView={(name) => toolbar.createView(name)}
        />
      ) : null}

      {/* 内容区：高密列表；空态由页面统一接管（见 emptyState 注释） */}
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        {!isLoading && filteredRepositories.length === 0 ? (
          emptyState
        ) : error ? (
          <EmptyState
            variant="page"
            icon={XCircle}
            title={error instanceof Error ? error.message : t('git.loadFailedDesc')}
            action={
              <Button variant="secondary" size="sm" onClick={() => refetch()}>
                {t('common.retry', '重试')}
              </Button>
            }
          />
        ) : (
          <div className="w-full">
            <DataList
              items={filteredRepositories}
              loading={isLoading}
              selectable
              selectedIds={selectedIds}
              onSelectionChange={setSelectedIds}
              onItemClick={(repo) => navigate(`/app/repositories/${repo.id}`)}
              onItemContextMenu={rowMenu}
              selectionActions={(selected, close) => (
                <ListActionButton
                  onClick={() => handleBatchDelete(selected as Repository[], close)}
                >
                  <Trash2 className="size-3.5" />
                  {t('common.delete')}
                </ListActionButton>
              )}
              renderLeading={(repo) => (
                <span className="flex min-w-0 items-center gap-2">
                  <ListIcon icon={FolderGit2} className="text-accent-blue" />
                  <ListText className="font-medium">{repo.name}</ListText>
                  {(repo.localPath || repo.remoteUrl) && (
                    <span
                      className="hidden truncate font-mono text-xs text-muted-foreground lg:inline"
                      title={repo.localPath ?? repo.remoteUrl}
                    >
                      {repo.localPath ?? repo.remoteUrl}
                    </span>
                  )}
                </span>
              )}
              renderTrailing={(repo) => (
                <span className="flex shrink-0 items-center gap-3">
                  {repo.project && <span className="text-xs text-muted-foreground">{repo.project.name}</span>}
                  {repo.provider && <ListChip>{repo.provider}</ListChip>}
                  {repo.defaultBranch && (
                    <span className="hidden items-center gap-1 text-xs text-muted-foreground sm:flex">
                      <REPOSITORY_ENTITY.icon className="size-3" />
                      {repo.defaultBranch}
                    </span>
                  )}
                  <ListDate value={repo.updatedAt} />
                </span>
              )}
            />
          </div>
        )}
      </div>

      {/* Bind Repository Dialog */}
      {projects && projects.items.length > 0 && (
        <BindRepositoryDialog
          open={showBindDialog}
          onOpenChange={setShowBindDialog}
          projectId={projects.items[0]?.id}
          onSuccess={() => refetch()}
        />
      )}
    </div>
  );
}

// Git 工具状态胶囊（工具行附加动作位，功能保持）
interface GitStatusPillProps {
  status?: GitToolStatusData;
  isLoading: boolean;
  onSettingsClick: () => void;
}

function GitStatusPill({ status, isLoading, onSettingsClick }: GitStatusPillProps) {
  if (isLoading) {
    return (
      <span className="flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">
        <Spinner className="size-3" />
        <span>Git…</span>
      </span>
    );
  }
  if (!status) {
    return (
      <button
        type="button"
        onClick={onSettingsClick}
        className="flex items-center gap-1.5 rounded-full bg-accent-red/10 px-2.5 py-1 text-xs font-medium text-accent-red transition-colors hover:bg-accent-red/20"
      >
        <XCircle className="size-3" />
        <span>Git</span>
      </button>
    );
  }
  if (status.available) {
    return (
      <button
        type="button"
        onClick={onSettingsClick}
        title={`Git ${status.version ?? ''}`.trim()}
        className="flex items-center gap-1.5 rounded-full bg-accent-green/10 px-2.5 py-1 text-xs font-medium text-accent-green transition-colors hover:bg-accent-green/20"
      >
        <CheckCircle2 className="size-3" />
        <span>Git</span>
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={onSettingsClick}
      title={status.suggestion ?? status.error}
      className={cn(
        'flex items-center gap-1.5 rounded-full bg-accent-yellow/10 px-2.5 py-1 text-xs font-medium',
        'text-accent-yellow transition-colors hover:bg-accent-yellow/20',
      )}
    >
      <AlertTriangle className="size-3" />
      <span>Git</span>
    </button>
  );
}
