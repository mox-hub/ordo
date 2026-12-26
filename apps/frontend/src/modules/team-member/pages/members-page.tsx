/**
 * 成员列表页（批 13 affectui screens 化重写）。
 *
 * 版式参考：D:/workspace/affectui/screens/settings-members.tsx（高贴合：页标题 +
 * 统计瓦片 + 搜索/筛选 + 成员表）。骨架清偿：PageShell / PageHeader / ToolbarRow /
 * HeaderActionButton / QuickCardsToggle / IconStack / StatsCard(semantic) 消费退役；
 * 布局 = screens 安静头部（h-12）+ 工具行（h-10）+ 主区自滚动。
 * 筛选从旧 ToolbarRow 下拉菜单迁移为条件条口径（OFilterCascadeButton /
 * OFilterChipsRow，单字段 type is 算子）；已保存视图持久化键 `toolbar-views:members-page`
 * 保持——旧快照（q/tab/viewMode）读取兼容，新快照（search/conditions/viewMode）。
 * 卡/列表/表格三视图与批量停用、创建对话框等业务零改动。
 */
import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { BarChart3, Bot, LayoutGrid, List, Plus, TableProperties, User, Users } from 'lucide-react';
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
import { useMembers, useDeactivateMember } from '../hooks';
import { useTeamViews } from '../hooks/use-team-views';
import { MemberCard } from '../components/member-card';
import { MemberList, type MemberListItem } from '../components/member-list';
import { MemberTableView } from '../components/member-table-view';
import { MemberCreateDialog } from '../components/member-create-dialog';
import { useAuth } from '@/modules/auth/hooks/use-auth';
import { cn } from '@/lib/utils';

type ViewMode = 'grid' | 'list' | 'table';

const AI_PAGE = 'member-list';
const MEMBER_ENTITY = getEntityIcon('member');

