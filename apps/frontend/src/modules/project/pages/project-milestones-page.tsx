import { Link } from 'react-router-dom';
import { ProjectCardHead, ProjectRing } from '@/shared/layout/affectui/project-card';
import { StatCard } from '@/components/aui/stat-card';
import '@/shared/layout/affectui/overview.css';
import { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  AlertTriangle,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  Circle,
  Flag,
  ListTodo,
  Plus,
  Rocket,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import { Badge } from '@/components/aui/badge';
import { Button } from '@/components/aui/button';
import { EmptyState } from '@/shared/components/empty-state';
import { Progress } from '@/components/aui/o-progress';
import { SkeletonListFallback } from '@/shared/components/skeleton-list-fallback';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { useProjectDashboardSummary } from '../hooks/use-project-dashboard-summary';
import { ProjectDetailFrame } from '../components/dashboard/project-detail-frame';
import { useCreateDialogDeepLink } from '@/shared/components/create-dialog';
import { useAppStore } from '@/infrastructure/store/app-store';
import { useProjectIterations, useProjectMilestones } from '@/modules/issue/hooks/use-project-tasks';
import { IterationFormDialog } from '@/modules/issue/components/iteration-form-dialog';
import { IterationDetailDialog } from '@/modules/issue/components/iteration-detail-dialog';
import { deriveIterationStatus, ITERATION_STATUS_TONE } from '@/modules/issue/lib/iteration-status';
import type { IterationRef, MilestoneRef } from '@/modules/issue/api/issue-api';
import { formatDate } from '@/shared/lib/date-format';
import { CORE_AI_PAGE_IDS } from '@/shared/layout/ai-identifiers';

/**
 * 里程碑五态（对齐后端 Milestone.status 字面量）：
 * planned | in_progress | reached | missed | cancelled
 */
const MILESTONE_TONE: Record<
  string,
  { labelKey: string; icon: typeof Flag; iconClass: string; badgeClass: string }
> = {
  planned: {
    labelKey: 'project.milestonesPage.status.planned',
    icon: Circle,
    iconClass: 'text-muted-foreground',
    badgeClass: 'bg-muted text-muted-foreground border-border',
  },
  in_progress: {
    labelKey: 'project.milestonesPage.status.inProgress',
    icon: TrendingUp,
    iconClass: 'text-accent-blue',
    badgeClass: 'bg-accent-blue-light text-accent-blue border-accent-blue/30',
  },
  reached: {
    labelKey: 'project.milestonesPage.status.reached',
    icon: CheckCircle2,
    iconClass: 'text-accent-green',
    badgeClass: 'bg-accent-green-light text-accent-green border-accent-green/30',
  },
  missed: {
    labelKey: 'project.milestonesPage.status.missed',
    icon: AlertTriangle,
    iconClass: 'text-accent-red',
    badgeClass: 'bg-accent-red-light text-accent-red border-accent-red/30',
  },
  cancelled: {
    labelKey: 'project.milestonesPage.status.cancelled',
    icon: XCircle,
    iconClass: 'text-muted-foreground',
    badgeClass: 'bg-muted text-muted-foreground border-border',
  },
};

function milestoneTone(status: string) {
  return MILESTONE_TONE[status.toLowerCase()] ?? MILESTONE_TONE.planned;
}

/** 发版状态徽标 tone（与 release 模块列表口径一致的语义色映射） */
const RELEASE_TONE: Record<string, string> = {
  draft: 'bg-muted/50 text-muted-foreground',
  gated: 'bg-accent-yellow-light text-accent-yellow',
  approved: 'bg-accent-blue-light text-accent-blue',
  publishing: 'bg-accent-yellow-light text-accent-yellow',
  released: 'bg-accent-green-light text-accent-green',
  failed: 'bg-accent-red-light text-accent-red',
};

/** 迭代状态 tone：统一走日期推导纯函数（P1-19），tone 常量与详情对话框共享 */
function iterationToneOf(iteration: IterationRef) {
  return ITERATION_STATUS_TONE[deriveIterationStatus(iteration)];
}

type TimelineEntry =
  | { kind: 'iteration'; at: string; iteration: IterationRef }
  | { kind: 'milestone'; at: string; milestone: MilestoneRef };

/** hairline 安静卡（SectionCard 替代：screens 视觉语言直绘） */
function QuietCard({
  title,
  description,
  children,
  className,
}: {
  title?: React.ReactNode;
  description?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn('rounded-lg border border-border/60 bg-card', className)}>
      {title ? (
        <div className="px-4 pb-2 pt-3.5">
          <h3 className="text-xs font-medium text-muted-foreground">{title}</h3>
          {description ? <p className="mt-0.5 text-3xs text-muted-foreground/70">{description}</p> : null}
        </div>
      ) : null}
      <div className="px-4 py-3.5">{children}</div>
    </section>
  );
}

