import { useState, type CSSProperties, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangleIcon,
  CheckSquare,
  ChevronRight,
  Clock,
  Copy,
  Plus,
  Settings,
  Users,
  Zap,
} from 'lucide-react';
import { Button } from '@/components/aui/button';
import { Alert, AlertDescription } from '@/components/aui/o-alert';
import { Skeleton } from '@/components/aui/skeleton';
import { Badge } from '@/components/aui/badge';
import { TextField } from '@/components/aui/text-field';
import { ODetailSection } from '@/components/aui/o-detail-section';
import { StatsCard } from '@/shared/components/stats-card';
import { Progress } from '@/components/aui/o-progress';
import { useCreateTask } from '@/modules/issue/hooks/use-project-tasks';
import { useProjectDashboardSummary } from '../hooks/use-project-dashboard-summary';
import { IntegrationStatusStrip } from '../components/dashboard/integration-status-strip';
import { ProjectDetailFrame } from '../components/dashboard/project-detail-frame';
import { ProjectOverviewCharts } from '../components/dashboard/project-overview-charts';
import { toast } from '@/hooks/use-toast';
import { useTranslation } from '@/hooks/useTranslation';
import { Avatar } from '@/components/aui/avatar';
import { CORE_AI_PAGE_IDS } from '@/shared/layout/ai-identifiers';
import { cn } from '@/lib/utils';

// 负荷语义色：o-progress 填充色走 --aui-primary（CSS 变量继承，根元素覆盖即着色）。
// 旧 [&>div]:bg-* Tailwind 覆盖对 o-progress 不生效（aui 运行时注入样式未分层，
// 晚于 Tailwind utilities，批 1 README 裁决口径）。
function workloadIndicatorStyle(load: number): CSSProperties {
  if (load >= 60) return { '--aui-primary': 'var(--aui-danger)' } as CSSProperties;
  if (load >= 40) return { '--aui-primary': 'var(--aui-warning)' } as CSSProperties;
  return { '--aui-primary': 'var(--aui-success)' } as CSSProperties;
}

