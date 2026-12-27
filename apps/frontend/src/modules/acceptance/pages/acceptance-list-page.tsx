import { InlineNameCell } from '@/shared/components/inline-name-cell';
import { usePagedTable } from '@/shared/components/use-paged-table';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { cn } from '@/lib/utils';
import { FavoriteToggle } from '@/shared/components/favorite-toggle';
import { Button } from '@/components/aui/button';
import { Badge } from '@/components/aui/badge';
import { SegmentedControl } from '@/components/aui/segmented-control';
import { Popover } from '@/components/aui/popover';
import { TextField } from '@/components/aui/text-field';
import { Checkbox } from '@/components/aui/checkbox';
import { OIssueViews } from '@/components/aui/o-issue-views';
import { useIssueViews } from '@/modules/issue/hooks/use-issue-views';
import { Progress } from '@/components/aui/o-progress';
import { Skeleton } from '@/components/aui/skeleton';
import { DataTable, type ColumnDef } from '@/components/aui/o-data-table';
import {
  CheckCircle2,
  XCircle,
  Clock,
  Circle,
  AlertTriangle,
  Ban,
  ShieldCheck,
  ShieldAlert,
  Plus,
  Rows3,
  Table2,
  ChevronLeft,
  ChevronRight,
  DollarSign,
  Eye,
  SearchX,
  SlidersHorizontal,
} from 'lucide-react';
import { EmptyState } from '@/shared/components/empty-state';
import { usePersistentToggle } from '@/shared/hooks/use-persistent-toggle';
import { AcceptanceReader } from './acceptance-detail-page';
import { InboxRow } from '@/shared/layout/affectui/inbox';
import { useNarrowPane } from '@/shared/layout/use-narrow-pane';
import '@/shared/layout/affectui/inbox.css';
import './acceptance.css';
import { useAcceptanceList, useUpdateAcceptance } from '../hooks/use-acceptance';
import { AcceptanceFormDialog } from '../components/acceptance-form-dialog';
import { ListActionButton } from '@/shared/components/data-list';
import { useConfirm } from '@/shared/confirm/use-confirm';
import { toast } from '@/components/aui/toaster';
import {
  acceptanceApi,
  isActiveAcceptance,
  type Acceptance,
  type AcceptanceStatus,
} from '../api/acceptance-api';
import { getEntityIcon } from '@/shared/entity-icons/entity-icons';

const AI_PAGE = 'acceptance.acceptance-list';

type AuditRisk = 'green' | 'yellow' | 'red';
type ViewMode = 'list' | 'table';

const STATUS_CONFIG: Record<
  AcceptanceStatus,
  { labelKey: string; icon: typeof Clock; color: string; tone: 'neutral' | 'info' | 'success' | 'danger' }
> = {
  draft: {
    labelKey: 'acceptance.status.draft',
    icon: Circle,
    color: 'text-muted-foreground',
    tone: 'neutral',
  },
  pending: {
    labelKey: 'acceptance.status.pending',
    icon: Circle,
    color: 'text-muted-foreground',
    tone: 'neutral',
  },
  in_review: {
    labelKey: 'acceptance.status.in_review',
    icon: Clock,
    color: 'text-accent-blue',
    tone: 'info',
  },
  passed: {
    labelKey: 'acceptance.status.passed',
    icon: CheckCircle2,
    color: 'text-accent-green',
    tone: 'success',
  },
  failed: {
    labelKey: 'acceptance.status.failed',
    icon: XCircle,
    color: 'text-accent-red',
    tone: 'danger',
  },
  waived: {
    labelKey: 'acceptance.status.waived',
    icon: Ban,
    color: 'text-muted-foreground',
    tone: 'neutral',
  },
};

const RISK_CONFIG: Record<AuditRisk, { labelKey: string; color: string; dot: string }> = {
  green: {
    labelKey: 'acceptance.risk.green',
    color: 'text-accent-green',
    dot: 'bg-accent-green',
  },
  yellow: {
    labelKey: 'acceptance.risk.yellow',
    color: 'text-accent-yellow',
    dot: 'bg-accent-yellow',
  },
  red: {
    labelKey: 'acceptance.risk.red',
    color: 'text-accent-red',
    dot: 'bg-accent-red',
  },
};