export function ProjectMilestonesPage() {
  const openCreateDialog = useAppStore((s) => s.openCreateDialog);
  useCreateDialogDeepLink({ type: 'milestone' });
  const { t } = useTranslation();
  const { projectId } = useParams<{ projectId: string }>();
  const {
    data: summary,
    isLoading: summaryLoading,
    isError,
    refetch,
    error,
  } = useProjectDashboardSummary(projectId);
  const {
    data: milestones,
    isLoading: milestonesLoading,
    isError: milestoneError,
    refetch: reloadMilestones,
  } = useProjectMilestones(projectId);
  const {
    data: iterations,
    isLoading: iterationsLoading,
    isError: iterationError,
    refetch: reloadIterations,
  } = useProjectIterations(projectId);
  // P1-19：迭代可用性——详情对话框（卡片点击）/ 创建编辑表单对话框
  const [detailIteration, setDetailIteration] = useState<IterationRef | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingIteration, setEditingIteration] = useState<IterationRef | null>(null);

  const completedCount = useMemo(
    () => (milestones ?? []).filter((m) => m.status.toLowerCase() === 'reached').length,
    [milestones],
  );

  const timelineCompletion = useMemo(() => {
    if (!milestones?.length) return 0;
    return Math.round((completedCount / milestones.length) * 100);
  }, [completedCount, milestones]);

  /** 时间轴：迭代（按 startDate）与里程碑（按 targetDate）合并，旧 → 新 */
  const { scheduled, unscheduled } = useMemo(() => {
    const entries: TimelineEntry[] = [];
    for (const milestone of milestones ?? []) {
      if (milestone.targetDate) {
        entries.push({ kind: 'milestone', at: milestone.targetDate, milestone });
      }
    }
    for (const iteration of iterations ?? []) {
      if (iteration.startDate) {
        entries.push({ kind: 'iteration', at: iteration.startDate, iteration });
      }
    }
    entries.sort((a, b) => a.at.localeCompare(b.at));
    return {
      scheduled: entries,
      unscheduled: (milestones ?? []).filter((m) => !m.targetDate),
    };
  }, [milestones, iterations]);

  const isLoading = summaryLoading || milestonesLoading || iterationsLoading;

  if (!projectId) {
    return <div className="p-6 text-sm text-muted-foreground">{t('project.detail.notFound')}</div>;
  }

  return (
    <ProjectDetailFrame
      aiPage={CORE_AI_PAGE_IDS.projectMilestones}
      projectId={projectId}
      projectName={summary?.projectMeta.name}
      title={t('project.detail.milestones')}
      hideBreadcrumb
      description={t('project.detail.milestonesDesc', {
        completed: completedCount,
        total: milestones?.length || 0,
      })}
      actions={
        <>
          <Button
            variant="secondary"
            size="sm"
            icon={<CalendarRange className="size-3.5" />}
            onClick={() => {
              setEditingIteration(null);
              setFormOpen(true);
            }}
            data-ai-component="project.project-milestones.header.new-iteration"
            data-ai-action="project.project-milestones.header.new-iteration.click"
            data-ai-role="submit"
          >
            {t('project.milestonesPage.newIteration', '新建迭代')}
          </Button>
          <Button
            size="sm"
            icon={<Plus className="size-3.5" />}
            onClick={() => openCreateDialog({ type: 'milestone', projectId })}
            data-ai-component="project.project-milestones.header.new-milestone"
            data-ai-action="project.project-milestones.header.new-milestone.click"
            data-ai-role="submit"
          >
            {t('project.detail.newMilestone')}
          </Button>
        </>
      }
      contextBar={
        <div className="p4-metrics">
          <StatCard
            label={t('flat.p4PlanState')}
            value={milestones?.length ? timelineCompletion + '%' : '—'}
            loading={isLoading}
            chart={<Progress value={timelineCompletion} className="h-1.5" />}
          />
          <StatCard label={t('flat.p4Nodes')} value={milestones?.length ?? 0} loading={isLoading} />
          <StatCard
            label={t('flat.p4Delayed')}
            value={milestones?.filter((m) => m.status === 'missed').length ?? 0}
            loading={isLoading}
          />
          <StatCard label={t('flat.p4Iterations')} value={iterations?.length ?? 0} loading={isLoading} />
        </div>
      }
    >
      {/* 异步三态内联（AsyncState 替代）：加载 → 骨架；错误 → 空态卡；真空 → 整页空态 */}
      {isLoading ? (
        <QuietCard className="py-0">
          <SkeletonListFallback count={4} avatar />
        </QuietCard>
      ) : isError || milestoneError || iterationError ? (
        <EmptyState
          title={t('common.loadFailed', '加载失败')}
          action={
            <Button
              variant="secondary"
              onClick={() => {
                reloadMilestones();
                reloadIterations();
                refetch();
              }}
            >
              {t('common.retry')}
            </Button>
          }
          description={error?.message || t('project.milestonesPage.loadFailed')}
        />
      ) : scheduled.length === 0 && unscheduled.length === 0 ? (
        <EmptyState title={t('project.milestonesPage.empty')} variant="page" />
      ) : (
        <div className="p4-plan">
          <div className="p4-plan-layout" data-empty={!milestones?.some((m) => m.tasks?.length) || undefined}>
            <div className="min-w-0">
              <header className="p4-panel-head">
                <h2>{t('flat.p4Plan')}</h2>
                <span className="text-xs text-muted-foreground">
                  {[summary?.projectMeta.startDate, summary?.projectMeta.targetDate]
                    .filter(Boolean)
                    .map((x) => formatDate(x))
                    .join(' – ')}
                </span>
              </header>
              {scheduled.length > 0 && (
                <div className="p4-rail">
                  {scheduled.map((entry, index) =>
                    entry.kind === 'iteration' ? (
                      <TimelineIterationRow
                        key={`iter-${entry.iteration.id}`}
                        iteration={entry.iteration}
                        isLast={index === scheduled.length - 1}
                        onOpen={setDetailIteration}
                      />
                    ) : (
                      <TimelineMilestoneRow
                        key={`ms-${entry.milestone.id}`}
                        milestone={entry.milestone}
                        dateLabel={formatDate(entry.at)}
                        isLast={index === scheduled.length - 1}
                      />
                    ),
                  )}
                </div>
              )}

              {unscheduled.length > 0 && (
                <QuietCard
                  className="py-0"
                  title={t('project.milestonesPage.unscheduled')}
                  description={t('project.milestonesPage.unscheduledDesc')}
                >
                  <div className="space-y-2">
                    {unscheduled.map((milestone) => {
                      const tone = milestoneTone(milestone.status);
                      const Icon = tone.icon;
                      return (
                        <div key={milestone.id} className="flex items-center gap-2 text-xs">
                          <Icon size={14} className={cn('shrink-0', tone.iconClass)} />
                          <span className="min-w-0 flex-1 truncate text-foreground">{milestone.name}</span>
                          <Badge className={tone.badgeClass}>{t(tone.labelKey)}</Badge>
                        </div>
                      );
                    })}
                  </div>
                </QuietCard>
              )}
            </div>
            <aside>
              <div className="p4-panel-head">
                <h2>{t('flat.p4MilestoneIssues')}</h2>
              </div>
              <div className="ui-as-rev__card">
                {(milestones ?? [])
                  .filter((m) => m.tasks?.length)
                  .map((m) => (
                    <div key={m.id} className="p4-ms-summary">
                      <ProjectCardHead
                        title={m.name + ' · ' + m.tasks?.length}
                        mark={
                          m.tasks?.length ? (
                            <ProjectRing
                              list={m.tasks.map((t) => ({
                                key: t.id,
                                done: ['done', 'completed', 'closed'].includes(t.status),
                              }))}
                            />
                          ) : (
                            <CalendarDays size={18} />
                          )
                        }
                        subtitle={m.targetDate ? formatDate(m.targetDate) : t('flat.p4MilestoneMissing')}
                      />
                      {m.tasks?.map((task) => (
                        <Link key={task.id} className="p4-task-link" to={'/app/issues/' + task.id}>
                          <ListTodo size={13} />
                          <span className="truncate">{task.title}</span>
                        </Link>
                      ))}
                    </div>
                  ))}
              </div>
            </aside>
          </div>
        </div>
      )}

      {/* P1-19：迭代详情（卡片点击）+ 创建/编辑表单；key 保证创建/编辑切换时表单重置 */}
      <IterationDetailDialog
        open={detailIteration !== null}
        onOpenChange={(open) => {
          if (!open) setDetailIteration(null);
        }}
        projectId={projectId}
        iteration={detailIteration}
        onEdit={(iteration) => {
          setDetailIteration(null);
          setEditingIteration(iteration);
          setFormOpen(true);
        }}
      />
      <IterationFormDialog
        key={editingIteration?.id ?? 'new'}
        open={formOpen}
        onOpenChange={setFormOpen}
        projectId={projectId}
        iteration={editingIteration}
      />
    </ProjectDetailFrame>
  );
}