export function ProjectDashboardPage() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { projectId } = useParams<{ projectId: string }>();
  const { data: summary, isLoading, isError } = useProjectDashboardSummary(projectId);
  const createTask = useCreateTask();
  const [showCreateInline, setShowCreateInline] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');

  const project = summary?.projectMeta;
  const taskStats = summary?.taskStats;

  const dateRange =
    !project?.startDate && !project?.targetDate
      ? t('project.detail.noSchedule')
      : `${project?.startDate ? new Date(project.startDate).toLocaleDateString() : t('project.detail.notAvailable')} - ${project?.targetDate ? new Date(project.targetDate).toLocaleDateString() : t('project.detail.notAvailable')}`;

  const handleCreateTask = async (title: string) => {
    if (!projectId || !title.trim()) return;
    await createTask.mutateAsync({ projectId, title: title.trim(), status: 'todo' });
    setShowCreateInline(false);
    setNewTaskTitle('');
    toast({ title: 'Task created', description: '新任务已创建并加入看板。' });
  };

  const handleCopyLink = async () => {
    if (!projectId) return;
    await navigator.clipboard.writeText(`${window.location.origin}/app/projects/${projectId}`);
    toast({ title: 'Link copied', description: '项目链接已复制到剪贴板。' });
  };

  if (isLoading) {
    return (
      <div className="flex min-h-0 flex-1 items-center justify-center bg-background p-8">
        <div className="w-full max-w-xl space-y-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3">
              <Skeleton width={40} height={40} radius="50%" className="shrink-0" />
              <div className="flex-1 space-y-2">
                <Skeleton height={16} width="33.333%" />
                <Skeleton height={12} width="50%" />
                <Skeleton height={12} />
                <Skeleton height={12} width="66.666%" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (isError || !summary || !project || !taskStats) {
    return (
      <div className="flex min-h-0 flex-1 items-center justify-center bg-background p-8">
        <Alert variant="destructive" className="max-w-md">
          <AlertTriangleIcon className="size-4" />
          <AlertDescription>
            加载项目概览失败，请稍后重试。
          </AlertDescription>
          <Button
            size="sm"
            variant="secondary"
            className="mt-3"
            onClick={() => window.location.reload()}
          >
            重新加载
          </Button>
        </Alert>
      </div>
    );
  }

  return (
    <>
      <ProjectDetailFrame
        aiPage={CORE_AI_PAGE_IDS.projectDashboard}
        projectId={projectId || ''}
        projectName={project.name}
        title={t('project.detail.overview')}
        description={project.description || t('project.detail.noDescription')}
        hideBreadcrumb
        topActions={null}
        actions={(
          <>
            <Badge tone="neutral">{t(`project.type.${project.type}`, project.type)}</Badge>
            <Badge tone="neutral" className="capitalize">
              {project.status}
            </Badge>
            <Button
              variant="secondary"
              size="sm"
              icon={<Settings className="size-3.5" />}
              onClick={() => navigate(`/app/projects/${projectId}/settings`)}
            >
              {t('project.detail.editProject')}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              icon={<Copy className="size-3.5" />}
              onClick={handleCopyLink}
            >
              {t('project.detail.share')}
            </Button>
            <Button
              size="sm"
              icon={<Plus className="size-3.5" />}
              onClick={() => setShowCreateInline(true)}
              data-ai-component="project.project-dashboard.header.new-task"
              data-ai-action="project.project-dashboard.header.new-task.click"
              data-ai-role="submit"
            >
              {t('project.detail.addTask')}
            </Button>
          </>
        )}
      >
        <p className="mb-4 text-xs text-muted-foreground">{dateRange}</p>

        {showCreateInline ? (
          <section
            className="mb-4 rounded-lg border border-border bg-muted/50 p-4 motion-enter"
            data-ai-component="project.project-dashboard.inline-create"
            data-ai-role="panel"
          >
            <form
              className="flex flex-wrap items-center gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                handleCreateTask(newTaskTitle);
              }}
            >
              <TextField
                value={newTaskTitle}
                onChange={(event) => setNewTaskTitle(event.target.value)}
                placeholder={t('project.detail.taskTitle')}
                autoFocus
                size="lg"
                className="min-w-65 flex-1"
                data-ai-component="project.project-dashboard.inline-create.title-input"
                data-ai-action="project.project-dashboard.inline-create.title-input.change"
              />
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setShowCreateInline(false);
                  setNewTaskTitle('');
                }}
              >
                {t('project.detail.cancel')}
              </Button>
              <Button
                type="submit"
                disabled={createTask.isPending || !newTaskTitle.trim()}
                data-ai-component="project.project-dashboard.inline-create.submit"
                data-ai-action="project.project-dashboard.inline-create.submit.click"
                data-ai-role="submit"
              >
                {createTask.isPending ? t('project.detail.creating') : t('project.detail.create')}
              </Button>
            </form>
          </section>
        ) : null}

        {/* ── Stats Row (3 cards；健康快照卡已随定位重审下线) ────────── */}
        <section className="mb-4" data-ai-component="stat-cards">
          <StatsCard
            layout="featured"
            columns={3}
            items={[
              {
                key: 'tasks-done',
                label: t('project.detail.tasksCompleted'),
                value: taskStats.done,
                hint: `${taskStats.total} ${t('project.detail.tasksCount')}`,
                icon: CheckSquare,
                tone: 'green',
              },
              {
                key: 'velocity',
                label: t('project.detail.teamVelocity'),
                value: taskStats.inProgress + taskStats.inReview,
                hint: `${taskStats.inProgress} ${t('project.detail.active')} · ${taskStats.inReview} ${t('project.detail.inReview')}`,
                icon: Zap,
                tone: 'yellow',
              },
              {
                key: 'overdue',
                label: t('project.detail.overdueTasks'),
                value: taskStats.overdue,
                hint: taskStats.overdue > 0 ? t('project.detail.requiresAttention') : t('project.detail.allOnTrack'),
                icon: Clock,
                tone: 'red',
                onClick: () => navigate(`/app/projects/${projectId}/issues`),
              },
            ]}
          />
        </section>

        {/* ── Charts Row (Burndown + Task Distribution) ─────────────── */}
        <div className="mb-4">
          <ProjectOverviewCharts summary={summary} />
        </div>

        {/* ── Recent Activity（AI 洞察卡已随定位重审下线；ui/card → ODetailSection 安静分区）── */}
        <DetailSectionCard
          className="mb-4"
          title={t('project.detail.recentActivity')}
          action={
            <Button
              variant="ghost"
              size="sm"
              className="text-xs text-muted-foreground"
              onClick={() => navigate(`/app/projects/${projectId}/issues`)}
            >
              {t('project.detail.viewAll')}
            </Button>
          }
        >
          {summary.activityFeed.length === 0 ? (
            <p className="text-xs text-muted-foreground">{t('project.detail.noRecentActivity')}</p>
          ) : (
            summary.activityFeed.slice(0, 4).map((activity) => (
              <div key={activity.id} className="min-w-0">
                <p className="truncate text-xs text-foreground">{activity.summary}</p>
                <p className="text-xs text-muted-foreground">
                  {new Date(activity.timestamp).toLocaleDateString()} · {activity.source}
                </p>
              </div>
            ))
          )}
        </DetailSectionCard>

        {/* ── Team Workload (compact；ui/card → ODetailSection 安静分区) ── */}
        <DetailSectionCard
          className="mb-4"
          title={t('project.detail.teamWorkload')}
          icon={<Users className="size-4" />}
          action={
            <Button
              variant="ghost"
              size="sm"
              className="text-xs text-muted-foreground"
              onClick={() => navigate(`/app/projects/${projectId}/team`)}
            >
              {t('project.detail.viewTeam')} <ChevronRight className="ml-0.5 size-3" />
            </Button>
          }
        >
          {summary.teamWorkload.length === 0 ? (
            <p className="text-xs text-muted-foreground">{t('project.detail.noTeamData')}</p>
          ) : (
            <div className="space-y-3">
              {summary.teamWorkload.slice(0, 5).map((member) => (
                <div key={member.memberId} className="flex items-center gap-3">
                  <Avatar size={24} name={member.memberName} src={member.avatarUrl} />
                  <div className="min-w-0 flex-1">
                    <div className="mb-1 flex items-center justify-between">
                      <span className="text-xs font-medium text-foreground">{member.memberName}</span>
                      <span className="text-xs text-muted-foreground">
                        {member.taskCount} {t('project.detail.tasksCount')} · {member.percentage}%
                      </span>
                    </div>
                    <Progress
                      value={member.percentage}
                      className="h-1.5"
                      style={workloadIndicatorStyle(member.percentage)}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </DetailSectionCard>

        {/* ── Integration Status ─────────────────────────────────────── */}
        <section className="mb-4">
          <IntegrationStatusStrip
            repositoryCount={summary.integrations.repositories.length}
            externalLinksCount={summary.integrations.externalLinksCount}
            docLinksCount={summary.integrations.docLinksCount}
            apiDocLinksCount={summary.integrations.apiDocLinksCount}
            memberCount={summary.projectMeta.members?.length ?? 0}
            onManage={() => navigate(`/app/projects/${projectId}/settings`)}
          />
        </section>
      </ProjectDetailFrame>
    </>
  );
}

/**
 * ODetailSection 卡片化包装（ui/Card 退役替代）：安静分区标题行 + 内容内距，
 * 卡壳（发丝边框 + 圆角）由本包装提供，分区头/内容间距走 o-detail-section 基线。
 * title 收敛为 string：o-detail-section props 与 div 原生 title 属性相交，只收 string。
 */
function DetailSectionCard({
  title,
  icon,
  action,
  className,
  children,
}: {
  title: string;
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={cn('rounded-lg border border-border bg-card', className)}>
      <ODetailSection
        title={title}
        icon={icon}
        action={action}
        collapsible={false}
        headerClassName="px-4 pt-2.5"
        contentClassName="px-4 pb-4 pt-1"
      >
        <div className="space-y-2.5">{children}</div>
      </ODetailSection>
    </section>
  );
}
