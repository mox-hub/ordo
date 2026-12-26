/**
 * 活动记录（个人页「活动」tab，2026-09-30 真实数据流重构；批 13 affectui screens 化）
 * - 成本预览：GET /members/:id/usage-summary（AI 成员 = Execution subject 聚合；
 *   人类成员无 CLI 执行口径，诚实空态）
 * - 调用分布：aui tool-activity 点阵（预期首消费方）——按日聚合真实 run 记录
 *   （单行「CLI 调用」，无按模型分日数据，不做假分列）
 * - CLI 调用记录：GET /execution/runs?subjectType=platform_ai_member&subjectId=
 * - 成员活动流：member card recentActivities（MemberActivity 最近条目）
 *
 * 批 13 骨架清偿：SectionCard（semantic）→ QuietCardSection（clean 发丝卡）、
 * StatsCard（semantic）→ shared 适配器（API 同形只改 import）。
 */
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Activity, Bot, Clock } from 'lucide-react';

import { QuietCardSection } from './quiet-card';
import { EmptyState } from '@/shared/components/empty-state';
import { StatsCard } from '@/shared/components/stats-card';
import { Badge } from '@/components/aui/badge';
import { ToolActivity, type ActivityDay, type ActivityTool } from '@/components/aui/tool-activity';
import {
  useExecutionRuns,
  isTerminalRunStatus,
} from '@/modules/executions/api/execution-api';
import {
  formatTokens,
  formatCost,
} from '@/modules/executions/components/run-details-format';
import { useMemberCard, useMemberUsageSummary } from '../hooks';

/** 点阵分布窗口（天）：API 侧 limit 上限内按日聚合真实 run */
const CHART_DAYS = 28;
const CHART_RUNS_LIMIT = 200;

function statusToneClass(status: string): string {
  if (status === 'completed') return 'bg-accent-green';
  if (status === 'failed' || status === 'blocked') return 'bg-accent-red';
  if (status === 'in_progress') return 'bg-accent-blue';
  return 'bg-muted-foreground/40';
}