const STATUS_ORDER: AcceptanceStatus[] = ['in_review', 'draft', 'pending', 'passed', 'failed', 'waived'];

// 状态徽章（StatusPill → aui Badge，语义 tone 映射保持）
function StatusBadge({ status }: { status: AcceptanceStatus }) {
  const { t } = useTranslation();
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.pending;
  const Icon = cfg.icon;
  return (
    <Badge tone={cfg.tone} icon={<Icon className="size-3"/>}>
      {t(cfg.labelKey)}
    </Badge>
  );
}

// KPI 统计卡（shared 适配器复用，批 5 已 aui 化）
function KPIStats({ acceptances }: { acceptances: Acceptance[] }) {
  const { t } = useTranslation();
  const passedCount = acceptances.filter((a) => a.status === 'passed').length;
  const activeCount = acceptances.filter(isActiveAcceptance).length;
  const inReviewCount = acceptances.filter((a) => a.status === 'in_review').length;
  const failedOrWaivedCount = acceptances.filter(
    (a) => a.status === 'failed' || a.status === 'waived',
  ).length;
  const totalCost = acceptances.some((a) => a.totalCost == null)
    ? null
    : acceptances.reduce((sum, a) => sum + (a.totalCost ?? 0), 0);

  return (
    <StatsGrid>
      <StatsTile
        label={t('acceptance.metrics.total')}
        value={acceptances.length}
        icon={<ShieldCheck className="size-3.5" />}
      />
      <StatsTile
        label={t('acceptance.metrics.active')}
        value={activeCount}
        icon={<Clock className="size-3.5 text-accent-blue" />}
      />
      <StatsTile
        label={t('acceptance.metrics.inReview')}
        value={inReviewCount}
        icon={<Eye className="size-3.5 text-accent-blue" />}
      />
      <StatsTile
        label={t('acceptance.metrics.passed')}
        value={passedCount}
        icon={<CheckCircle2 className="size-3.5 text-accent-green" />}
      />
      <StatsTile
        label={t('acceptance.metrics.failedOrWaived')}
        value={failedOrWaivedCount}
        icon={<ShieldAlert className="size-3.5 text-accent-red" />}
      />
      <StatsTile
        label={t('acceptanceDetail.props.cost')}
        value={totalCost == null ? '—' : '$' + totalCost.toFixed(2)}
        icon={<DollarSign className="size-3.5 text-accent-purple" />}
      />
    </StatsGrid>
  );
}

/** screens 语言统计瓦片（label 上安静、值下 24px tabular） */
function StatsGrid({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border/60 bg-border/60 md:grid-cols-6">
      {children}
    </div>
  );
}

function StatsTile({
  label,
  value,
  icon,
}: {
  label: string;
  value: number | string;
  icon?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1 bg-card px-3.5 py-3">
      <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
        {icon}
        <span className="min-w-0 flex-1 truncate">{label}</span>
      </span>
      <span className="text-2xl font-medium leading-tight tabular-nums text-foreground">{value}</span>
    </div>
  );
}