/** 时间轴行骨架：左日期标签 + 中竖线节点 + 右内容（高密区紧凑行） */
function TimelineRow({
  dateLabel,
  icon,
  iconClass,
  isLast,
  children,
}: {
  dateLabel: string;
  icon: typeof Flag;
  iconClass: string;
  isLast: boolean;
  children: React.ReactNode;
}) {
  const Icon = icon;
  return (
    <div className="p4-timeline-row">
      <div className="p4-date">{dateLabel}</div>
      <div className="relative flex w-4 shrink-0 flex-col items-center">
        <span
          className={cn(
            'z-sticky mt-3 flex size-4 items-center justify-center rounded-full border bg-card',
            iconClass,
          )}
        >
          <Icon size={10} />
        </span>
        {!isLast && <span className="w-px flex-1 bg-border" />}
      </div>
      <div className="min-w-0 pb-4">{children}</div>
    </div>
  );
}

/** 迭代 = 时间盒区间条（名称 + 推导状态 + 起止 + 容量；点击开详情对话框） */
function TimelineIterationRow({
  iteration,
  isLast,
  onOpen,
}: {
  iteration: IterationRef;
  isLast: boolean;
  onOpen: (iteration: IterationRef) => void;
}) {
  const { t } = useTranslation();
  const tone = iterationToneOf(iteration);
  const capacity = iteration._count?.issues ?? 0;
  return (
    <TimelineRow
      dateLabel={formatDate(iteration.startDate, t('project.milestonesPage.notSet'))}
      icon={CalendarRange}
      iconClass="text-accent-purple"
      isLast={isLast}
    >
      <button
        type="button"
        className={cn('p4-iteration', tone.barClass)}
        onClick={() => onOpen(iteration)}
        data-ai-component="project.project-milestones.iteration-card"
        data-ai-action="project.project-milestones.iteration-card.click"
        data-ai-role="jump"
      >
        <span className="text-sm font-medium text-foreground">{iteration.name}</span>
        <Badge className={tone.badgeClass}>{t(tone.labelKey)}</Badge>
        <span className="ml-auto inline-flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          <CalendarRange size={11} />
          {formatDate(iteration.startDate, '—')} → {formatDate(iteration.endDate, '—')}
          <span className="inline-flex items-center gap-0.5">
            <ListTodo size={11} />
            {t('project.milestonesPage.taskCount', { count: capacity })}
          </span>
        </span>
      </button>
    </TimelineRow>
  );
}

