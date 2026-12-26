/**
 * DashboardPage - 全局仪表盘（批 10 affectui screens 化重写）
 *
 * 版式参考：D:/workspace/affectui/screens/analytics.tsx（高贴合：安静头部 + KPI 统计
 * 瓦片行 + 图卡网格）；数据层走真实契约 GET /dashboard/overview（hooks/api 零改动），
 * 后端实装前由 msw 演示（?mock_scenario 可评审三态）。页面仅做装配。
 *
 * 骨架清偿：PageShell / PageHeader（nodeToText）/ ui/card / AsyncState / StatusPill /
 * StatTile（semantic）全部退役——布局 = screens 版式 flex 链自绘（h-12 安静头部 +
 * 主区自滚动），KPI 行 = aui StatCard（统计瓦片，onClick 下钻保位），弹窗内统计块 =
 * 本地 QuietTile（StatTile 等价自绘），风险徽章 = aui Badge（StatusPill tone 映射）。
 * 加载/错误态 = AsyncState 等价自绘（骨架网格 + EmptyState 重试），「诚实降级」清单
 * （预算/风险表/容量/快照）沿用现有降级渲染，不新造假数据。
 * data-ai 协议：aiPage 值逐字保留。
 */

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users, Bug, CheckSquare, AlertTriangle,
  GitBranch, Shield,
  LayoutDashboard,
} from 'lucide-react';
import { FavoriteToggle } from '@/shared/components/favorite-toggle';
import { Badge } from '@/components/aui/badge';
import { Progress } from '@/components/aui/o-progress';
import { Button } from '@/components/aui/button';
import { Dialog } from '@/components/aui/dialog';
import { StatCard } from '@/components/aui/stat-card';
import { EmptyState } from '@/shared/components/empty-state';
import { Skeleton } from '@/components/aui/skeleton';
import { useTranslation } from '@/hooks/useTranslation';
import { useDashboardOverview } from '../hooks/use-dashboard-overview';
import { GlobalOverviewPanels } from '../components/dashboard/global-overview-charts';
import type { DashboardOverview, DashboardRiskSeverity } from '../api/dashboard-api';
import { CORE_AI_PAGE_IDS } from '@/shared/layout/ai-identifiers';

const AI_PAGE = CORE_AI_PAGE_IDS.dashboardOverview;

// 内置 AI / 健康快照 KPI 已随定位重审下线（2026-12）；成本卡不再有本地弹窗
type DialogType = 'team' | 'bugs' | 'tasks' | 'risks' | null;

const RISK_SEVERITY_TONE: Record<DashboardRiskSeverity, 'danger' | 'warning' | 'neutral'> = {
  critical: 'danger',
  high: 'warning',
  medium: 'neutral',
};

/** 弹窗内的统计块（semantic StatTile 等价自绘：标签 + 数值安静瓦片） */
function QuietTile({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-border bg-card p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-lg font-semibold leading-none text-foreground">{value}</p>
    </div>
  );
}

/** 展示卡（ui/card 退役后的安静卡壳：发丝边框 + 标题行 + 内容区） */
function QuietCard({
  title,
  icon,
  action,
  children,
}: {
  title: React.ReactNode;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-lg border border-border bg-card">
      <div className="flex items-center gap-2 px-4 pt-3.5 text-sm font-medium text-foreground">
        {icon}
        <span className="min-w-0 flex-1 truncate">{title}</span>
        {action}
      </div>
      <div className="px-4 pb-4 pt-2">{children}</div>
    </section>
  );
}

