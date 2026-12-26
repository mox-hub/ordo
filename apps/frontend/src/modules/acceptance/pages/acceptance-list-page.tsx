/**
 * 验收中心列表页（批 7 affectui screens 化重写）
 * 版式参考：D:/workspace/affectui/screens/files.tsx（中贴合：SectionHead 安静段头
 * + 卡网格 + 空态）；数据层 hooks/api 零改动复用。
 * 骨架清偿：PageShell / PageHeader / QuickCardsToggle / HeaderActionButton /
 * ToolbarRow / StatusPill / IconStack / ui/card 全部退役——头部为 screens 安静
 * 头部（实体图标 + 标题 + 计数 + 动作），工具行为 OIssueViews + SegmentedControl +
 * OFilterPopover（状态/风险勾选 + 内容搜索）；统计卡复用 shared 适配器
 * （批 5 已 aui 化），分布/风险卡以 hairline 卡片直绘。
 */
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
  FolderKanban,
  Target,
  Sparkles,
  DollarSign,
  Eye,
  ArrowUpRight,
  SearchX,
  SlidersHorizontal,
} from 'lucide-react';
import { EmptyState } from '@/shared/components/empty-state';
import { usePersistentToggle } from '@/shared/hooks/use-persistent-toggle';
import { useAcceptanceList } from '../hooks/use-acceptance';
import { AcceptanceFormDialog } from '../components/acceptance-form-dialog';
import { DataList, ListActionButton } from '@/shared/components/data-list';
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

const STATUS_ORDER: AcceptanceStatus[] = [
  'in_review',
  'draft',
  'pending',
  'passed',
  'failed',
  'waived',
];