export function MemberActivitySection({ memberId }: { memberId: string }) {
  const { t } = useTranslation();
  const { data: usage } = useMemberUsageSummary(memberId);
  const { data: runsData, isLoading: runsLoading } = useExecutionRuns({
    subjectType: 'platform_ai_member',
    subjectId: memberId,
    limit: 10,
  });
  // 分布图数据源：拉宽窗口（limit 200）按日聚合——列表仍用上面 limit 10 的查询
  const { data: chartRunsData } = useExecutionRuns({
    subjectType: 'platform_ai_member',
    subjectId: memberId,
    limit: CHART_RUNS_LIMIT,
  });
  const { data: card } = useMemberCard(memberId);

  const runs = runsData?.runs ?? [];
  const activities = card?.recentActivities ?? [];
  const isAI = usage?.scope === 'ai_agent';

  // 真实 run 按日聚合 → tool-activity 单行点阵（无按模型分日数据，不做假分列）
  const chartTools = useMemo<ActivityTool[]>(
    () => [{ id: 'cli', name: t('memberDetail.activity.cliRuns', 'CLI 调用') }],
    [t],
  );
  const chartDays = useMemo<ActivityDay[]>(() => {
    const dayRuns = chartRunsData?.runs ?? [];
    const byDay = new Map<string, number>();
    for (const run of dayRuns) {
      const key = new Date(run.createdAt).toDateString();
      byDay.set(key, (byDay.get(key) ?? 0) + 1);
    }
    const days: ActivityDay[] = [];
    const today = new Date();
    for (let i = CHART_DAYS - 1; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      days.push({
        label: String(d.getDate()),
        counts: { cli: byDay.get(d.toDateString()) ?? 0 },
      });
    }
    return days;
  }, [chartRunsData]);

  return (
    <>
      {/* 成本预览（AI 成员才有 CLI 用量口径；人类成员诚实说明） */}
      {isAI && usage ? (
        <>
          <StatsCard
            columns={4}
            items={[
              {
                key: 'totalTokens',
                value: formatTokens(usage.totals.totalTokens),
                label: t('memberDetail.usage.totalTokens', '总 Token'),
                icon: Bot,
                tone: 'blue',
              },
              {
                key: 'totalCost',
                value: formatCost(usage.totals.totalCost),
                label: t('memberDetail.usage.totalCost', '总成本'),
                icon: Activity,
                tone: 'yellow',
              },
              {
                key: 'executions',
                value: usage.executions.total,
                label: t('memberDetail.usage.executions', '执行次数'),
                icon: Activity,
                tone: 'green',
              },
              {
                key: 'lastExecution',
                value: usage.lastExecutionAt
                  ? new Date(usage.lastExecutionAt).toLocaleString()
                  : t('memberDetail.usage.never', '从未'),
                label: t('memberDetail.usage.lastExecution', '最近执行'),
                icon: Clock,
              },
            ]}
          />
          {/* 调用分布点阵（真实 run 按日聚合，近 28 天） */}
          <ToolActivity
            tools={chartTools}
            days={chartDays}
            unit={t('memberDetail.activity.unit', '次')}
            title={t('memberDetail.activity.distributionTitle', '调用分布')}
            icon={<Bot className="size-4" />}
          />
          {usage.byModel.length > 0 && (
            <QuietCardSection title={t('memberDetail.usage.byModel', '按模型分解')}>
              <ul className="space-y-1">
                {usage.byModel.map((row) => (
                  <li
                    key={row.model}
                    className="flex items-center justify-between rounded-md px-2 py-1 text-xs hover:bg-muted/30"
                  >
                    <span className="font-mono">{row.model}</span>
                    <span className="text-muted-foreground">
                      {formatTokens(row.tokens)} · {formatCost(row.cost)}
                    </span>
                  </li>
                ))}
              </ul>
            </QuietCardSection>
          )}
        </>
      ) : (
        <QuietCardSection title={t('memberDetail.usage.title', '成本预览')}>
          <p className="py-3 text-center text-xs text-muted-foreground">
            {t(
              'memberDetail.usage.humanNote',
              '人类成员无 CLI 执行用量；成本口径为日费率（工时），见右侧属性栏',
            )}
          </p>
        </QuietCardSection>
      )}

      {/* CLI 调用记录（真实执行数据流） */}
      <QuietCardSection
        title={t('memberDetail.activity.cliRuns', 'CLI 调用记录')}
        description={t(
          'memberDetail.activity.cliRunsDesc',
          '派发给该成员的执行记录（含 token 与成本）',
        )}
      >
        {runsLoading ? (
          <p className="py-4 text-center text-sm text-muted-foreground">
            {t('common.loading', '加载中…')}
          </p>
        ) : runs.length === 0 ? (
          <EmptyState
            variant="card"
            icon={Bot}
            title={t('memberDetail.activity.noRuns', '还没有执行记录')}
            description={t(
              'memberDetail.activity.noRunsDesc',
              '派发任务给该成员后，CLI 调用记录会出现在这里',
            )}
            className="min-h-0 border-0"
          />
        ) : (
          <ul className="space-y-1">
            {runs.map((run) => (
              <li
                key={run.id}
                className="flex items-center justify-between gap-2 rounded-md px-2 py-1.5 hover:bg-muted/30"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className={`size-2 shrink-0 rounded-full ${statusToneClass(run.status)}`}
                    title={run.status}
                  />
                  <span className="truncate text-sm">{run.goal || run.id}</span>
                  {run.issue && (
                    <span className="truncate text-xs text-muted-foreground">
                      {run.issue.title}
                    </span>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
                  {run.totalTokens != null && (
                    <span className="font-mono">
                      {formatTokens(run.totalTokens)}
                    </span>
                  )}
                  {run.totalCost != null && (
                    <span className="font-mono">{formatCost(run.totalCost)}</span>
                  )}
                  {!isTerminalRunStatus(run.status) && (
                    <Badge tone="neutral" className="text-3xs">
                      {run.status}
                    </Badge>
                  )}
                  <span>{new Date(run.createdAt).toLocaleString()}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </QuietCardSection>

      {/* 成员活动流 */}
      <QuietCardSection title={t('memberDetail.recentActivities', '活动记录')}>
        {activities.length === 0 ? (
          <EmptyState
            variant="card"
            icon={Activity}
            title={t('memberDetail.noActivities', '还没有活动记录')}
            description={t(
              'memberDetail.noActivitiesDesc',
              '该成员产生操作后，记录会出现在这里',
            )}
            className="min-h-0 border-0"
          />
        ) : (
          <ul className="space-y-2">
            {activities.map((a) => (
              <li
                key={a.id}
                className="flex items-center justify-between gap-2 text-xs text-muted-foreground"
              >
                <span>{a.type}</span>
                <span>{new Date(a.createdAt).toLocaleString()}</span>
              </li>
            ))}
          </ul>
        )}
      </QuietCardSection>
    </>
  );
}