// ─── Drill-down 弹窗 ─────────────────────────────────────────────────────────
function TeamDialog({ data, open, onClose }: { data: DashboardOverview['team']; open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <Dialog
      open={open}
      onOpenChange={onClose}
      width={576}
      title={
        <span className="flex items-center gap-2">
          <Users className="size-4" />
          {t('dashboard.dialog.team')}
        </span>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-3">
          <QuietTile label={t('dashboard.team.total')} value={data.totalMembers} />
          <QuietTile label={t('dashboard.team.activeTasks')} value={data.activeTasks} />
          <QuietTile label={t('dashboard.team.avgLoad')} value={`${data.avgLoadPct}%`} />
        </div>
        <div className="space-y-3">
          <p className="text-xs font-medium text-muted-foreground">{t('dashboard.team.activity')}</p>
          {data.members.map((member) => (
            <div key={member.id} className="flex items-center gap-3 p-3 border border-border rounded-lg">
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{member.name}</p>
                <p className="text-xs text-muted-foreground">{member.role}</p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-xs font-medium">{member.activeTasks} {t('dashboard.team.active')}</p>
                <p className="text-xs text-muted-foreground">{member.completedThisWeek} {t('dashboard.team.done')}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </Dialog>
  );
}

function BugsDialog({ data, open, onClose }: { data: DashboardOverview['delivery']; open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <Dialog
      open={open}
      onOpenChange={onClose}
      width={576}
      title={
        <span className="flex items-center gap-2">
          <Bug className="size-4" />
          {t('dashboard.dialog.bugs')}
        </span>
      }
    >
      <div className="grid grid-cols-3 gap-3">
        <QuietTile label={t('dashboard.bugs.critical')} value={<span className="text-destructive">{data.criticalBugs}</span>} />
        <QuietTile label={t('dashboard.bugs.open')} value={<span className="text-accent-blue">{data.openBugs}</span>} />
        <QuietTile label={t('dashboard.bugs.resolved')} value={<span className="text-accent-green">{data.resolvedBugs}</span>} />
      </div>
    </Dialog>
  );
}

function TasksDialog({ data, open, onClose }: { data: DashboardOverview['delivery']; open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <Dialog
      open={open}
      onOpenChange={onClose}
      width={576}
      title={
        <span className="flex items-center gap-2">
          <CheckSquare className="size-4" />
          {t('dashboard.dialog.tasks')}
        </span>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <QuietTile label={t('dashboard.tasks.active')} value={data.activeTasks} />
          <QuietTile label={t('dashboard.tasks.total')} value={data.totalTasks} />
        </div>
        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground">{t('dashboard.tasks.byPriority')}</p>
          {data.byPriority.map((item) => (
            <div key={item.priority} className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground capitalize">{item.priority}</span>
              <Badge tone="neutral">{item.count}</Badge>
            </div>
          ))}
        </div>
      </div>
    </Dialog>
  );
}

function RisksDialog({ data, open, onClose }: { data: DashboardOverview['risks']; open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <Dialog
      open={open}
      onOpenChange={onClose}
      width={576}
      title={
        <span className="flex items-center gap-2">
          <AlertTriangle className="size-4" />
          {t('dashboard.dialog.risks')}
        </span>
      }
    >
      <div className="space-y-4">
        <div className="space-y-3">
          {data.items.map((risk) => (
            <div key={risk.id} className="p-3 rounded-lg border border-border bg-muted/30">
              <div className="flex items-start justify-between mb-2">
                <p className="text-sm font-medium flex-1">{risk.title}</p>
                <Badge tone={RISK_SEVERITY_TONE[risk.severity]} className="ml-2 capitalize">{risk.severity}</Badge>
              </div>
              <div className="space-y-1.5 text-xs">
                <div className="flex items-start gap-1.5">
                  <AlertTriangle className="size-3 shrink-0 mt-0.5 opacity-70" />
                  <p><span className="font-medium">{t('dashboard.risks.impact')}</span> {risk.impact}</p>
                </div>
                <div className="flex items-start gap-1.5">
                  <Shield className="size-3 shrink-0 mt-0.5 opacity-70" />
                  <p><span className="font-medium">{t('dashboard.risks.mitigation')}</span> {risk.mitigation}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
        <div className="bg-muted/50 rounded-lg p-3">
          <p className="text-xs font-medium mb-1.5">{t('dashboard.risks.status')}</p>
          <Progress value={data.mitigationRatePct} className="h-2 mb-2" />
          <p className="text-xs text-muted-foreground">
            {t('dashboard.risks.statusDesc', { rate: data.mitigationRatePct })}
          </p>
        </div>
      </div>
    </Dialog>
  );
}

// ─── Main Dashboard Page ──────────────────────────────────────────────────────
export function DashboardPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [openDialog, setOpenDialog] = useState<DialogType>(null);
  const { data, isLoading, error, refetch } = useDashboardOverview();

  return (
    <div
      className="flex min-h-0 flex-1 flex-col overflow-hidden bg-content-bg text-content-text"
      data-ai-page={AI_PAGE}
      data-ai-component={`${AI_PAGE}.shell`}
      data-ai-role="page"
    >
      {/* Header（analytics 屏安静头部：实体图标 + 标题 + 动作） */}
      <header className="flex h-12 shrink-0 items-center gap-3 px-5 [box-shadow:inset_0_-0.5px_0_var(--border)]">
        <span className="flex size-6 shrink-0 items-center justify-center rounded-md text-accent-blue">
          <LayoutDashboard className="size-4" />
        </span>
        <h1 className="truncate text-[13px] font-medium leading-normal text-foreground">
          {t('dashboard.title')}
        </h1>
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          <FavoriteToggle label={t('dashboard.title').toString().trim()} />
        </div>
      </header>

      {/* Content：主区自滚动 + 居中宽档（analytics 屏 content 版式） */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-7xl px-6 py-5 sm:px-8 sm:py-6 lg:px-10 space-y-4">
          {isLoading ? (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                {Array.from({ length: 4 }, (_, i) => (
                  <StatCard key={i} label={t('dashboard.kpis.team')} value="" loading />
                ))}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {Array.from({ length: 3 }, (_, i) => <Skeleton key={i} height={112} radius={12} />)}
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                <Skeleton height={224} radius={12} />
                <Skeleton height={224} radius={12} />
              </div>
            </>
          ) : error ? (
            <EmptyState
              variant="card"
              icon={AlertTriangle}
              title={t('common.loadFailed', '加载失败')}
              description={error instanceof Error ? error.message : String(error)}
              action={
                <Button size="sm" variant="secondary" onClick={() => refetch()}>
                  {t('common.retry', '重试')}
                </Button>
              }
            />
          ) : data ? (
            <>
              {/* KPI 行（aui StatCard 统计瓦片；点击下钻，analytics 屏 stats 网格版式） */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3" data-ai-component="stat-cards">
                <StatCard
                  label={t('dashboard.kpis.team')}
                  value={data.team.totalMembers}
                  footer={t('dashboard.kpis.teamSub')}
                  icon={<Users className="size-4" />}
                  onClick={() => setOpenDialog('team')}
                />
                <StatCard
                  label={t('dashboard.kpis.bugs')}
                  value={data.delivery.criticalBugs}
                  footer={t('dashboard.kpis.bugsSub', { count: data.delivery.openBugs })}
                  icon={<Bug className="size-4" />}
                  onClick={() => setOpenDialog('bugs')}
                />
                <StatCard
                  label={t('dashboard.kpis.tasks')}
                  value={data.delivery.activeTasks}
                  footer={t('dashboard.kpis.tasksSub', { count: data.delivery.totalTasks })}
                  icon={<CheckSquare className="size-4" />}
                  onClick={() => setOpenDialog('tasks')}
                />
                <StatCard
                  label={t('dashboard.kpis.risks')}
                  value={data.risks.items.length}
                  footer={t('dashboard.kpis.risksSub')}
                  icon={<AlertTriangle className="size-4" />}
                  onClick={() => setOpenDialog('risks')}
                />
              </div>

              {/* Trends：五张趋势面板（ChartCard + ChartContainer 正式图表栈，图表内核零改动） */}
              <GlobalOverviewPanels trends={data.trends} cost={data.cost} delivery={data.delivery} />

              {/* Quick Actions（安静卡壳自绘，ui/card 退役） */}
              <QuietCard title={t('dashboard.actions.title')}>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  <Button variant="secondary" className="h-auto py-2.5 flex-col gap-1.5" onClick={() => navigate('/app/issues')}>
                    <CheckSquare className="size-4.5" />
                    <span className="text-xs">{t('dashboard.actions.tasks')}</span>
                  </Button>
                  <Button variant="secondary" className="h-auto py-2.5 flex-col gap-1.5" onClick={() => navigate('/app/bugs')}>
                    <Bug className="size-4.5" />
                    <span className="text-xs">{t('dashboard.actions.bugs')}</span>
                  </Button>
                  <Button variant="secondary" className="h-auto py-2.5 flex-col gap-1.5" onClick={() => navigate('/app/repositories')}>
                    <GitBranch className="size-4.5" />
                    <span className="text-xs">{t('dashboard.actions.repos')}</span>
                  </Button>
                </div>
              </QuietCard>
            </>
          ) : null}
        </div>
      </div>

      {/* Drill-down 弹窗（数据全部来自 overview 端点，不二次请求；aui Dialog 常驻渲染，
          data 为空时整块不挂载，children 无空引用风险） */}
      {data && (
        <>
          <TeamDialog data={data.team} open={openDialog === 'team'} onClose={() => setOpenDialog(null)} />
          <BugsDialog data={data.delivery} open={openDialog === 'bugs'} onClose={() => setOpenDialog(null)} />
          <TasksDialog data={data.delivery} open={openDialog === 'tasks'} onClose={() => setOpenDialog(null)} />
          <RisksDialog data={data.risks} open={openDialog === 'risks'} onClose={() => setOpenDialog(null)} />
        </>
      )}
    </div>
  );
}
