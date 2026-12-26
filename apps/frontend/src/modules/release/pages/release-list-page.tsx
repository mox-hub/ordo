/**
 * 发版列表页（CAP-K-03 驱动型发版，list-page 模板骨架；批三发版中心扩展；批 11 affectui screens 化重写）。
 *
 * 版式参考：D:/workspace/affectui/screens/agent-releases.tsx（高贴合：安静头部 + 计数 +
 * 工具行 + 「即将发版」告示条 + 全部发版列表；rollout 意象由状态计数行承接）。
 * 骨架清偿：PageShell / PageHeader / ToolbarRow / HeaderActionButton / IconStack 消费退役；
 * 布局 = screens 安静头部（h-12）+ 工具行（h-10）+ 主区自滚动。筛选从旧 ToolbarRow 下拉
 * 菜单迁移为条件条口径（OFilterCascadeButton / OFilterChipsRow，is 算子）；
 * ?project / ?status / ?q 深链契约保持（条件条单值时回写 URL，多值仅客户端——登记）。
 * 创建草案走 o-form-dialog（create-release-dialog 内迁），发布主链路（门禁→审批→执行）在详情页完成。
 */
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { List, Plus, Sparkles, TableProperties } from 'lucide-react';
import { DomainEventTypes } from '@ordo/shared/events/domain-events';
import { useEventSubscription } from '@/infrastructure/hooks/use-event-subscription';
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
import { DataList, DataListSkeleton, ListChip, ListDate, ListText } from '@/shared/components/data-list';
import { StatusIconFrame } from '@/shared/status/status-icon-frame';
import { EmptyState } from '@/shared/components/empty-state';
import { CreateReleaseDialog } from '../components/create-release-dialog';
import { useReleaseViews } from '../hooks/use-release-views';
import { useProjectList } from '@/modules/project/hooks/use-project-list';
import { useReleases, releaseKeys } from '../hooks/use-releases';
import {
  deriveReleaseChannel,
  RELEASE_PLATFORMS,
  RELEASE_PLATFORM_LABELS,
  type ReleaseChannel,
  type ReleasePlatform,
  type ReleaseStatus,
} from '../api/release-api';
import { RELEASE_STATUSES, RELEASE_STATUS_VISUALS, isPlannedOverdue, statusLabelKey } from '../release-status-meta';
import { ReleaseChannelChip, ReleasePlatformBadges } from '../components/release-platform-badges';
import { ReleaseUpcomingSection } from '../components/release-upcoming-section';
import { ReleaseTableView } from '../components/release-table-view';
import { getEntityIcon } from '@/shared/entity-icons/entity-icons';
import { TONE_TEXT_CLASS } from '@/shared/status/status-visuals';
import { cn } from '@/lib/utils';

// 兼容既有消费方（详情页/测试从本页导入）：视觉元信息已抽至 release-status-meta
export { RELEASE_STATUS_TONE, RELEASE_STATUS_VISUALS, RELEASE_STATUSES, statusLabelKey, isPlannedOverdue } from '../release-status-meta';

/** 视图形态词表（CAP-A-29 扩展切片：发版列表 list/table 双档） */
type ViewMode = 'list' | 'table';

const AI_PAGE = 'releases.list';
const RELEASE_ENTITY = getEntityIcon('release');

/** URL 参数键（本页管理的子集；其余外部参数不动） */
const PARAM_Q = 'q';
const PARAM_STATUS = 'status';
const PARAM_PROJECT = 'project';

/** URL → 条件条初值（?status / ?project 单值深链合成 is 条件；CAP-A-15 管道聚焦 ?project 契约保持） */
function paramsToConditions(searchParams: URLSearchParams): FilterCondition[] {
  const conditions: FilterCondition[] = [];
  const status = searchParams.get(PARAM_STATUS);
  if (status) conditions.push({ id: 'cond-status', fieldId: 'status', operator: 'is', values: [status] });
  const project = searchParams.get(PARAM_PROJECT);
  if (project) conditions.push({ id: 'cond-project', fieldId: 'project', operator: 'is', values: [project] });
  return conditions;
}