// 状态分布卡（ui/card → hairline 卡片直绘）
function StatusDistributionCard({ acceptances }: { acceptances: Acceptance[] }) {
  const { t } = useTranslation();
  return (
    <section className="rounded-lg border border-border/60 bg-card">
      <h3 className="px-4 pb-2 pt-3.5 text-xs font-medium text-muted-foreground">
        {t('acceptance.filter.status')}
      </h3>
      <div className="space-y-2 px-4 pb-3.5">
        {STATUS_ORDER.map((status) => {
          const count = acceptances.filter((a) => a.status === status).length;
          const cfg = STATUS_CONFIG[status];
          const Icon = cfg.icon;
          const pct = acceptances.length > 0 ? Math.round((count / acceptances.length) * 100) : 0;
          return (
            <div key={status} className="flex items-center gap-3">
              <Icon className={cn('size-3.5 shrink-0', cfg.color)} />
              <span className="w-20 shrink-0 text-xs">{t(cfg.labelKey)}</span>
              <Progress value={pct} className="h-1.5 flex-1" />
              <span className="w-6 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
                {count}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

// 审计风险卡（ui/card → hairline 卡片直绘）
function AuditRiskCard({
  acceptances,
  onShowBlocking,
}: {
  acceptances: Acceptance[];
  onShowBlocking: () => void;
}) {
  const { t } = useTranslation();
  const risks: AuditRisk[] = ['red', 'yellow', 'green'];
  const redCount = acceptances.filter((a) => a.auditReport?.riskLevel === 'red').length;

  return (
    <section className="rounded-lg border border-border/60 bg-card">
      <h3 className="flex items-center gap-2 px-4 pb-2 pt-3.5 text-xs font-medium text-muted-foreground">
        {t('acceptance.filter.risk')}
        {redCount > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full border border-accent-red/40 bg-accent-red/10 px-1.5 py-0.5 text-3xs font-medium text-accent-red">
            <AlertTriangle className="size-2.5" />
            {redCount}
          </span>
        )}
      </h3>
      <div className="space-y-3 px-4 pb-3.5">
        {risks.map((risk) => {
          const count = acceptances.filter((a) => a.auditReport?.riskLevel === risk).length;
          const cfg = RISK_CONFIG[risk];
          const pct = acceptances.length > 0 ? Math.round((count / acceptances.length) * 100) : 0;
          return (
            <div key={risk} className="flex items-center gap-3">
              <span className={cn('size-2 shrink-0 rounded-full', cfg.dot)} />
              <span className={cn('w-20 shrink-0 text-xs font-medium', cfg.color)}>{t(cfg.labelKey)}</span>
              <Progress value={pct} className="h-1.5 flex-1" />
              <span className="w-6 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
                {count}
              </span>
            </div>
          );
        })}
        {redCount > 0 && (
          <button
            className="mt-2 flex items-center gap-1.5 text-xs text-accent-red transition-colors hover:opacity-80"
            onClick={onShowBlocking}
          >
            {t('acceptance.risk.red')} × {redCount}
          </button>
        )}
      </div>
    </section>
  );
}

// 主页面
export function AcceptanceListPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const confirmAction = useConfirm();
  const cardsVisible = usePersistentToggle('acceptance-list.stats');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<AcceptanceStatus | 'all'>('all');
  const [riskFilter, setRiskFilter] = useState<AuditRisk | 'all'>('all');
  const [page, setPage] = useState(1);
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  // 表格翻页会短暂卸载。只保存显式勾选的记录，当前页总用新数据。
  const { mutateAsync: editAcceptance } = useUpdateAcceptance();
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [focusId, setFocusId] = useState<string>();
  const [bulk, setBulk] = useState(false);
  const { ref, narrow } = useNarrowPane(900);
  const [filterOpen, setFilterOpen] = useState(false);

  const toolbar = useIssueViews({
    key: 'acceptance-list',
    defaults: [
      {
        id: 'all',
        name: t('common.all'),
        icon: 'check',
        builtIn: true,
        snapshot: { search: '', status: 'all', risk: 'all', viewMode: 'list' },
      },
    ],
    onApply: (snapshot) => {
      const snap = (snapshot ?? {}) as Partial<{
        search: string;
        status: AcceptanceStatus | 'all';
        risk: AuditRisk | 'all';
        viewMode: ViewMode;
      }>;
      setSearch(snap.search ?? '');
      setStatusFilter(snap.status ?? 'all');
      setRiskFilter(snap.risk ?? 'all');
      setViewMode(snap.viewMode ?? 'list');
    },
  });
  const { updateActiveSnapshot } = toolbar;

  useEffect(() => {
    updateActiveSnapshot({ search, status: statusFilter, risk: riskFilter, viewMode });
  }, [updateActiveSnapshot, search, statusFilter, riskFilter, viewMode]);

  // 服务端筛选：status + projectId + 分页；risk/search 为当前页客户端过滤
  const {
    data: pageData,
    isLoading,
    isError,
    refetch,
    isPlaceholderData,
  } = useAcceptanceList({
    status: statusFilter === 'all' ? undefined : statusFilter,
    page,
    pageSize: 20,
  });

  const acceptances: Acceptance[] = pageData?.items ?? [];
  const meta = pageData?.meta;

  const filteredAcceptances = acceptances.filter((a) => {
    if (search) {
      const q = search.toLowerCase();
      if (
        !(a.title?.toLowerCase().includes(q) ?? false) &&
        !(a.issue?.title?.toLowerCase().includes(q) ?? false)
      )
        return false;
    }
    if (riskFilter !== 'all' && a.auditReport?.riskLevel !== riskFilter) return false;
    return true;
  });

  const tableState=usePagedTable(filteredAcceptances,JSON.stringify([statusFilter, riskFilter, search, viewMode]));
  // 空态接管判定：搜索 / 状态 / 风险任一生效时，空态提供「清除筛选」入口
  const hasActiveFilters = search.trim() !== '' || statusFilter !== 'all' || riskFilter !== 'all';
  const activeFilterCount = [statusFilter !== 'all', riskFilter !== 'all', !!search].filter(Boolean).length;

  const handleStatusChange = (value: AcceptanceStatus | 'all') => {
    setStatusFilter(value);
    setPage(1);
  };

  // 批量删除（并行调用单删端点，完成后统一刷新）
  const handleBulkDelete = async (selected: Acceptance[], clear: () => void) => {
    const ok = await confirmAction({
      title: t('tablePilot.deleteConfirm', { count: selected.length }),
      description: selected.map(a => a.title || a.issue?.title || a.id).join('、'),
      variant: 'destructive',
    });
    if (!ok) return;
    setBulkDeleting(true);
    try {
      if (selected.some(a => !filteredAcceptances.some(row => row.id === a.id))) {
        const fresh = await Promise.allSettled(selected.map(a => acceptanceApi.findOne(a.id)));
        if (fresh.some((item, i) => item.status === 'rejected' ||
            item.value.id !== selected[i].id || item.value.status !== selected[i].status ||
            item.value.updatedAt !== selected[i].updatedAt)) {
          toast.error(t('tablePilot.deleteBlocked'));
          return;
        }
      }
      const results = await Promise.allSettled(selected.map((a) => acceptanceApi.remove(a.id)));
      const failed = results.filter((r) => r.status === 'rejected').length;
      if (failed > 0) {
        toast.info(`${selected.length - failed} 已删除 · ${failed} 失败`);
      } else {
        toast.success(`${selected.length} 已删除`);
      }
    } finally {
      setBulkDeleting(false);
      clear();
      qc.invalidateQueries({ queryKey: ['acceptance'] });
    }
  };

  // ── 表格视图列定义（客户端排序 = 当前页内排序） ──────────────
  const columns = useMemo<ColumnDef<Acceptance, unknown>[]>(
    () => [
      {
        accessorKey: 'status',
        header: t('acceptance.filter.status'),
        size: 110,
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        accessorFn: (a) => a.title ?? '',
        id: 'title',
        header: t('tablePilot.acceptanceTitle'),
        cell: ({row:{original:item}}) => {
          const title = <span className="flex min-w-0 items-center gap-1.5 truncate">
            <span className="truncate" title={item.title || undefined}>{item.title || t('acceptance.title')}</span>
            {isActiveAcceptance(item) && <Badge tone="neutral" className="shrink-0 text-3xs">{t('acceptance.activeBadge')}</Badge>}
          </span>;
          return item.status==='draft' ? (
            <InlineNameCell value={item.title ?? ''} label={t('tablePilot.acceptanceTitle')}
              onSave={next => editAcceptance({id:item.id,patch:{title:next}})}>{title}</InlineNameCell>
          ) : title;
        },
      },
      {
        accessorFn: (a) => a.issue?.title ?? '',
        id: 'issue',
        header: t('acceptanceDetail.props.task'),
        cell: ({ row }) => (
          <span className="block truncate" title={row.original.issue?.title}>{row.original.issue?.title ?? '—'}</span>
        ),
      },
      {
        id:'project',
        header:t('tablePilot.project'),
        accessorFn: a=>a.issue?.project?.name ?? '',
        cell: ({row})=><span className="block truncate text-xs text-muted-foreground" title={row.original.issue?.project?.name}>{row.original.issue?.project?.name ?? '—'}</span>,
      },
      {
        accessorKey: 'completionType',
        header: t('acceptanceDetail.props.completionType'),
        size: 120,
        cell: ({row})=><span className="block truncate text-xs text-muted-foreground">{t('acceptance.completionType.'+row.original.completionType)}</span>,
      },
      {
        id: 'criteria',
        header: t('acceptanceDetail.tabs.criteria'),
        accessorFn: (a) => a.criteria?.filter((c) => c.status === 'passed').length ?? 0,
        cell: ({ row }) => {
          const criteria = row.original.criteria ?? [];
          const passed = criteria.filter((c) => c.status === 'passed').length;
          return (
            <span className="flex items-center gap-2 tabular-nums">
              <Progress
                value={criteria.length ? (passed / criteria.length) * 100 : 0}
                className="h-1.5 w-14"
              />
              <span className="text-xs text-muted-foreground">
                {passed}/{criteria.length}
              </span>
            </span>
          );
        },
      },
      {
        accessorFn: (a) => a.auditReport?.riskLevel ?? '',
        id: 'risk',
        header: t('acceptance.filter.risk'),
        size: 110,
        cell: ({ row }) => {
          const risk = row.original.auditReport?.riskLevel as AuditRisk | undefined;
          if (!risk) return <span className="text-xs text-muted-foreground/40">—</span>;
          const cfg = RISK_CONFIG[risk];
          return (
            <span className="flex items-center gap-1.5">
              <span className={cn('size-2 rounded-full', cfg.dot)} />
              <span className={cn('text-xs font-medium', cfg.color)}>{t(cfg.labelKey)}</span>
            </span>
          );
        },
      },
      {
        accessorKey: 'totalCost',
        header: t('acceptanceDetail.props.cost'),
        size: 90,
        cell: ({ row }) => (
          <span className="tabular-nums text-xs text-muted-foreground">
            {row.original.totalCost != null ? `$${row.original.totalCost.toFixed(2)}` : '—'}
          </span>
        ),
      },
      {
        accessorKey: 'createdAt',
        header: t('acceptanceDetail.props.createdAt'),
        size: 110,
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {row.original.createdAt ? new Date(row.original.createdAt).toLocaleDateString() : '—'}
          </span>
        ),
      },
    ],
    [t, editAcceptance],
  );

  const focused =
    filteredAcceptances.find((a) => a.id === focusId) ??
    filteredAcceptances.find((a) => a.status === 'in_review') ??
    filteredAcceptances[0];
  const checked = filteredAcceptances.filter((a) => selectedIds.includes(a.id));
  const choose = (a: Acceptance) => {
    if (bulkDeleting) return;
    if (bulk)
      setSelectedIds((prev) => (prev.includes(a.id) ? prev.filter((id) => id !== a.id) : [...prev, a.id]));
    else if (narrow) navigate('/app/acceptance/' + a.id);
    else setFocusId(a.id);
  };
  const ACCEPTANCE_ENTITY = getEntityIcon('acceptance');

  return (
    <div
      ref={ref}
      className="ordo-acceptance-list"
      data-ai-page={AI_PAGE}
      data-ai-component={`${AI_PAGE}.shell`}
      data-ai-role="page"
    >
      <header className="ordo-acc-header">
        <h1 className="ui-ib-list__title">
          <span>{t('acceptance.title')}</span>
          <span className="text-xs font-normal tabular-nums text-muted-foreground/70">
            {meta?.total ?? 0}
          </span>
        </h1>
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          <FavoriteToggle label={t('acceptance.title').toString().trim()} aiId={`${AI_PAGE}.favorite`} />
          <Button
            variant="ghost"
            size="sm"
            icon={<Eye size={14} />}
            aria-pressed={cardsVisible?.visible}
            onClick={cardsVisible?.toggle}
            className="text-muted-foreground"
            data-ai-component={`${AI_PAGE}.stats-toggle`}
          >
            {cardsVisible?.visible ? t('flat.accHideStats') : t('flat.accStats')}
          </Button>
          <Button
            size="sm"
            icon={<Plus className="size-3.5" />}
            onClick={() => setShowCreateDialog(true)}
            data-ai-component="acceptance.acceptance-list.new-button"
            data-ai-action="acceptance.acceptance-list.new-button.click"
            data-ai-role="submit"
          >
            {t('acceptance.new')}
          </Button>
        </div>
      </header>

      <AcceptanceFormDialog
        open={showCreateDialog}
        onOpenChange={setShowCreateDialog}
        onSuccess={(id) => navigate(`/app/acceptance/${id}`)}
      />

      {/* Toolbar（screens 安静工具行） */}
      <header className="ordo-acc-tools" data-ai-component={`${AI_PAGE}.context-bar`} data-ai-role="filter">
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
        <div className="justify-self-center">
          <SegmentedControl<string>
            size="sm"
            variant="buttons"
            value={viewMode}
            onChange={(v) => {
              setViewMode(v as ViewMode);
              setBulk(false);
              setSelectedIds([]);
            }}
            options={[
              { value: 'list', label: t('acceptance.view.list'), icon: <Rows3 className="size-3.5" /> },
              { value: 'table', label: t('acceptance.view.table'), icon: <Table2 className="size-3.5" /> },
            ]}
            aria-label={t('viewDisplay.display', 'Display')}
          />
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-2">
          {/* 筛选（状态/风险勾选 + 内容搜索，aui Popover+Checkbox 组合） */}
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => setFilterOpen((v) => !v)}
              aria-haspopup="dialog"
              aria-expanded={filterOpen}
              aria-label={t('common.filters', 'Filter')}
              title={t('common.filters', 'Filter')}
              data-ai-component={`${AI_PAGE}.filter-menu`}
              className={cn(
                'flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition-colors select-none',
                activeFilterCount
                  ? 'border-primary/40 bg-primary/5 text-primary hover:bg-primary/10'
                  : 'border-border/60 bg-card text-muted-foreground hover:border-border hover:text-foreground',
              )}
            >
              <SlidersHorizontal className="size-3.5" strokeWidth={1.75} />
              <span>{t('common.filters', 'Filter')}</span>
              {activeFilterCount ? (
                <span className="flex size-4 items-center justify-center rounded-full bg-primary text-3xs font-semibold text-primary-foreground">
                  {activeFilterCount}
                </span>
              ) : null}
            </button>
            <Popover
              open={filterOpen}
              onClose={() => setFilterOpen(false)}
              title={t('common.filters', 'Filter')}
              width={264}
              side="bottom"
              align="end"
            >
              <div className="flex flex-col gap-2">
                <TextField
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t('acceptance.searchPlaceholder')}
                  size="sm"
                  aria-label={t('acceptance.searchPlaceholder')}
                />
                <div className="text-3xs font-medium text-muted-foreground/70">
                  {t('acceptance.filter.status')}
                </div>
                {(['all', ...STATUS_ORDER] as const).map((value) => (
                  <label
                    key={`status-${value}`}
                    className="flex cursor-pointer items-center gap-2 rounded-md px-1 py-1 text-xs text-foreground transition-colors hover:bg-muted/50"
                  >
                    <Checkbox
                      checked={statusFilter === value}
                      onChange={() => handleStatusChange(value)}
                      aria-label={
                        value === 'all'
                          ? t('common.all')
                          : t(STATUS_CONFIG[value as AcceptanceStatus].labelKey)
                      }
                    />
                    <span className="min-w-0 flex-1 truncate">
                      {value === 'all'
                        ? t('common.all')
                        : t(STATUS_CONFIG[value as AcceptanceStatus].labelKey)}
                    </span>
                  </label>
                ))}
                <div className="border-t border-border/60 pt-2 text-3xs font-medium text-muted-foreground/70">
                  {t('acceptance.filter.risk')}
                </div>
                {(['all', 'red', 'yellow', 'green'] as const).map((value) => (
                  <label
                    key={`risk-${value}`}
                    className="flex cursor-pointer items-center gap-2 rounded-md px-1 py-1 text-xs text-foreground transition-colors hover:bg-muted/50"
                  >
                    <Checkbox
                      checked={riskFilter === value}
                      onChange={() => setRiskFilter(value)}
                      aria-label={
                        value === 'all' ? t('common.all') : t(RISK_CONFIG[value as AuditRisk].labelKey)
                      }
                    />
                    <span className="min-w-0 flex-1 truncate">
                      {value === 'all' ? t('common.all') : t(RISK_CONFIG[value as AuditRisk].labelKey)}
                    </span>
                  </label>
                ))}
              </div>
            </Popover>
          </div>
        </div>
      </header>

      {/* 主体：空态由页面统一接管（页面层级标准）——契约池为空走 A 类整页空态，
          筛选后为空走 C 类紧凑空态；双视图不再各自维护空态形态。 */}
      {isError ? (
        <p role="alert" className="p-5">
          {t('flat.accError')}{' '}
          <Button variant="secondary" size="sm" onClick={() => refetch()}>
            {t('common.retry')}
          </Button>
        </p>
      ) : !isLoading && acceptances.length === 0 && page === 1 ? (
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          {hasActiveFilters ? (
            <EmptyState
              icon={SearchX}
              title={t('acceptance.emptyFiltered', '未找到匹配的验收契约')}
              description={t('acceptance.emptyFilteredHint', '换个关键词，或清除筛选条件再试')}
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setSearch('');
                    setStatusFilter('all');
                    setRiskFilter('all');
                    setPage(1);
                  }}
                >
                  {t('common.clearFilters', '清除筛选')}
                </Button>
              }
            />
          ) : (
            <EmptyState
              variant="page"
              icon={ACCEPTANCE_ENTITY.icon}
              title={t('acceptance.empty')}
              description={t('acceptance.emptyHint')}
              action={
                <Button size="sm" icon={<Plus size={16} />} onClick={() => setShowCreateDialog(true)}>
                  {t('acceptance.new')}
                </Button>
              }
            />
          )}
        </div>
      ) : (
        <>
          {/* KPI + 概览卡（页头切换） */}
          {cardsVisible?.visible ? (
            isLoading ? (
              <div className="grid grid-cols-2 gap-3 md:grid-cols-6">
                {[...Array(6)].map((_, i) => (
                  <Skeleton key={i} className="h-24" />
                ))}
              </div>
            ) : (
              <>
                <div className="ordo-acc-overview">
                  <KPIStats acceptances={acceptances} />
                  <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                    <StatusDistributionCard acceptances={acceptances} />
                    <AuditRiskCard acceptances={acceptances} onShowBlocking={() => setRiskFilter('red')} />
                  </div>
                </div>
              </>
            )
          ) : null}

          {viewMode === 'table' ? (
            <div className="min-h-0 flex-1 overflow-auto p-4">
              {isLoading || isPlaceholderData ? (
                <Skeleton className="h-64" />
              ) : (
                <DataTable<Acceptance>
                  caption={t('tablePilot.acceptanceTable')}
                  className="work-grid accept-grid"
                  compactColumns={['title','status']}
                  {...tableState}
                  columns={columns}
                  data={filteredAcceptances}
                  getRowId={(a) => a.id}
                  onRowClick={(a) => navigate(`/app/acceptance/${a.id}`)}
                  enableSelection
                  getRowLabel={a => a.title || a.issue?.title || a.id}
                  selectionActions={(selected, clear) => (
                    <ListActionButton
                      onClick={() => handleBulkDelete(selected, clear)}
                      disabled={bulkDeleting}
                      className="text-destructive hover:text-destructive"
                    >
                      {t('common.delete')}
                    </ListActionButton>
                  )}
                  manualPagination={
                    meta
                      ? {
                          page,
                          pageSize: meta.pageSize,
                          total: meta.total,
                          onPageChange: setPage,
                        }
                      : undefined
                  }
                  emptyContent={
                    <EmptyState
                      icon={SearchX}
                      title={t('acceptance.emptyFiltered', '未找到匹配的验收契约')}
                      description={t('acceptance.emptyFilteredHint', '换个关键词，或清除筛选条件再试')}
                      className="min-h-40"
                    />
                  }
                />
              )}
            </div>
          ) : (
            <div className="ui-ib ordo-acc-inbox" data-narrow={narrow || undefined}>
              <aside className="ui-ib-list">
                <div className="ui-ib-list__head">
                  <h2 className="ui-ib-list__title">
                    {t('flat.accQueue')}{' '}
                    <span className="ui-ib-list__count">{filteredAcceptances.length}</span>
                  </h2>
                  <div className="flex items-center gap-1">
                    {bulk && checked.length > 0 && (
                      <Button
                        size="sm"
                        variant="destructive"
                        disabled={bulkDeleting || isPlaceholderData}
                        onClick={() =>
                          handleBulkDelete(checked, () => {
                            setSelectedIds([]);
                            setBulk(false);
                          })
                        }
                      >
                        {t('flat.accBulk', { n: checked.length })}
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-pressed={bulk}
                      disabled={bulkDeleting}
                      onClick={() => {
                        setBulk(!bulk);
                        setSelectedIds([]);
                      }}
                    >
                      {t(bulk ? 'flat.accExit' : 'flat.accSelect')}
                    </Button>
                  </div>
                </div>
                {isLoading || isPlaceholderData ? (
                  <div className="space-y-3 p-4">
                    {[1, 2, 3].map((k) => (
                      <Skeleton key={k} height={44} />
                    ))}
                  </div>
                ) : (
                  <div
                    className="ui-ib-rows"
                    role="listbox"
                    aria-label={t('flat.accQueue')}
                    aria-multiselectable={bulk}
                    onKeyDown={(e) => {
                      const options = [...e.currentTarget.querySelectorAll<HTMLElement>('[role=option]')];
                      const at = options.indexOf(e.target as HTMLElement);
                      const step = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: options.length - 1 }[
                        e.key
                      ];
                      if (step == null || !options.length) return;
                      e.preventDefault();
                      const index = (step + options.length) % options.length;
                      options[index]?.focus();
                      if (!bulk) setFocusId(filteredAcceptances[index].id);
                    }}
                  >
                    {filteredAcceptances.map((a) => {
                      const status = STATUS_CONFIG[a.status] || STATUS_CONFIG.pending;
                      const selected = bulk ? selectedIds.includes(a.id) : !narrow && a.id === focused?.id;
                      const Icon = bulk ? (selected ? CheckCircle2 : Circle) : status.icon;
                      const criteria = a.criteria ?? [];
                      const progress =
                        criteria.filter((c) => c.status === 'passed').length + '/' + criteria.length;
                      return (
                        <InboxRow
                          key={a.id}
                          selected={selected}
                          tabStop={focused?.id === a.id}
                          onPick={() => choose(a)}
                          item={{
                            id: a.id,
                            question: a.title || a.issue?.title || t('acceptance.title'),
                            task: [
                              t(status.labelKey),
                              a.issue?.project?.name,
                              a.auditReport?.riskLevel && t(RISK_CONFIG[a.auditReport.riskLevel].labelKey),
                              a.title && a.issue?.title,
                            ]
                              .filter(Boolean)
                              .join(' · '),
                            kind: a.status === 'in_review' ? 'pick' : 'done',
                            unread: bulk ? selected : a.status === 'in_review',
                          }}
                          time={progress}
                          icon={<Icon size={15} className={bulk ? '' : status.color} />}
                        />
                      );
                    })}
                    {!filteredAcceptances.length && (
                      <p className="ui-ib-rows__empty">{t('acceptance.emptyFiltered')}</p>
                    )}
                  </div>
                )}
                <div className="ordo-acc-pages">
                  {meta && meta.totalPages > 1 && (
                    <span className="flex items-center gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="size-7 p-0"
                        aria-label={t('flat.accPrev')}
                        disabled={page <= 1 || isPlaceholderData}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                      >
                        <ChevronLeft className="size-4" />
                      </Button>
                      {t('acceptance.pagination.page', {
                        page: meta.page,
                        totalPages: meta.totalPages,
                        total: meta.total,
                      })}
                      <Button
                        variant="ghost"
                        size="sm"
                        className="size-7 p-0"
                        aria-label={t('flat.accNext')}
                        disabled={page >= meta.totalPages || isPlaceholderData}
                        onClick={() => setPage((p) => p + 1)}
                      >
                        <ChevronRight className="size-4" />
                      </Button>
                    </span>
                  )}
                </div>
              </aside>
              {!narrow &&
                (focused && !isPlaceholderData ? (
                  <AcceptanceReader key={focused.id} id={focused.id} embedded />
                ) : (
                  <div className="ui-ib-center">
                    {!isLoading && !isPlaceholderData && t('acceptance.emptyFiltered')}
                  </div>
                ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
