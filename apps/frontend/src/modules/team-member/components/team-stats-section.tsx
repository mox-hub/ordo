/**
 * 团队统计页签（批 13 affectui screens 化重写）。
 * token 用量（真实 AIUsageLog）/ 活跃分布（真实活动）/ 人天成本（费率缺失按默认档）/ 所辖项目统计。
 *
 * 批 13 骨架清偿：ui/card → clean 发丝卡（QuietCardSection）；semantic/stats-card →
 * shared 适配器（API 同形只改 import）；semantic/metric-row → o-progress + 数值自绘
 * （行形态与原手写等价）；semantic/activity-heatmap → aui tool-activity 点阵
 * （单行「成员活动」，30 天真实稀疏序列补零——预期首消费域之一）。
 * recharts 折线为图表内核 carve-out（批 10 口径：图表内核与数据契约零改动）。
 */
import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { EmptyState } from '@/shared/components/empty-state';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Activity } from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';

import { QuietCardSection } from './quiet-card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/aui/o-table';
import { Badge } from '@/components/aui/badge';
import { Progress } from '@/components/aui/o-progress';
import { StatsCard } from '@/shared/components/stats-card';
import { ToolActivity, type ActivityDay, type ActivityTool } from '@/components/aui/tool-activity';
import { getTeamStats } from '../api/team-member-api';
import { useTeamProjectStats } from '../hooks';

/** 活跃分布窗口（天）：与 getTeamStats 请求窗口一致（30 天稀疏序列补零） */
const HEATMAP_DAYS = 30;

