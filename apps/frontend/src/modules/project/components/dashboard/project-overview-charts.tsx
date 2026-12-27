import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2, ChevronRight, Circle, CircleDashed, Clock, ListTodo } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/aui/badge';
import { StatCard } from '@/components/aui/stat-card';
import { TrendChart } from '@/components/aui/trend-chart';
import { AnalyticsContent, Distribution } from '@/shared/layout/affectui/overview';
import { formatDate } from '@/shared/lib/date-format';
import type { ProjectDashboardSummary } from '../../api/project-api';

/** 数据全部来自同一次项目聚合查询。只有一个快照时不构造时间序列。 */
export function ProjectOverviewCharts({ summary }: { summary: ProjectDashboardSummary }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { taskStats: stats, projectMeta: project } = summary;
  const base = '/app/projects/' + project.id;
  const issues = base + '/issues';
  const distribution = (
    [
      ['todo', 'p4Todo'],
      ['inProgress', 'p4Doing'],
      ['inReview', 'p4Review'],
      ['done', 'p4Done'],
    ] as const
  ).map(([key, label]) => ({
    id: key,
    label: t('flat.' + label),
    value: stats[key],
    share: stats.total ? (100 * stats[key]) / stats.total : 0,
  }));
  const queue = summary.boardPreview
    .filter((c) => c.id !== 'done')
    .flatMap((c) => c.tasks.map((issue) => ({ ...issue, state: c.id })));
  const rank: Record<string, number> = { urgent: 0, critical: 0, high: 1, medium: 2, low: 3 };
  queue.sort((a, b) => (rank[a.priority] ?? 4) - (rank[b.priority] ?? 4));
  const trend = (summary.analytics?.deliveryTimeline ?? []).filter(
    (d) => d.date && Number.isFinite(d.completionRate),
  );
  const dates = summary.milestones
    .filter((m) => m.targetDate && !['reached', 'cancelled'].includes(m.status))
    .sort((a, b) => a.targetDate!.localeCompare(b.targetDate!));
  const open = () => navigate(issues);
  return (
    <AnalyticsContent
      stats={
        <>
          <StatCard
            label={t('flat.p4AllIssues')}
            value={stats.total}
            icon={<ListTodo size={16} />}
            onClick={open}
          />
          <StatCard
            label={t('project.detail.tasksCompleted')}
            value={stats.done}
            icon={<CheckCircle2 size={16} />}
            onClick={open}
          />
          <StatCard
            label={t('flat.p4Doing')}
            value={stats.inProgress}
            icon={<CircleDashed size={16} />}
            onClick={open}
          />
          <StatCard
            label={t('project.detail.overdueTasks')}
            value={stats.overdue}
            icon={<Clock size={16} />}
            onClick={open}
          />
        </>
      }
      main={
        <section className="ui-as-rev__card">
          <header className="p4-panel-head">
            <h2>{t('flat.p4Queue')}</h2>
            <Link className="flex items-center text-xs text-muted-foreground" to={issues}>
              {t('flat.p4Board')}
              <ChevronRight size={14} />
            </Link>
          </header>
          {queue.slice(0, 6).map((issue) => {
            const Icon = issue.state === 'todo' ? Circle : issue.state === 'in_review' ? Clock : CircleDashed;
            const priority = rank[issue.priority];
            return (
              <Link key={issue.id} className="p4-entry" to={'/app/issues/' + issue.id}>
                <Icon size={15} className="shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1 truncate">{issue.title}</span>
                {issue.dueDate && <time>{formatDate(issue.dueDate)}</time>}
                <small>{issue.assignee?.displayName || t('flat.p4NoName')}</small>
                <Badge tone={priority === 0 ? 'danger' : priority === 1 ? 'warning' : 'neutral'}>
                  {t('flat.' + (['p4Urgent', 'p4High', 'p4Normal', 'p4Low'][priority] ?? 'p4Normal'))}
                </Badge>
              </Link>
            );
          })}
          {!queue.length && <p className="py-5 text-muted-foreground">{t('flat.p4QueueEmpty')}</p>}
        </section>
      }
      side={
        <div className="grid content-start gap-4">
          <Distribution title={t('project.detail.taskDistribution')} rows={distribution} />
          <section className="ui-as-rev__card">
            <div className="p4-panel-head">
              <h3>{t('flat.p4Upcoming')}</h3>
              <Link to={base + '/milestones'} className="text-xs text-muted-foreground">
                {t('flat.p4Schedule')}
              </Link>
            </div>
            {dates.slice(0, 3).map((m) => (
              <Link key={m.id} to={base + '/milestones'} className="p4-entry">
                <span className="truncate">{m.name}</span>
                <time>{formatDate(m.targetDate)}</time>
              </Link>
            ))}
            {!dates.length && <small>{t('flat.p4MilestoneMissing')}</small>}
          </section>
        </div>
      }
    >
      {trend.length > 1 && (
        <section className="ui-as-rev__card">
          <h2>{t('flat.p4Delivery')}</h2>
          <TrendChart
            labels={trend.map((d) => d.date)}
            series={[
              { label: t('project.detail.tasksCompleted'), values: trend.map((d) => d.completionRate) },
            ]}
            label={t('flat.p4Delivery')}
            height={172}
          />
        </section>
      )}
    </AnalyticsContent>
  );
}