export default function MembersPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const confirmDialog = useConfirm();
  const { roles } = useAuth();

  const [search, setSearch] = useState('');
  const [conditions, setConditions] = useState<FilterCondition[]>([]);
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [showCreate, setShowCreate] = useState(false);
  const stats = usePersistentToggle('members-page.stats');

  // query 深链：?create=member&memberType=ai_agent 直达 AI 员工创建对话框
  //（引导完成步出口，CAP-A-18 AI 员工引导闭环切片；location.state.openCreate 是另一条
  // 既有深链）。批四改名：原 ?create=ai 语义歧义（ai 指成员类型而非创建 AI），现
  // create=实体 + memberType=类型 两段正交；内部深链直接切换不留兼容。
  // 打开即清参数——对话框关闭后刷新不会再次自动弹。
  const [searchParams, setSearchParams] = useSearchParams();
  const createMemberFromQuery =
    searchParams.get('create') === 'member' && searchParams.get('memberType') === 'ai_agent';
  const [createDefaultType, setCreateDefaultType] = useState<'human' | 'ai_agent' | undefined>(
    createMemberFromQuery ? 'ai_agent' : undefined,
  );
  useEffect(() => {
    if (createMemberFromQuery) {
      setShowCreate(true);
      setSearchParams({}, { replace: true });
    }
  }, [createMemberFromQuery, setSearchParams]);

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

  const isAdmin = roles.some((r) => r.role === 'admin' || r.role === 'maintainer');

  // 类型条件聚合（include/exclude；单值时直达服务端，多值/排除仅客户端兜底）
  const typeSets = useMemo(() => filterConditionSets(conditions, 'type'), [conditions]);
  const serverType =
    typeSets.include.length === 1 && typeSets.exclude.length === 0 ? typeSets.include[0] : undefined;

  // 已保存视图：快照记忆搜索 + 类型筛选 + 视图样式（持久化键与旧件一致）
  const toolbar = useTeamViews({
    key: 'members-page',
    defaults: [
      {
        id: 'all',
        name: t('members.filter.all', '全部'),
        icon: 'user',
        builtIn: true,
        snapshot: { search: '', conditions: [] as FilterCondition[], viewMode: 'grid' as ViewMode },
      },
    ],
    onApply: (snapshot) => {
      const snap = (snapshot ?? {}) as Partial<{
        search: string;
        conditions: FilterCondition[];
        q: string;
        tab: 'all' | 'human' | 'ai_agent';
        viewMode: ViewMode;
      }>;
      setSearch(snap.search ?? snap.q ?? '');
      // 新快照直接恢复条件条；旧版快照（tab 单值）合成 is 条件兜底
      setConditions(
        Array.isArray(snap.conditions)
          ? snap.conditions
          : normalizeFilterSelection(snap.tab).length > 0
            ? [{ id: 'legacy-type', fieldId: 'type', operator: 'is' as const, values: normalizeFilterSelection(snap.tab) }]
            : [],
      );
      setViewMode(snap.viewMode ?? 'grid');
    },
  });
  const { updateActiveSnapshot } = toolbar;

  useEffect(() => {
    updateActiveSnapshot({ search, conditions, viewMode });
  }, [updateActiveSnapshot, search, conditions, viewMode]);

  const { data, isLoading } = useMembers({
    q: search || undefined,
    type: serverType as 'human' | 'ai_agent' | undefined,
    limit: 200,
  });
  const deactivate = useDeactivateMember();

  const members = useMemo(() => {
    const list = (data?.items ?? []) as MemberListItem[];
    // 多值/排除条件仅客户端兜底（单值已下推服务端）
    return list.filter((m) => matchesConditionSets(m.type, typeSets));
  }, [data, typeSets]);

  // 快捷统计卡：全部 / 人类 / AI / 在线
  const statsItems = useMemo(
    () => [
      { key: 'total', value: members.length, label: t('members.stats.total', '全部'), icon: Users },
      { key: 'human', value: members.filter((m) => m.type === 'human').length, label: t('members.stats.human', '人类'), icon: User, tone: 'blue' as const },
      { key: 'ai', value: members.filter((m) => m.type === 'ai_agent').length, label: t('members.stats.ai', 'AI'), icon: Bot, tone: 'purple' as const },
      { key: 'online', value: members.filter((m) => m.isOnline && m.status === 'active').length, label: t('members.stats.online', '在线'), icon: Users, tone: 'green' as const },
    ],
    [members, t],
  );

  // 筛选字段定义（值面板与条件条共用；单选字段，计数 hint 不造假——省略）
  const filterFields = useMemo<FilterFieldDef[]>(
    () => [
      {
        id: 'type',
        label: t('members.filter.type', '类型'),
        operators: ['is' as const],
        options: [
          { value: 'human', label: t('members.filter.human', '人类') },
          { value: 'ai_agent', label: 'AI' },
        ],
      },
    ],
    [t],
  );

  const handleDeactivate = async (member: MemberListItem) => {
    const ok = await confirmDialog({
      title: t('members.deactivate', '停用成员'),
      description: t('members.deactivateConfirm', {
        defaultValue: '停用成员 {{name}}？',
        name: member.displayName,
      }),
      variant: 'destructive',
    });
    if (ok) deactivate.mutate(member.id);
  };

  const handleBatchDeactivate = async (selected: MemberListItem[], close: () => void) => {
    const ok = await confirmDialog({
      title: t('members.batchDeactivate', {
        defaultValue: '停用选中的 {{count}} 个成员？',
        count: selected.length,
      }),
      description: t('members.batchDeactivateDesc', '停用后成员将无法继续接收任务派发。'),
      variant: 'destructive',
    });
    if (!ok) return;
    await Promise.allSettled(selected.map((m) => deactivate.mutateAsync(m.id)));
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
        <span className={cn('flex size-6 shrink-0 items-center justify-center rounded-md', TONE_TEXT_CLASS[MEMBER_ENTITY.tone])}>
          <MEMBER_ENTITY.icon className="size-4" />
        </span>
        <h1 className="flex items-baseline gap-2 truncate text-sm font-medium leading-normal text-foreground">
          <span>{t('members.title', '成员管理')}</span>
          <span className="text-xs font-normal tabular-nums text-muted-foreground/70">{members.length}</span>
        </h1>
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          <FavoriteToggle label={t('members.title', '成员管理').toString().trim()} aiId="team-member.members" />
          <Button
            variant="ghost"
            size="sm"
            aria-pressed={stats.visible}
            title={t('members.statsToggle', '统计')}
            data-ai-component="team-member.members.stats-toggle"
            data-ai-action="team-member.members.stats-toggle.click"
            onClick={stats.toggle}
          >
            <BarChart3 className="size-3.5" />
            {t('members.statsToggle', '统计')}
          </Button>
          {isAdmin && (
            <Button
              size="sm"
              icon={<Plus className="size-3.5" />}
              data-ai-component="team-member.members.new-button"
              data-ai-action="team-member.members.new-button.click"
              data-ai-role="submit"
              onClick={() => setShowCreate(true)}
            >
              {t('members.create', '新建成员')}
            </Button>
          )}
        </div>
      </header>

      {isAdmin && (
        <MemberCreateDialog
          open={showCreate}
          onOpenChange={(open) => {
            setShowCreate(open);
            if (!open) setCreateDefaultType(undefined);
          }}
          defaultType={createDefaultType}
        />
      )}

      {/* 统计卡区（默认隐藏，页头幽灵按钮切换） */}
      {stats.visible ? (
        <div className="border-b border-border bg-background px-6 py-4">
          <StatsCard items={statsItems} columns={4} />
        </div>
      ) : null}

      {/* Toolbar（screens 安静工具行：视图 pills | 视图样式 | 筛选/搜索） */}
      <header
        className="flex h-10 w-full shrink-0 items-center gap-3 border-b border-border/60 bg-background px-5"
        data-ai-component="team-member.members.context-bar"
        data-ai-role="filter"
      >
        <OIssueViews
          aiId="team-member.members"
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
            { value: 'grid', label: t('members.view.grid', '卡片'), icon: <LayoutGrid className="size-3.5" /> },
            { value: 'list', label: t('members.view.list', '列表'), icon: <List className="size-3.5" /> },
            { value: 'table', label: t('members.view.table', '表格'), icon: <TableProperties className="size-3.5" /> },
          ]}
          aria-label={t('viewDisplay.display', 'Display')}
        />
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <OFilterCascadeButton
            aiId="team-member.members"
            fields={filterFields}
            conditions={conditions}
            onChange={setConditions}
            badge={(typeSets.include.length > 0 || typeSets.exclude.length > 0 ? 1 : 0) + (search.trim() ? 1 : 0)}
            search={{ value: search, onChange: setSearch, placeholder: t('members.searchPlaceholder', '搜索 displayName / handle / email...') }}
            label={t('common.filters', 'Filter')}
          />
        </div>
      </header>

      {/* 筛选条件条（单开一行；有条件才占行） */}
      {conditions.length > 0 ? (
        <OFilterChipsRow
          aiId="team-member.members.filter-chips"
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
          ) : members.length === 0 ? (
            <EmptyState
              variant="page"
              icon={Users}
              title={t('members.empty', '暂无成员')}
            />
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {members.map((m) => (
                <MemberCard key={m.id} member={m} isAdmin={isAdmin} onDeactivate={handleDeactivate} />
              ))}
            </div>
          )
        ) : viewMode === 'table' ? (
          <MemberTableView
            members={members}
            loading={isLoading}
            onMemberClick={(m) => navigate(`/app/members/${m.id}`)}
            isAdmin={isAdmin}
            onDeactivate={handleDeactivate}
            selectionActions={(selected, close) =>
              isAdmin && selected.some((m) => m.status === 'active') ? (
                <ListActionButton
                  onClick={() => handleBatchDeactivate(selected.filter((m) => m.status === 'active'), close)}
                  title={t('members.deactivate', '停用')}
                  className="text-accent-red"
                >
                  {t('members.deactivate', '停用')}
                </ListActionButton>
              ) : null
            }
          />
        ) : (
          <MemberList
            members={members}
            loading={isLoading}
            emptyMessage={search || conditions.length > 0 ? t('members.emptyFiltered', '没有符合条件的成员') : t('members.empty', '暂无成员')}
            onMemberClick={(m) => navigate(`/app/members/${m.id}`)}
            isAdmin={isAdmin}
            onDeactivate={handleDeactivate}
            selectionActions={(selected, close) =>
              isAdmin && selected.some((m) => m.status === 'active') ? (
                <ListActionButton
                  onClick={() => handleBatchDeactivate(selected.filter((m) => m.status === 'active'), close)}
                  title={t('members.deactivate', '停用')}
                  className="text-accent-red"
                >
                  {t('members.deactivate', '停用')}
                </ListActionButton>
              ) : null
            }
          />
        )}
      </div>
    </div>
  );
}