export function ReleaseListPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  // 搜索直达 URL ?q（旧契约保持：深链/刷新不丢）；筛选走条件条，?status/?project 单值回写 URL
  const search = searchParams.get(PARAM_Q) ?? '';
  const [conditions, setConditions] = useState<FilterCondition[]>(() => paramsToConditions(searchParams));
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [createOpen, setCreateOpen] = useState(false);
  const setSearch = (q: string) => {
    const next = new URLSearchParams(searchParams);
    if (q) next.set(PARAM_Q, q);
    else next.delete(PARAM_Q);
    if (next.toString() !== searchParams.toString()) setSearchParams(next, { replace: true });
  };

  const projectsQuery = useProjectList();
  const projects = useMemo(() => projectsQuery.data?.items ?? [], [projectsQuery.data]);

  // 条件集合聚合（include/exclude）
  const statusSets = useMemo(() => filterConditionSets(conditions, 'status'), [conditions]);
  const projectSets = useMemo(() => filterConditionSets(conditions, 'project'), [conditions]);
  const platformSets = useMemo(() => filterConditionSets(conditions, 'platform'), [conditions]);
  const channelSets = useMemo(() => filterConditionSets(conditions, 'channel'), [conditions]);

  // 单值项目条件直达服务端（旧 ?project 契约）；多值/排除仅客户端兜底
  const serverProjectId = projectSets.include.length === 1 && projectSets.exclude.length === 0 ? projectSets.include[0] : undefined;
  const releasesQuery = useReleases(serverProjectId);
  const releases = useMemo(
    () => releasesQuery.data ?? [],
    [releasesQuery.data],
  );

  // 批四：发布状态变化实时失效（事件驱动，React Query 轮询兜底不存在——列表无轮询）
  useEventSubscription(DomainEventTypes.ReleaseStatusChanged, () => {
    queryClient.invalidateQueries({ queryKey: releaseKeys.all });
  });

  // 页头状态统计（批四）：全量客户端 reduce，零后端
  const statusCounts = useMemo(() => {
    const counts: Record<ReleaseStatus, number> = {
      draft: 0,
      gated: 0,
      approved: 0,
      publishing: 0,
      released: 0,
      failed: 0,
    };
    for (const r of releases) {
      if (r.status in counts) counts[r.status] += 1;
    }
    return counts;
  }, [releases]);

  // 客户端过滤（搜索 version/name/tag + 状态/平台/通道/项目条件条）
  const filtered = useMemo(
    () =>
      releases.filter((r) => {
        if (statusSets.include.length > 0 && !statusSets.include.includes(r.status)) return false;
        if (statusSets.exclude.includes(r.status)) return false;
        if (projectSets.include.length > 0 && !projectSets.include.includes(r.projectId)) return false;
        if (projectSets.exclude.includes(r.projectId)) return false;
        const platforms = r.platforms ?? [];
        if (platformSets.include.length > 0 && !platforms.some((p) => platformSets.include.includes(p))) return false;
        if (platformSets.exclude.length > 0 && platforms.some((p) => platformSets.exclude.includes(p))) return false;
        if (!matchesConditionSets(deriveReleaseChannel(r.version), channelSets)) return false;
        if (search) {
          const kw = search.toLowerCase();
          const haystack = [`v${r.version}`, r.name ?? '', r.gitTag ?? '', r.project?.name ?? '']
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(kw)) return false;
        }
        return true;
      }),
    [releases, statusSets, projectSets, platformSets, channelSets, search],
  );

  // 条件条 → URL 回写（replace 不留历史；仅本页管理的 status/project 键；等值跳过防循环。
  // 单值深链契约保持，条件条多值时仅客户端生效——URL 无法表达，登记为已知口径）
  useEffect(() => {
    const next = new URLSearchParams(searchParams);
    const writeSingle = (key: string, sets: { include: string[]; exclude: string[] }) => {
      if (sets.include.length === 1 && sets.exclude.length === 0) next.set(key, sets.include[0]);
      else next.delete(key);
    };
    writeSingle(PARAM_STATUS, statusSets);
    writeSingle(PARAM_PROJECT, projectSets);
    if (next.toString() !== searchParams.toString()) {
      setSearchParams(next, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusSets, projectSets]);

  // 已保存视图：快照记忆当前页全部筛选 + 视图形态（useReleaseViews = 批 7 use-issue-views 同源移植）
  const toolbar = useReleaseViews({
    key: 'releases-page',
    defaults: [
      {
        id: 'all',
        name: t('common.all'),
        icon: 'list',
        builtIn: true,
        snapshot: {
          search: '',
          conditions: [] as FilterCondition[],
          viewMode: 'list' as ViewMode,
        },
      },
    ],
    onApply: (snapshot) => {
      const snap = (snapshot ?? {}) as Partial<{
        search: string;
        conditions: FilterCondition[];
        status: ReleaseStatus | 'all';
        platform: ReleasePlatform | 'all';
        channel: ReleaseChannel | 'all';
        projectId: string;
        viewMode: ViewMode;
      }>;
      setSearch(snap.search ?? '');
      // 新快照直接恢复条件条；旧版快照（status/platform/channel/projectId 单值）合成 is 条件兜底
      setConditions(
        Array.isArray(snap.conditions)
          ? snap.conditions
          : ([
              ['status', normalizeFilterSelection(snap.status)],
              ['platform', normalizeFilterSelection(snap.platform)],
              ['channel', normalizeFilterSelection(snap.channel)],
              ['project', normalizeFilterSelection(snap.projectId)],
            ] as const).flatMap(([fieldId, values]) =>
              values.length > 0
                ? [{ id: `legacy-${fieldId}`, fieldId, operator: 'is' as const, values }]
                : [],
            ),
      );
      setViewMode(snap.viewMode ?? 'list');
    },
  });
  const { updateActiveSnapshot } = toolbar;

  useEffect(() => {
    updateActiveSnapshot({ search, conditions, viewMode });
  }, [updateActiveSnapshot, search, conditions, viewMode]);

  // 筛选字段定义（值面板与条件条共用；客户端全量过滤，计数 hint 不造假——省略）
  const filterFields = useMemo<FilterFieldDef[]>(
    () => [
      {
        id: 'project',
        label: t('release.filter.projectGroup'),
        operators: ['is', 'isNot'],
        searchable: true,
        options: projects.map((p) => ({ value: p.id, label: p.name })),
      },
      {
        id: 'status',
        label: t('release.filter.statusGroup'),
        operators: ['is', 'isNot'],
        options: RELEASE_STATUSES.map((s) => ({ value: s, label: t(statusLabelKey(s)) })),
      },
      {
        id: 'platform',
        label: t('release.filter.platformGroup'),
        operators: ['is', 'isNot'],
        options: RELEASE_PLATFORMS.map((p) => ({ value: p, label: RELEASE_PLATFORM_LABELS[p] })),
      },
      {
        id: 'channel',
        label: t('release.filter.channelGroup'),
        operators: ['is', 'isNot'],
        options: (['alpha', 'beta', 'rc'] as const).map((c) => ({ value: c, label: c })),
      },
    ],
    [t, projects],
  );

  // 批四：项目闸放开——无 ?project 直开对话框（对话框内自选项目），不再 toast 拦截
  const openCreate = () => {
    setCreateOpen(true);
  };

  const clearFilters = () => {
    setSearch('');
    setConditions([]);
  };

  return (
    <div
      className="flex min-h-0 flex-1 flex-col overflow-hidden bg-content-bg text-content-text"
      data-ai-page={AI_PAGE}
      data-ai-component={`${AI_PAGE}.shell`}
      data-ai-role="page"
    >
      {/* Header（screens 安静头部：实体图标 + 标题 + 总数 + 六态统计 + 动作） */}
      <header className="flex h-12 shrink-0 items-center gap-3 px-5 [box-shadow:inset_0_-0.5px_0_var(--border)]">
        <span className={cn('flex size-6 shrink-0 items-center justify-center rounded-md', TONE_TEXT_CLASS[RELEASE_ENTITY.tone])}>
          <RELEASE_ENTITY.icon className="size-4" />
        </span>
        <h1 className="flex items-baseline gap-2 truncate text-sm font-medium leading-normal text-foreground">
          <span>{t('release.title')}</span>
          <span className="text-xs font-normal tabular-nums text-muted-foreground/70">
            {t('release.title')} <span className="tabular-nums">{filtered.length}</span>
          </span>
        </h1>
        {/* 六态统计（GAP-T-62 批四功能保持）：安静计数行 */}
        <div className="hidden min-w-0 items-center gap-3 overflow-hidden text-2xs text-muted-foreground lg:flex">
          {RELEASE_STATUSES.map((s) => (
            <span key={s} className="flex shrink-0 items-center gap-1">
              <span>{t(statusLabelKey(s))}</span>
              <span className="tabular-nums">{statusCounts[s]}</span>
            </span>
          ))}
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          <FavoriteToggle label={t('release.title').toString().trim()} aiId={AI_PAGE} />
          <Button
            size="sm"
            icon={<Plus className="size-3.5" />}
            data-ai-component="releases.list.header.create"
            data-ai-action="releases.list.header.create.click"
            data-ai-role="submit"
            onClick={openCreate}
          >
            {t('release.create.open')}
          </Button>
        </div>
      </header>

      {/* Toolbar（screens 安静工具行：视图 pills | 视图样式 | 筛选/搜索） */}
      <header
        className="flex h-10 w-full shrink-0 items-center gap-3 border-b border-border/60 bg-background px-5"
        data-ai-component="releases.list.context-bar"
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
        <SegmentedControl<string>
          size="sm"
          variant="buttons"
          value={viewMode}
          onChange={(v) => setViewMode(v as ViewMode)}
          options={[
            { value: 'list', label: t('viewDisplay.views.list', 'List'), icon: <List className="size-3.5" /> },
            { value: 'table', label: t('viewDisplay.views.table', 'Table'), icon: <TableProperties className="size-3.5" /> },
          ]}
          aria-label={t('viewDisplay.display', 'Display')}
        />
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <OFilterCascadeButton
            aiId={AI_PAGE}
            fields={filterFields}
            conditions={conditions}
            onChange={setConditions}
            badge={
              (statusSets.include.length > 0 || statusSets.exclude.length > 0 ? 1 : 0) +
              (projectSets.include.length > 0 || projectSets.exclude.length > 0 ? 1 : 0) +
              (platformSets.include.length > 0 || platformSets.exclude.length > 0 ? 1 : 0) +
              (channelSets.include.length > 0 || channelSets.exclude.length > 0 ? 1 : 0) +
              (search.trim() ? 1 : 0)
            }
            search={{ value: search, onChange: setSearch, placeholder: t('release.filter.searchPlaceholder') }}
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
          onSaveToView={() => updateActiveSnapshot({ search, conditions, viewMode })}
          onSaveAsNewView={(name) => toolbar.createView(name)}
        />
      ) : null}

      {/* 内容区：即将发版告示条 + 状态分支（加载骨架 / 空发版（带创建动作）/ 筛选无结果 / 列表基座 DataList）。
          CAP-A-15：无 ?project 时仍发起请求（后端返回全部项目），不再渲染“先选项目”引导 */}
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        {releasesQuery.isLoading ? (
          <DataListSkeleton />
        ) : filtered.length === 0 ? (
          releases.length === 0 ? (
            <EmptyState
              variant="page"
              icon={RELEASE_ENTITY.icon}
              title={t('release.empty.none')}
              description={t('release.empty.noneDesc')}
              action={
                <Button size="sm" onClick={openCreate}>
                  <Sparkles className="mr-1 size-3 text-accent-purple" />
                  {t('release.empty.createAction')}
                </Button>
              }
            />
          ) : (
            <EmptyState
              title={t('release.empty.filtered')}
              description={t('release.empty.filteredDesc')}
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={clearFilters}
                >
                  {t('common.filterClear')}
                </Button>
              }
            />
          )
        ) : (
          <>
            <ReleaseUpcomingSection
              releases={filtered}
              onItemClick={(r) => navigate(`/app/releases/${r.id}`)}
            />
            {viewMode === 'table' ? (
              <ReleaseTableView
                releases={filtered}
                onReleaseClick={(r) => navigate(`/app/releases/${r.id}`)}
              />
            ) : (
              <DataList
                items={filtered}
                onItemClick={(r) => navigate(`/app/releases/${r.id}`)}
                renderLeading={(r) => {
                  const visual = RELEASE_STATUS_VISUALS[r.status];
                  return (
                    <>
                      <StatusIconFrame
                        icon={visual.icon}
                        tone={visual.tone}
                        size="list"
                        spin={r.status === 'publishing'}
                        title={
                          r.status === 'failed' && r.failureReason
                            ? `${t(statusLabelKey(r.status))}：${r.failureReason}`
                            : t(statusLabelKey(r.status))
                        }
                      />
                      <span className="shrink-0 whitespace-nowrap font-mono text-sm font-medium text-muted-foreground/50">
                        v{r.version}
                      </span>
                      <ReleaseChannelChip channel={deriveReleaseChannel(r.version)} />
                      {/* 行级卡点（批四）：待审批蓝 / 门禁未过红——流水线操作台一眼见卡在哪 */}
                      {r.hasPendingApproval ? (
                        <ListChip className="shrink-0 bg-accent-blue-light text-accent-blue">
                          {t('release.list.pendingApproval')}
                        </ListChip>
                      ) : null}
                      {r.gateFailedChecks ? (
                        <ListChip className="shrink-0 bg-accent-red-light text-accent-red">
                          {t('release.list.gateFailed', { count: r.gateFailedChecks })}
                        </ListChip>
                      ) : null}
                      <ListText className="min-w-0 flex-1 text-md font-medium">{r.name || '—'}</ListText>
                    </>
                  );
                }}
                renderTrailing={(r) => (
                  <>
                    {/* 尾列流式贴右（与任务列表同口径）：无值不渲染，头像位由状态日期兜底 */}
                    {r.project?.name ? (
                      <span className="shrink-0 whitespace-nowrap text-xs text-muted-foreground">{r.project.name}</span>
                    ) : null}
                    {r.milestone?.name ? (
                      <ListChip className="max-w-27.5 truncate border border-border bg-muted/40 text-muted-foreground">
                        {r.milestone.name}
                      </ListChip>
                    ) : null}
                    <ReleasePlatformBadges platforms={r.platforms} />
                    {r.plannedAt ? (
                      <ListDate value={r.plannedAt} overdue={isPlannedOverdue(r)} />
                    ) : null}
                    {r.gitTag ? (
                      <span className="shrink-0 whitespace-nowrap font-mono text-xs text-muted-foreground/50">{r.gitTag}</span>
                    ) : null}
                    {r.releasedAt ? <ListDate value={r.releasedAt} /> : null}
                  </>
                )}
              />
            )}
          </>
        )}
      </div>

      <CreateReleaseDialog
        open={createOpen}
        projectId={projectSets.include.length === 1 ? projectSets.include[0] : ''}
        projects={projects.map((p) => ({ id: p.id, name: p.name }))}
        releases={releases}
        onClose={() => setCreateOpen(false)}
        onCreated={(id) => navigate(`/app/releases/${id}`)}
      />
    </div>
  );
}