/** 里程碑 = 计划轴节点（五态徽标 + 目标日期 + 描述 + 关联发布标记） */
function TimelineMilestoneRow({
  milestone,
  dateLabel,
  isLast,
}: {
  milestone: MilestoneRef;
  dateLabel: string;
  isLast: boolean;
}) {
  const { t } = useTranslation();
  const tone = milestoneTone(milestone.status);
  return (
    <TimelineRow dateLabel={dateLabel} icon={Flag} iconClass={tone.iconClass} isLast={isLast}>
      <div className="p4-node">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-foreground">{milestone.name}</span>
          <Badge className={tone.badgeClass}>{t(tone.labelKey)}</Badge>

          {milestone.taskCount !== undefined && milestone.taskCount > 0 && (
            <span className="ml-auto inline-flex items-center gap-1 text-2xs text-muted-foreground">
              <ListTodo size={11} />
              {t('project.milestonesPage.taskCount', {
                count: milestone.taskCount,
              })}
            </span>
          )}
        </div>
        {milestone.description && (
          <p className="mt-1 text-xs text-muted-foreground">{milestone.description}</p>
        )}
        {milestone.releases && milestone.releases.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {milestone.releases.map((release) => (
              <span
                key={release.id}
                className="inline-flex items-center gap-1.5 rounded-md border bg-background px-2 py-1 text-2xs"
              >
                <Rocket size={11} className="text-accent-green" />
                <span className="font-mono font-medium text-foreground">v{release.version}</span>
                <Badge className={cn('text-3xs', RELEASE_TONE[release.status] ?? RELEASE_TONE.draft)}>
                  {t(`release.status.${release.status}`)}
                </Badge>
                {release.releasedAt && (
                  <span className="text-muted-foreground">{formatDate(release.releasedAt)}</span>
                )}
              </span>
            ))}
          </div>
        )}
      </div>
    </TimelineRow>
  );
}
