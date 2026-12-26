/**
 * 团队列表页（批 13 affectui screens 化重写）。
 *
 * 版式参考：D:/workspace/affectui/screens/settings-members.tsx（高贴合 Teams 面：
 * 计数 + 搜索/筛选 + 团队卡）。骨架清偿：PageShell / PageHeader / ToolbarRow /
 * HeaderActionButton / QuickCardsToggle / IconStack / StatsCard(semantic) 消费退役；
 * 布局 = screens 安静头部（h-12）+ 工具行（h-10）+ 主区自滚动。
 * 筛选从旧 ToolbarRow 下拉菜单迁移为条件条口径（OFilterCascadeButton /
 * OFilterChipsRow，单字段 status is 算子）；已保存视图持久化键
 * `toolbar-views:teams-page` 保持——旧快照（q/status/viewMode）读取兼容，
 * 新快照（search/conditions/viewMode）。卡/列表/表格三视图与批量归档等业务零改动。
 */
import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Archive, BarChart3, CheckCircle2, LayoutGrid, List, Plus, TableProperties, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/aui/button';
import { OIssueViews } from '@/components/aui/o-issue-views';
import {
  OFilterCascadeButton,
  OFilterChipsRow,
  filterConditionSets,
  matchesConditionSets,
  normalizeFilterSelection,
  type FilterCondition,
  type FilterFieldDef,
} from '@/components/aui/o-issue-filter';
import { SegmentedControl } from '@/components/aui/segmented-control';
import { FavoriteToggle } from '@/shared/components/favorite-toggle';
import { EmptyState } from '@/shared/components/empty-state';
import { StatsCard } from '@/shared/components/stats-card';
import { DataListSkeleton, ListActionButton } from '@/shared/components/data-list';
import { useConfirm } from '@/shared/confirm/use-confirm';
import { usePersistentToggle } from '@/shared/hooks/use-persistent-toggle';
import { getEntityIcon } from '@/shared/entity-icons/entity-icons';
import { TONE_TEXT_CLASS } from '@/shared/status/status-visuals';
import { useTeams, useArchiveTeam } from '../hooks';
import { useTeamViews } from '../hooks/use-team-views';
import { TeamCard } from '../components/team-card';
import { TeamList, type TeamListItem } from '../components/team-list';
import { TeamTableView } from '../components/team-table-view';
import { TeamCreateDialog } from '../components/team-create-dialog';
import { useAuth } from '@/modules/auth/hooks/use-auth';
import { cn } from '@/lib/utils';

type ViewMode = 'grid' | 'list' | 'table';

const AI_PAGE = 'team-list';
const TEAM_ENTITY = getEntityIcon('team');