// 状态徽章（StatusPill → aui Badge，语义 tone 映射保持）
function StatusBadge({ status }: { status: AcceptanceStatus }) {
  const { t } = useTranslation();
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.pending;
  const Icon = cfg.icon;
  return (
    <Badge tone={cfg.tone} className="gap-1">
      <Icon className="size-3" />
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
  const totalCost = acceptances.reduce((sum, a) => sum + (a.totalCost ?? 0), 0);

  return (
    <StatsGrid>
      <StatsTile label={t('acceptance.metrics.total')} value={acceptances.length} icon={<ShieldCheck className="size-3.5" />} />
      <StatsTile label={t('acceptance.metrics.active')} value={activeCount} icon={<Clock className="size-3.5 text-accent-blue" />} />
      <StatsTile label={t('acceptance.metrics.inReview')} value={inReviewCount} icon={<Eye className="size-3.5 text-accent-blue" />} />
      <StatsTile label={t('acceptance.metrics.passed')} value={passedCount} icon={<CheckCircle2 className="size-3.5 text-accent-green" />} />
      <StatsTile label={t('acceptance.metrics.failedOrWaived')} value={failedOrWaivedCount} icon={<ShieldAlert className="size-3.5 text-accent-red" />} />
      <StatsTile label={t('acceptanceDetail.props.cost')} value={`$${totalCost.toFixed(1)}`} icon={<DollarSign className="size-3.5 text-accent-purple" />} />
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

function StatsTile({ label, value, icon }: { label: string; value: number | string; icon?: React.ReactNode }) {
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
          const pct =
            acceptances.length > 0 ? Math.round((count / acceptances.length) * 100) : 0;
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
          const pct =
            acceptances.length > 0 ? Math.round((count / acceptances.length) * 100) : 0;
          return (
            <div key={risk} className="flex items-center gap-3">
              <span className={cn('size-2 shrink-0 rounded-full', cfg.dot)} />
              <span className={cn('w-20 shrink-0 text-xs font-medium', cfg.color)}>
                {t(cfg.labelKey)}
              </span>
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
            <Eye className="size-3.5" />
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
  const [bulkDeleting, setBulkDeleting] = useState(false);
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
  const { data: pageData, isLoading } = useAcceptanceList({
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

  // 空态接管判定：搜索 / 状态 / 风险任一生效时，空态提供「清除筛选」入口
  const hasActiveFilters =
    search.trim() !== '' || statusFilter !== 'all' || riskFilter !== 'all';
  const activeFilterCount = [statusFilter !== 'all', riskFilter !== 'all', !!search].filter(
    Boolean,
  ).length;

  const handleStatusChange = (value: AcceptanceStatus | 'all') => {
    setStatusFilter(value);
    setPage(1);
  };

  // 批量删除（并行调用单删端点，完成后统一刷新）
  const handleBulkDelete = async (
    selected: Acceptance[],
    clear: () => void,
  ) => {
    const ok = await confirmAction({
      title: t('common.deleteConfirm'),
      variant: 'destructive',
    });
    if (!ok) return;
    setBulkDeleting(true);
    try {
      const results = await Promise.allSettled(
        selected.map((a) => acceptanceApi.remove(a.id)),
      );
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
        header: t('acceptance.form.name'),
        cell: ({ row }) => (
          <span className="flex max-w-60 items-center gap-1.5 truncate">
            <span className="truncate">{row.original.title || t('acceptance.title')}</span>
            {isActiveAcceptance(row.original) && (
              <Badge tone="neutral" className="shrink-0 text-3xs">
                {t('acceptance.activeBadge')}
              </Badge>
            )}
          </span>
        ),
      },
      {
        accessorFn: (a) => a.issue?.title ?? '',
        id: 'issue',
        header: t('acceptanceDetail.props.task'),
        cell: ({ row }) => (
          <span className="flex max-w-44 flex-col truncate">
            <span className="truncate">{row.original.issue?.title ?? '—'}</span>
            {row.original.issue?.project?.name && (
              <span className="truncate text-xs text-muted-foreground">
                {row.original.issue.project.name}
              </span>
            )}
          </span>
        ),
      },
      {
        accessorKey: 'completionType',
        header: t('acceptanceDetail.props.completionType'),
        size: 120,
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {t(`acceptance.completionType.${row.original.completionType}`)}
          </span>
        ),
      },
      {
        id: 'criteria',
        header: t('acceptanceDetail.tabs.criteria'),
        accessorFn: (a) =>
          a.criteria?.filter((c) => c.status === 'passed').length ?? 0,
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
            {(row.original.totalCost ?? 0) > 0
              ? `$${row.original.totalCost!.toFixed(1)}`
              : '—'}
          </span>
        ),
      },
      {
        accessorKey: 'createdAt',
        header: t('acceptanceDetail.props.createdAt'),
        size: 110,
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {row.original.createdAt
              ? new Date(row.original.createdAt).toLocaleDateString()
              : '—'}
          </span>
        ),
      },
    ],
    [t],
  );

  const ACCEPTANCE_ENTITY = getEntityIcon('acceptance');

  return (
    <div
      className="flex min-h-0 flex-1 flex-col overflow-hidden bg-content-bg text-content-text"
      data-ai-page={AI_PAGE}
      data-ai-component={`${AI_PAGE}.shell`}
      data-ai-role="page"
    >
      {/* Header（screens 安静头部） */}
      <header className="flex h-12 shrink-0 items-center gap-3 px-5 [box-shadow:inset_0_-0.5px_0_var(--border)]">
        <span className="flex size-6 shrink-0 items-center justify-center rounded-md text-accent-green">
          <ACCEPTANCE_ENTITY.icon className="size-4" />
        </span>
        <h1 className="flex items-baseline gap-2 truncate text-[13px] font-medium leading-normal text-foreground">
          <span>{t('acceptance.title')}</span>
          <span className="text-xs font-normal tabular-nums text-muted-foreground/70">
            {meta?.total ?? 0}
          </span>
        </h1>
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          <FavoriteToggle label={t('acceptance.title').toString().trim()} aiId={`${AI_PAGE}.stats-toggle`} />
          <Button
            variant="ghost"
            size="sm"
            aria-pressed={cardsVisible?.visible}
            onClick={cardsVisible?.toggle}
            className="text-muted-foreground"
            data-ai-component={`${AI_PAGE}.stats-toggle`}
          >
            <Eye className="size-3.5" />
            {cardsVisible?.visible ? t('task.hideStats', 'Hide stats') : t('task.showStats', 'Stats')}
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
        <div className="justify-self-center">
          <SegmentedControl<string>
            size="sm"
            variant="buttons"
            value={viewMode}
            onChange={(v) => setViewMode(v as ViewMode)}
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
            <Popover open={filterOpen} onClose={() => setFilterOpen(false)} title={t('common.filters', 'Filter')} width={264} side="bottom" align="end">
              <div className="flex flex-col gap-2">
                <TextField
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t('acceptance.searchPlaceholder')}
                  size="sm"
                  aria-label={t('acceptance.searchPlaceholder')}
                />
                <div className="text-3xs font-medium text-muted-foreground/70">{t('acceptance.filter.status')}</div>
                {(['all', ...STATUS_ORDER] as const).map((value) => (
                  <label key={`status-${value}`} className="flex cursor-pointer items-center gap-2 rounded-md px-1 py-1 text-xs text-foreground transition-colors hover:bg-muted/50">
                    <Checkbox
                      checked={statusFilter === value}
                      onChange={() => handleStatusChange(value)}
                      aria-label={value === 'all' ? t('common.all') : t(STATUS_CONFIG[value as AcceptanceStatus].labelKey)}
                    />
                    <span className="min-w-0 flex-1 truncate">
                      {value === 'all' ? t('common.all') : t(STATUS_CONFIG[value as AcceptanceStatus].labelKey)}
                    </span>
                  </label>
                ))}
                <div className="border-t border-border/60 pt-2 text-3xs font-medium text-muted-foreground/70">{t('acceptance.filter.risk')}</div>
                {(['all', 'red', 'yellow', 'green'] as const).map((value) => (
                  <label key={`risk-${value}`} className="flex cursor-pointer items-center gap-2 rounded-md px-1 py-1 text-xs text-foreground transition-colors hover:bg-muted/50">
                    <Checkbox
                      checked={riskFilter === value}
                      onChange={() => setRiskFilter(value)}
                      aria-label={value === 'all' ? t('common.all') : t(RISK_CONFIG[value as AuditRisk].labelKey)}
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
      {!isLoading && acceptances.length === 0 ? (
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
                <Button size="sm" onClick={() => setShowCreateDialog(true)}>
                  <Plus className="size-4" />
                  {t('acceptance.new')}
                </Button>
              }
            />
          )}
        </div>
      ) : (
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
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
              <KPIStats acceptances={acceptances} />
              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                <StatusDistributionCard acceptances={acceptances} />
                <AuditRiskCard
                  acceptances={acceptances}
                  onShowBlocking={() => setRiskFilter('red')}
                />
              </div>
            </>
          )
        ) : null}

        {/* 结果计数 + 分页（table 视图 footer 自带，仅卡片视图显示） */}
        {viewMode === 'list' && (
          <div className="mb-3 mt-1 flex items-center justify-between text-xs text-muted-foreground">
            <span>{t('acceptance.results', { count: filteredAcceptances.length })}</span>
            {meta && meta.totalPages > 1 && (
              <span className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  className="size-7 p-0"
                  disabled={page <= 1}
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
                  disabled={page >= meta.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  <ChevronRight className="size-4" />
                </Button>
              </span>
            )}
          </div>
        )}

        {/* 列表：卡片 / 表格双视图 */}
        {viewMode === 'table' ? (
          isLoading ? (
            <Skeleton className="h-64" />
          ) : (
            <DataTable<Acceptance>
              columns={columns}
              data={filteredAcceptances}
              getRowId={(a) => a.id}
              onRowClick={(a) => navigate(`/app/acceptance/${a.id}`)}
              enableSelection
              selectedIds={selectedIds}
              onSelectedIdsChange={setSelectedIds}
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
          )
        ) : (
          <DataList<Acceptance>
            items={filteredAcceptances}
            loading={isLoading}
            selectable
            onItemClick={(ac) => navigate(`/app/acceptance/${ac.id}`)}
            emptyMessage={t('acceptance.emptyFiltered', '未找到匹配的验收契约')}
            emptyDescription={t('acceptance.emptyFilteredHint', '换个关键词，或清除筛选条件再试')}
            emptyIcon={SearchX}
            selectionActions={(selected, clear) => (
              <ListActionButton
                onClick={() => handleBulkDelete(selected, clear)}
                disabled={bulkDeleting}
                className="text-destructive hover:text-destructive"
              >
                {t('common.delete')}
              </ListActionButton>
            )}
            renderLeading={(acceptance) => {
              const cfg = STATUS_CONFIG[acceptance.status] ?? STATUS_CONFIG.pending;
              const StatusIcon = cfg.icon;
              return (
                <>
                  <StatusIcon className={cn('size-4 shrink-0', cfg.color)} />
                  <span className="truncate text-sm font-medium text-foreground">
                    {acceptance.title || t('acceptance.title')}
                  </span>
                  <StatusBadge status={acceptance.status} />
                  {isActiveAcceptance(acceptance) && (
                    <Badge tone="neutral" className="shrink-0 text-3xs">
                      {t('acceptance.activeBadge')}
                    </Badge>
                  )}
                  {acceptance.issue?.project?.name && (
                    <span className="hidden items-center gap-1 text-xs text-muted-foreground md:inline-flex">
                      <FolderKanban className="size-3 shrink-0" />
                      <span className="max-w-32 truncate">{acceptance.issue.project.name}</span>
                    </span>
                  )}
                  {acceptance.issue?.title && (
                    <span className="hidden items-center gap-1 text-xs text-muted-foreground sm:inline-flex">
                      <Target className="size-3 shrink-0" />
                      <span className="max-w-40 truncate">{acceptance.issue.title}</span>
                    </span>
                  )}
                  {(acceptance.executions?.length ?? 0) > 0 && (
                    <span className="hidden items-center gap-1 text-xs text-muted-foreground lg:inline-flex">
                      <Sparkles className="size-3 shrink-0" />
                      {acceptance.executions!.length}
                    </span>
                  )}
                </>
              );
            }}
            renderTrailing={(acceptance) => {
              const criteria = acceptance.criteria ?? [];
              const passedCriteria = criteria.filter((c) => c.status === 'passed').length;
              const totalCriteria = criteria.length;
              const progressPct =
                totalCriteria > 0 ? Math.round((passedCriteria / totalCriteria) * 100) : 0;
              const riskLevel = acceptance.auditReport?.riskLevel as AuditRisk | undefined;
              const risk = riskLevel ? RISK_CONFIG[riskLevel] : null;

              return (
                <div className="flex items-center gap-4">
                  {/* 验收标准进度 */}
                  <div className="hidden w-28 shrink-0 flex-col items-end gap-1 sm:flex">
                    <div className="flex w-full items-center gap-1.5">
                      <Progress value={progressPct} className="h-1.5 flex-1" />
                      <span className="w-10 text-right text-2xs tabular-nums text-muted-foreground">
                        {passedCriteria}/{totalCriteria}
                      </span>
                    </div>
                  </div>

                  {/* 审计风险 */}
                  {risk && riskLevel && (
                    <div className="hidden w-16 shrink-0 items-center gap-1.5 md:flex">
                      <span className={cn('size-2 rounded-full', risk.dot)} />
                      <span className={cn('text-xs font-medium', risk.color)}>
                        {t(risk.labelKey)}
                      </span>
                    </div>
                  )}

                  {/* 成本 */}
                  <div className="hidden w-14 shrink-0 text-right tabular-nums lg:block">
                    {(acceptance.totalCost ?? 0) > 0 ? (
                      <span className="text-xs text-muted-foreground">
                        ${acceptance.totalCost!.toFixed(1)}
                      </span>
                    ) : (
                      <span className="text-xs text-muted-foreground/40">—</span>
                    )}
                  </div>

                  <ArrowUpRight className="size-3.5 shrink-0 text-muted-foreground/40 transition-colors group-hover:text-foreground" />
                </div>
              );
            }}
          />
        )}
      </div>
      )}
    </div>
  );
}