function fenToYuan(cents: number): string {
  return `¥${(cents / 100).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
}

function fmtTokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(n);
}

/** 团队统计页签：token 用量（真实 AIUsageLog）/ 活跃分布（真实活动）/ 人天成本（费率缺失按默认档）/ 所辖项目统计 */
export function TeamStatsSection({ teamId }: { teamId: string }) {
  const { t } = useTranslation();
  const { data: stats, isLoading } = useQuery({
    queryKey: ['team-stats', teamId],
    queryFn: () => getTeamStats(teamId, 30),
  });
  const { data: projectStats } = useTeamProjectStats(teamId);

  // 真实活跃稀疏序列 → tool-activity 单行点阵（今日往回 30 天补零）
  const heatTools = useMemo<ActivityTool[]>(
    () => [{ id: 'activity', name: t('teamDetail.stats.heatmapTool', '成员活动') }],
    [t],
  );
  const heatDays = useMemo<ActivityDay[]>(() => {
    const byDay = new Map<string, number>();
    for (const cell of stats?.heatmap ?? []) byDay.set(cell.date, cell.count);
    const days: ActivityDay[] = [];
    const today = new Date();
    for (let i = HEATMAP_DAYS - 1; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      days.push({ label: String(d.getDate()), counts: { activity: byDay.get(key) ?? 0 } });
    }
    return days;
  }, [stats]);

  if (isLoading) {
    return <div className="text-sm text-muted-foreground py-6 text-center">统计加载中…</div>;
  }
  if (!stats) return null;

  const anyDefaultRate = stats.personDays.rows.some((r) => r.rateIsDefault);

  return (
    <div className="space-y-3">
      {/* 汇总卡片：shared StatsCard 适配器（aui StatCard 换芯，API 同形） */}
      <StatsCard
        columns={4}
        items={[
          {
            key: 'members',
            label: '成员',
            value: (
              <>
                {stats.memberCount}
                <span className="ml-1.5 text-xs font-sans font-normal text-muted-foreground">
                  人类 {stats.humanCount} / AI {stats.aiCount}
                </span>
              </>
            ),
          },
          {
            key: 'tokens',
            label: '30 天 Token 用量',
            value: fmtTokens(stats.tokenUsage.totals.totalTokens),
          },
          {
            key: 'cost',
            label: '30 天估算成本',
            value: `$${stats.tokenUsage.totals.estimatedCost.toFixed(2)}`,
          },
          {
            key: 'personDays',
            label: '30 天人天成本',
            value: (
              <>
                {fenToYuan(stats.personDays.totalCostCents)}
                {anyDefaultRate && (
                  <span className="ml-1.5 text-3xs font-sans font-normal text-muted-foreground">部分按默认费率</span>
                )}
              </>
            ),
          },
        ]}
      />

      {/* Token 用量折线 */}
      <QuietCardSection title="Token 用量（近 30 天，AIUsageLog 真实数据）" contentClassName="h-56">
        {stats.tokenUsage.daily.length === 0 ? (
          <EmptyState title="暂无用量记录" />
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={stats.tokenUsage.daily}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
              <XAxis dataKey="date" tick={{ fontSize: 10 }} tickLine={false} />
              <YAxis tick={{ fontSize: 10 }} tickLine={false} width={40} />
              <Tooltip
                contentStyle={{ fontSize: 12, borderRadius: 8 }}
                formatter={(v: number, name: string) =>
                  name === 'totalTokens' ? [fmtTokens(v), '总 Token'] : [v, name]
                }
              />
              <Line
                type="monotone"
                dataKey="promptTokens"
                stroke="var(--color-accent-blue)"
                strokeWidth={1.5}
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="completionTokens"
                stroke="var(--color-accent-green)"
                strokeWidth={1.5}
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </QuietCardSection>

      {/* 活跃分布（aui tool-activity 点阵，真实 MemberActivity 按日聚合） */}
      <ToolActivity
        tools={heatTools}
        days={heatDays}
        unit={t('teamDetail.stats.activityUnit', '次')}
        title={t('teamDetail.stats.heatmapTitle', '活跃分布（MemberActivity 真实数据）')}
        icon={<Activity className="size-4" />}
      />

      {/* 人天成本 + 排行榜 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <QuietCardSection
          title={
            <>
              人天成本
              {anyDefaultRate && (
                <span className="ml-2 text-3xs font-normal text-muted-foreground" data-mock="true">
                  未设费率成员按默认 ¥{(stats.personDays.defaultRateCents / 100).toFixed(0)}/天 估算
                </span>
              )}
            </>
          }
          contentClassName="p-0"
        >
          <Table className="w-full text-sm">
            <TableHeader className="text-xs text-muted-foreground border-b border-border">
              <TableRow>
                <TableHead className="text-left p-2">成员</TableHead>
                <TableHead className="text-right p-2 w-20">活跃天</TableHead>
                <TableHead className="text-right p-2 w-28">日费率</TableHead>
                <TableHead className="text-right p-2 w-28">成本</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {stats.personDays.rows.map((r) => (
                <TableRow key={r.memberId} className="border-b border-border/50 last:border-0">
                  <TableCell className="p-2">{r.name}</TableCell>
                  <TableCell className="p-2 text-right">{r.activeDays}</TableCell>
                  <TableCell className="p-2 text-right">
                    {fenToYuan(r.rateCents)}
                    {r.rateIsDefault && (
                      <Badge tone="neutral" className="ml-1 text-3xs">默认</Badge>
                    )}
                  </TableCell>
                  <TableCell className="p-2 text-right font-medium">
                    {fenToYuan(r.costCents)}
                  </TableCell>
                </TableRow>
              ))}
              {stats.personDays.rows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} className="p-2">
                    <EmptyState
                      title="还没有成员"
                      description="成员加入团队并产生活跃记录后，用量会在这里统计"
                      className="min-h-0 border-0 py-4"
                    />
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </QuietCardSection>

        <QuietCardSection title="成员活跃排行" contentClassName="p-0">
          <Table className="w-full text-sm">
            <TableHeader className="text-xs text-muted-foreground border-b border-border">
              <TableRow>
                <TableHead className="text-left p-2">成员</TableHead>
                <TableHead className="text-left p-2 w-16">类型</TableHead>
                <TableHead className="text-right p-2 w-24">活动数</TableHead>
                <TableHead className="text-right p-2 w-24">Token</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {stats.leaderboard.map((r) => (
                <TableRow key={r.memberId} className="border-b border-border/50 last:border-0">
                  <TableCell className="p-2">{r.name}</TableCell>
                  <TableCell className="p-2">
                    <Badge tone="neutral" className="text-3xs">
                      {r.type === 'ai_agent' ? 'AI' : '人类'}
                    </Badge>
                  </TableCell>
                  <TableCell className="p-2 text-right">{r.activityCount}</TableCell>
                  <TableCell className="p-2 text-right">{fmtTokens(r.totalTokens)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </QuietCardSection>
      </div>

      {/* 所辖项目统计 */}
      <QuietCardSection title={t('teamDetail.stats.projects.title', '项目统计')}>
        {projectStats && projectStats.projects.length > 0 ? (
          <>
            {/* 项目汇总瓦片：shared StatsCard（surface=muted 灰底无描边；
                完成率/逾期的彩底改数值着色 coloredValue，居中改左对齐随基线统一） */}
            <StatsCard
              columns={4}
              items={[
                { key: 'avgProgress', label: t('teamDetail.stats.projects.avgProgress', '平均进度'), value: `${projectStats.totals.avgProgress}%`, surface: 'muted' },
                { key: 'taskCount', label: t('teamDetail.stats.projects.taskCount', '任务总数'), value: projectStats.totals.taskCount, surface: 'muted' },
                { key: 'doneRate', label: t('teamDetail.stats.projects.doneRate', '完成率'), value: `${projectStats.totals.doneRate}%`, tone: 'green', coloredValue: true, surface: 'muted' },
                { key: 'overdue', label: t('teamDetail.stats.projects.overdue', '逾期任务'), value: projectStats.totals.overdueCount, tone: 'red', coloredValue: true, surface: 'muted' },
              ]}
            />
            <div className="text-xs text-muted-foreground">
              {t('teamDetail.stats.projects.projectCount', { count: projectStats.projectCount })}
            </div>
            <Table className="w-full text-sm">
              <TableHeader className="text-xs text-muted-foreground border-b border-border">
                <TableRow>
                  <TableHead className="text-left p-2">{t('teamDetail.projects.project', '项目')}</TableHead>
                  <TableHead className="text-left p-2 w-20">{t('teamDetail.stats.projects.status', '状态')}</TableHead>
                  <TableHead className="text-left p-2 w-32">{t('teamDetail.stats.projects.progress', '进度')}</TableHead>
                  <TableHead className="text-right p-2 w-16">{t('teamDetail.stats.projects.tasks', '任务')}</TableHead>
                  <TableHead className="text-right p-2 w-16">{t('teamDetail.stats.projects.inProgress', '进行中')}</TableHead>
                  <TableHead className="text-right p-2 w-16">{t('teamDetail.stats.projects.done', '已完成')}</TableHead>
                  <TableHead className="text-right p-2 w-16">{t('teamDetail.stats.projects.overdue', '逾期')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {projectStats.projects.map((p) => (
                  <TableRow key={p.projectId} className="border-b border-border/50 last:border-0">
                    <TableCell className="p-2">
                      <Link
                        to={`/app/projects/${p.projectId}`}
                        className="flex items-center gap-2 text-sm hover:underline"
                      >
                        <span
                          className="size-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: p.color || 'var(--color-brand-linear)' }}
                        />
                        <span className="truncate">{p.name}</span>
                      </Link>
                    </TableCell>
                    <TableCell className="p-2">
                      <Badge tone="neutral" className="text-3xs">
                        {t(`project.sidebar.statusLabel.${p.status}`, p.status)}
                      </Badge>
                    </TableCell>
                    <TableCell className="p-2">
                      {/* 批 13：MetricRow（semantic）退役 → o-progress + 数值行形态
                          （Progress flex-1 + w-8 右对齐数值，tabular-nums 基线） */}
                      <span className="flex items-center gap-2">
                        <Progress value={p.progress} className="flex-1" />
                        <span className="w-8 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
                          {p.progress}%
                        </span>
                      </span>
                    </TableCell>
                    <TableCell className="p-2 text-right">{p.taskCount}</TableCell>
                    <TableCell className="p-2 text-right">{p.inProgressCount}</TableCell>
                    <TableCell className="p-2 text-right">{p.doneCount}</TableCell>
                    <TableCell className={p.overdueCount > 0 ? 'p-2 text-right font-medium text-accent-red' : 'p-2 text-right'}>
                      {p.overdueCount}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </>
        ) : (
          <p className="py-6 text-center text-xs text-muted-foreground">
            {t('teamDetail.stats.projects.empty', '尚未绑定项目，绑定后展示项目交付统计')}
          </p>
        )}
      </QuietCardSection>
    </div>
  );
}