export default function TeamsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const confirmDialog = useConfirm();
  // 团队创建是管理员能力（普通用户 POST /teams 403），入口按角色隐藏
  const { isAdmin } = useAuth();

  const [search, setSearch] = useState('');
  const [conditions, setConditions] = useState<FilterCondition[]>([]);
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [showCreate, setShowCreate] = useState(false);
  const stats = usePersistentToggle('teams-page.stats');

  // 深链入口：location.state 携带 openCreate 时自动打开创建弹窗（刷新不重复打开）。
  // 渲染期间检测 state 变化调整 showCreate，replaceState 副作用留在独立 effect。
  const location = useLocation();
  const [prevLocationState, setPrevLocationState] = useState(location.state);
  if (prevLocationState !== location.state) {
    setPrevLocationState(location.state);
    const st = (location.state ?? {}) as { openCreate?: boolean };
    if (st.openCreate) setShowCreate(true);
  }
  useEffect(() => {
    const st = (location.state ?? {}) as { openCreate?: boolean };
    if (st.openCreate) window.history.replaceState({}, '');
  }, [location.state]);

  // 状态条件聚合（include/exclude；单值时直达服务端，多值/排除仅客户端兜底）
  const statusSets = useMemo(() => filterConditionSets(conditions, 'status'), [conditions]);
  const serverStatus =
    statusSets.include.length === 1 && statusSets.exclude.length === 0
      ? (statusSets.include[0] as 'active' | 'archived')
      : undefined;

  // 已保存视图：快照记忆搜索 + 状态筛选 + 视图样式（持久化键与旧件一致）
  const toolbar = useTeamViews({
    key: 'teams-page',
    defaults: [
      {
        id: 'all',
        name: t('teams.title', '团队'),
        icon: 'folder',
        builtIn: true,
        snapshot: { search: '', conditions: [] as FilterCondition[], viewMode: 'grid' as ViewMode },
      },
    ],
    onApply: (snapshot) => {
      const snap = (snapshot ?? {}) as Partial<{
        search: string;
        conditions: FilterCondition[];
        q: string;
        status: 'all' | 'active' | 'archived';
        viewMode: ViewMode;
      }>;
      setSearch(snap.search ?? snap.q ?? '');
      // 新快照直接恢复条件条；旧版快照（status 单值）合成 is 条件兜底
      setConditions(
        Array.isArray(snap.conditions)
          ? snap.conditions
          : normalizeFilterSelection(snap.status).length > 0
            ? [{ id: 'legacy-status', fieldId: 'status', operator: 'is' as const, values: normalizeFilterSelection(snap.status) }]
            : [],
      );
      setViewMode(snap.viewMode ?? 'grid');
    },
  });
  const { updateActiveSnapshot } = toolbar;

  useEffect(() => {
    updateActiveSnapshot({ search, conditions, viewMode });
  }, [updateActiveSnapshot, search, conditions, viewMode]);

  const { data, isLoading } = useTeams({
    q: search || undefined,
    status: serverStatus,
    limit: 200,
  });
  const archiveTeam = useArchiveTeam();

  const teams = useMemo(() => {
    const list = (data?.teams ?? []) as TeamListItem[];
    // 多值/排除条件仅客户端兜底（单值已下推服务端）
    return list.filter((tm) => matchesConditionSets(tm.status, statusSets));
  }, [data, statusSets]);

  // 快捷统计卡：总数 / 活跃 / 归档 / 成员合计
  const statsItems = useMemo(
    () => [
      { key: 'total', value: teams.length, label: t('teams.stats.total', '全部团队'), icon: Users },
      { key: 'active', value: teams.filter((tm) => tm.status === 'active').length, label: t('teams.status.active', '活跃'), icon: CheckCircle2, tone: 'green' as const },
      { key: 'archived', value: teams.filter((tm) => tm.status === 'archived').length, label: t('teams.status.archived', '已归档'), icon: Archive },
      {
        key: 'members',
        value: teams.reduce((sum, tm) => sum + (tm.memberCount ?? tm._count?.members ?? 0), 0),
        label: t('teams.stats.memberSum', '成员合计'),
        icon: Users,
        tone: 'blue' as const,
      },
    ],
    [teams, t],
  );

  // 筛选字段定义（值面板与条件条共用；单选字段，计数 hint 不造假——省略）
  const filterFields = useMemo<FilterFieldDef[]>(
    () => [
      {
        id: 'status',
        label: t('teams.filter.status', '状态'),
        operators: ['is' as const],
        options: [
          { value: 'active', label: t('teams.status.active', '活跃') },
          { value: 'archived', label: t('teams.status.archived', '已归档') },
        ],
      },
    ],
    [t],
  );

  const handleArchive = async (team: TeamListItem) => {
    const ok = await confirmDialog({
      title: t('teams.archive', '归档团队'),
      description: t('teams.archiveConfirm', {
        defaultValue: '归档团队 {{name}}？归档后可从状态筛选中找回。',
        name: team.name,
      }),
      variant: 'destructive',
    });
    if (ok) archiveTeam.mutate(team.id);
  };

  const handleBatchArchive = async (selected: TeamListItem[], close: () => void) => {
    const ok = await confirmDialog({
      title: t('teams.batchArchive', {
        defaultValue: '归档选中的 {{count}} 个团队？',
        count: selected.length,
      }),
      variant: 'destructive',
    });
    if (!ok) return;
    await Promise.allSettled(selected.map((tm) => archiveTeam.mutateAsync(tm.id)));
    close();
  };

  return (
    <div
      className="flex min-h-0 flex-1 flex-col overflow-hidden bg-content-bg text-content-text"
      data-ai-page={AI_PAGE}
      data-ai-component={`${AI_PAGE}.shell`}
      data-ai-role="page"
    >
      {/* Header（screens 安静头部：实体图标 + 标题 + 总数 + 动作） */}
      <header className="flex h-12 shrink-0 items-center gap-3 px-5 [box-shadow:inset_0_-0.5px_0_var(--border)]">
        <span className={cn('flex size-6 shrink-0 items-center justify-center rounded-md', TONE_TEXT_CLASS[TEAM_ENTITY.tone])}>
          <TEAM_ENTITY.icon className="size-4" />
        </span>
        <h1 className="flex items-baseline gap-2 truncate text-sm font-medium leading-normal text-foreground">
          <span>{t('teams.title', '团队')}</span>
          <span className="text-xs font-normal tabular-nums text-muted-foreground/70">{teams.length}</span>
        </h1>
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          <FavoriteToggle label={t('teams.title', '团队').toString().trim()} aiId="team-member.teams" />
          <Button
            variant="ghost"
            size="sm"
            aria-pressed={stats.visible}
            title={t('teams.statsToggle', '统计')}
            data-ai-component="team-member.teams.stats-toggle"
            data-ai-action="team-member.teams.stats-toggle.click"
            onClick={stats.toggle}
          >
            <BarChart3 className="size-3.5" />
            {t('teams.statsToggle', '统计')}
          </Button>
          {isAdmin && (
            <Button
              size="sm"
              icon={<Plus className="size-3.5" />}
              data-ai-component="team-member.teams.new-button"
              data-ai-action="team-member.teams.new-button.click"
              data-ai-role="submit"
              onClick={() => setShowCreate(true)}
            >
              {t('teams.create.title', '新建团队')}
            </Button>
          )}
        </div>
      </header>

      <TeamCreateDialog open={showCreate} onOpenChange={setShowCreate} />

      {/* 统计卡区（默认隐藏，页头幽灵按钮切换） */}
      {stats.visible ? (
        <div className="border-b border-border bg-background px-6 py-4">
          <StatsCard items={statsItems} columns={4} />
        </div>
      ) : null}

      {/* Toolbar（screens 安静工具行：视图 pills | 视图样式 | 筛选/搜索） */}
      <header
        className="flex h-10 w-full shrink-0 items-center gap-3 border-b border-border/60 bg-background px-5"
        data-ai-component="team-member.teams.context-bar"
        data-ai-role="filter"
      >
        <OIssueViews
          aiId="team-member.teams"
          views={toolbar.views}
          activeViewId={toolbar.activeViewId}
          onSelectView={toolbar.selectView}
          onCreateView={toolbar.createView}
          onUpdateView={toolbar.updateView}
          onDeleteView={toolbar.deleteView}
          isDirty={toolbar.isDirty}
          onSaveCurrentView={toolbar.saveCurrentToActive}
        />
        <SegmentedControl<string>
          size="sm"
          variant="buttons"
          value={viewMode}
          onChange={(v) => setViewMode(v as ViewMode)}
          options={[
            { value: 'grid', label: t('teams.view.grid', '卡片'), icon: <LayoutGrid className="size-3.5" /> },
            { value: 'list', label: t('teams.view.list', '列表'), icon: <List className="size-3.5" /> },
            { value: 'table', label: t('teams.view.table', '表格'), icon: <TableProperties className="size-3.5" /> },
          ]}
          aria-label={t('viewDisplay.display', 'Display')}
        />
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <OFilterCascadeButton
            aiId="team-member.teams"
            fields={filterFields}
            conditions={conditions}
            onChange={setConditions}
            badge={(statusSets.include.length > 0 || statusSets.exclude.length > 0 ? 1 : 0) + (search.trim() ? 1 : 0)}
            search={{ value: search, onChange: setSearch, placeholder: t('teams.searchPlaceholder', '搜索团队...') }}
            label={t('common.filters', 'Filter')}
          />
        </div>
      </header>

      {/* 筛选条件条（单开一行；有条件才占行） */}
      {conditions.length > 0 ? (
        <OFilterChipsRow
          aiId="team-member.teams.filter-chips"
          className="mx-5 mb-2 mt-2"
          fields={filterFields}
          conditions={conditions}
          onChange={setConditions}
          onSaveToView={() => updateActiveSnapshot({ search, conditions, viewMode })}
          onSaveAsNewView={(name) => toolbar.createView(name)}
        />
      ) : null}

      {/* 内容区：卡片/列表/表格三视图 */}
      <div className="min-h-0 flex-1 overflow-y-auto p-6">
        {viewMode === 'grid' ? (
          isLoading ? (
            <DataListSkeleton />
          ) : teams.length === 0 ? (
            <EmptyState
              variant="page"
              icon={Users}
              title={t('teams.empty', '暂无团队，点击右上角创建第一个团队。')}
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {teams.map((team) => (
                <TeamCard key={team.id} team={team} onArchive={handleArchive} />
              ))}
            </div>
          )
        ) : viewMode === 'table' ? (
          <TeamTableView
            teams={teams}
            loading={isLoading}
            onTeamClick={(team) => navigate(`/app/teams/${team.id}`)}
            onArchive={handleArchive}
            selectionActions={(selected, close) =>
              selected.some((tm) => tm.status === 'active') ? (
                <ListActionButton
                  onClick={() => handleBatchArchive(selected.filter((tm) => tm.status === 'active'), close)}
                  title={t('teams.archive', '归档')}
                  className="text-accent-red"
                >
                  {t('teams.archive', '归档')}
                </ListActionButton>
              ) : null
            }
          />
        ) : (
          <TeamList
            teams={teams}
            loading={isLoading}
            emptyMessage={search || conditions.length > 0 ? t('teams.emptyFiltered', '没有符合条件的团队') : t('teams.emptyList', '暂无团队')}
            onTeamClick={(team) => navigate(`/app/teams/${team.id}`)}
            onArchive={handleArchive}
            selectionActions={(selected, close) =>
              selected.some((tm) => tm.status === 'active') ? (
                <ListActionButton
                  onClick={() => handleBatchArchive(selected.filter((tm) => tm.status === 'active'), close)}
                  title={t('teams.archive', '归档')}
                  className="text-accent-red"
                >
                  {t('teams.archive', '归档')}
                </ListActionButton>
              ) : null
            }
          />
        )}
      </div>
    </div>
  );
}
