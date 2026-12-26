/**
 * 执行瀑布列表（批 9 affectui screens 化）—— 参考屏 D:/workspace/affectui/screens/agent-executions.tsx 中贴合。
 *
 * 版式（拷参考屏骨架，数据全为真实台账字段）：
 *   时间轴头（窗口两端钟点刻度）→ 每次执行一行：左标签列（状态图标 + 目标 + 元信息）+
 *   时间轨道（状态色条 + 时长/状态标签）+ 尾随统计列（provider/步数/产出/tokens/成本 + 详情钮）。
 * 行点击开 RunDetailsDialog、右键菜单与列表/表格视图同源（rowMenuItems 由页面下发）。
 *
 * 裁剪登记（诚实降级）：
 *   - 参考屏「now 蓝线」不引入——渲染期时钟读数违反本仓渲染期红线（Date.now 禁渲染期），
 *     且台账无「当前时刻」契约；运行中执行的色条延伸到窗口右端 + 状态标签承担「仍在进行」语义；
 *   - 参考屏按开始时间正序（工作流接力视角），台账按倒序（最新在上）——台账语义优先；
 *   - 无完成时间的运行不造结束时间：窗口右端 = 已完成运行的完成时间取晚者；
 *     全部运行中时退化为最晚开始时刻（条钉右端，标签显状态文本而非伪造时长）。
 */
import { useMemo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Bot, FileText, FolderKanban, RotateCcw } from 'lucide-react';
import type { ContextMenuItem as MenuItem } from '@/components/aui/context-menu';
import { ContextMenu } from '@/components/aui/context-menu';
import { Button } from '@/components/aui/button';
import { Skeleton } from '@/components/aui/skeleton';
import { cn } from '@/lib/utils';
import type { ExecutionRunRecord } from '../api/execution-api';
import { RUN_STATUS_CONFIG } from './run-status';
import { formatCost, formatRunDuration, formatTokens } from './run-details-format';

/** 状态 → 色条底色（与 run-status 徽章 tone 同族口径；参考屏为浅色 tint 条，取 60% 档） */
const STATUS_BAR_CLASS: Record<string, string> = {
  completed: 'bg-accent-green/60',
  approved: 'bg-accent-green/60',
  in_progress: 'bg-accent-blue/60',
  pending_approval: 'bg-accent-yellow/60',
  failed: 'bg-accent-red/60',
  blocked: 'bg-accent-red/60',
  rejected: 'bg-accent-red/60',
  draft: 'bg-muted-foreground/40',
  planned: 'bg-muted-foreground/40',
  superseded: 'bg-muted-foreground/40',
};

function toMs(iso?: string | null): number | null {
  if (!iso) return null;
  const ms = new Date(iso).getTime();
  return Number.isFinite(ms) ? ms : null;
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

export interface WaterfallRow {
  run: ExecutionRunRecord;
  startMs: number;
  /** 非终态（无完成时间）= null：色条延伸到窗口右端 */
  endMs: number | null;
  leftPct: number;
  widthPct: number;
}

export interface WaterfallModel {
  windowStartMs: number;
  windowEndMs: number;
  rows: WaterfallRow[];
}

/** 纯函数：由 runs 推导瀑布窗口与条位（渲染期无时钟读数） */
export function buildWaterfall(runs: ExecutionRunRecord[]): WaterfallModel | null {
  const timed = runs
    .map((run) => ({
      run,
      startMs: toMs(run.startedAt ?? run.createdAt),
      endMs: toMs(run.completedAt ?? run.terminatedAt),
    }))
    .filter(
      (x): x is { run: ExecutionRunRecord; startMs: number; endMs: number | null } =>
        x.startMs != null,
    );
  if (timed.length === 0) return null;
  const starts = timed.map((x) => x.startMs);
  const ends = timed
    .filter((x) => x.endMs != null)
    .map((x) => x.endMs as number);
  const windowStartMs = Math.min(...starts);
  // 窗口右端：已完成运行的完成时间取晚者；全部运行中时退化为最晚开始（条钉右端=仍在进行）
  const windowEndMs =
    ends.length > 0 ? Math.max(...ends, ...starts) : Math.max(...starts);
  const span = Math.max(1, windowEndMs - windowStartMs);
  const rows = timed
    // 台账口径：最新开始在前（同刻按 id 稳定排序）
    .sort((a, b) => b.startMs - a.startMs || a.run.id.localeCompare(b.run.id))
    .map(({ run, startMs, endMs }) => {
      const leftPct = clamp(((startMs - windowStartMs) / span) * 100, 0, 100);
      const reachMs = endMs ?? windowEndMs;
      const widthPct = clamp(
        Math.max(((reachMs - startMs) / span) * 100, 0.8),
        0,
        100 - leftPct,
      );
      return { run, startMs, endMs, leftPct, widthPct };
    });
  return { windowStartMs, windowEndMs, rows };
}

/** 窗口两端钟点刻度（5 均分；纯函数推导，无渲染期时钟） */
function axisTicks(model: WaterfallModel): Array<{ pct: number; label: string }> {
  const span = Math.max(1, model.windowEndMs - model.windowStartMs);
  const format = new Intl.DateTimeFormat(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  return [0, 0.25, 0.5, 0.75, 1].map((k) => ({
    pct: k * 100,
    label: format.format(new Date(model.windowStartMs + span * k)),
  }));
}

function WaterfallRowItem({
  row,
  detailButton,
  menuItems,
  onRowClick,
  onOpenRunId,
}: {
  row: WaterfallRow;
  detailButton: (run: ExecutionRunRecord) => ReactNode;
  menuItems: (run: ExecutionRunRecord) => MenuItem[];
  onRowClick: (run: ExecutionRunRecord) => void;
  /** 重试血缘跳转：按 run id 打开详情（数据层只有 id 血缘，不造记录） */
  onOpenRunId: (id: string) => void;
}) {
  const { t } = useTranslation();
  const { run } = row;
  const cfg = RUN_STATUS_CONFIG[run.status] ?? RUN_STATUS_CONFIG.draft;
  const StatusIcon = cfg.icon;
  const duration = formatRunDuration(run);
  // 条尾标签：终态显真实时长；非终态（条延伸到窗口右端）显状态文本，不伪造时长
  const tag = row.endMs != null ? duration : t(`runDetails.status.${run.status}`);
  const tagBefore = row.leftPct + row.widthPct > 84;
  const rowBody = (
    <div
      className="group flex h-11 cursor-pointer items-center gap-3 rounded-lg px-3 transition-colors hover:bg-muted/40"
      data-ai-component="executions.list.run-row"
      onClick={() => onRowClick(run)}
    >
          {/* 左标签列（参考屏 label 列） */}
          <div className="flex w-64 min-w-0 shrink-0 items-center gap-2">
            <StatusIcon
              className={cn('size-4 shrink-0', cfg.color, cfg.pulse && 'animate-pulse')}
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-foreground">{run.goal}</p>
              <p className="flex min-w-0 items-center gap-1.5 truncate text-3xs text-muted-foreground">
                {run.subjectName ? (
                  <span className="flex shrink-0 items-center gap-0.5">
                    <Bot className="size-2.5" />
                    {run.subjectName}
                  </span>
                ) : null}
                {run.project?.name ? (
                  <span className="flex shrink-0 items-center gap-0.5">
                    <FolderKanban className="size-2.5" />
                    {run.project.name}
                  </span>
                ) : null}
                {run.issue?.title ? <span className="truncate">{run.issue.title}</span> : null}
                {run.retryOfId ? (
                  <button
                    type="button"
                    title={t('execution.row.retryOf')}
                    className="inline-flex shrink-0 items-center gap-0.5 transition-colors hover:text-foreground"
                    onClick={(event) => {
                      event.stopPropagation();
                      onOpenRunId(run.retryOfId!);
                    }}
                  >
                    <RotateCcw className="size-2.5" />
                    {t('execution.row.retryOf')}
                  </button>
                ) : null}
              </p>
            </div>
          </div>
          {/* 时间轨道（参考屏 track 列）：状态色条 + 条尾标签（标签可读屏；色条为装饰） */}
          <div className="relative h-4 min-w-0 flex-1">
            <span
              aria-hidden="true"
              className={cn(
                'absolute inset-y-0 rounded',
                STATUS_BAR_CLASS[run.status] ?? 'bg-muted-foreground/40',
                cfg.pulse && 'animate-pulse',
              )}
              style={{ left: `${row.leftPct}%`, width: `${row.widthPct}%` }}
            />
            {tag ? (
              <span
                className="absolute top-1/2 -translate-y-1/2 whitespace-nowrap rounded bg-card px-1 text-3xs tabular-nums text-muted-foreground"
                style={
                  tagBefore
                    ? { right: `${100 - row.leftPct}%`, marginRight: 4 }
                    : { left: `${row.leftPct + row.widthPct}%`, marginLeft: 4 }
                }
              >
                {tag}
              </span>
            ) : null}
          </div>
          {/* 尾随统计列（台账口径：provider/步数/产出/tokens/成本 + 详情钮） */}
          <div className="flex w-60 shrink-0 items-center justify-end gap-2">
            {run.providerId ? (
              <span
                className="max-w-24 shrink-0 truncate rounded-full bg-muted/60 px-2 py-0.5 font-mono text-2xs text-muted-foreground"
                title={run.providerId}
              >
                {run.providerId}
              </span>
            ) : null}
            {run.stepsCount ? (
              <span className="shrink-0 text-3xs tabular-nums text-muted-foreground">
                {t('execution.row.steps', { count: run.stepsCount })}
              </span>
            ) : null}
            {run.artifactsCount ? (
              <span className="shrink-0 text-3xs tabular-nums text-muted-foreground">
                {t('execution.row.artifacts', { count: run.artifactsCount })}
              </span>
            ) : null}
            {formatTokens(run.totalTokens) ? (
              <span className="shrink-0 text-3xs tabular-nums text-muted-foreground">
                {formatTokens(run.totalTokens)}
              </span>
            ) : null}
            {formatCost(run.totalCost) ? (
              <span className="shrink-0 text-3xs tabular-nums text-muted-foreground">
                {formatCost(run.totalCost)?.replace('$', '')}
              </span>
            ) : null}
            {detailButton(run)}
          </div>
        </div>
      );
  // 右键菜单与 DataList/表格视图同源：无菜单定义时不包 ContextMenu 区
  return (
    <li>
      {menuItems(run).length > 0 ? (
        <ContextMenu items={() => menuItems(run)} aria-label="操作菜单">
          {rowBody}
        </ContextMenu>
      ) : (
        rowBody
      )}
    </li>
  );
}

export function RunWaterfall({
  runs,
  loading = false,
  onRunClick,
  onOpenRunId,
  onRowContextMenu,
  className,
}: {
  runs: ExecutionRunRecord[];
  loading?: boolean;
  /** 行点击（与表格/列表视图同源） */
  onRunClick: (run: ExecutionRunRecord) => void;
  /** 按 run id 打开详情（重试血缘跳转 / 行尾详情钮共用） */
  onOpenRunId: (id: string) => void;
  /** 行右键菜单（页面下发，与表格视图同源） */
  onRowContextMenu?: (run: ExecutionRunRecord) => MenuItem[];
  className?: string;
}) {
  const { t } = useTranslation();
  const model = useMemo(() => buildWaterfall(runs), [runs]);
  const ticks = useMemo(() => (model ? axisTicks(model) : []), [model]);

  const detailButton = (run: ExecutionRunRecord) => (
    <Button
      variant="ghost"
      size="sm"
      icon={<FileText className="size-3.5" />}
      className="shrink-0"
      title={t('runDetails.viewDetail')}
      data-ai-action="executions.list.run-row.detail"
      onClick={(event) => {
        event.stopPropagation();
        onOpenRunId(run.id);
      }}
    />
  );

  if (loading && runs.length === 0) {
    return (
      <div className={cn('flex flex-col gap-2', className)} aria-busy="true">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="flex h-11 items-center gap-3 px-3">
            <Skeleton width={16} height={16} radius={4} className="shrink-0" />
            <div className="flex w-64 shrink-0 flex-col gap-1">
              <Skeleton width={[150, 190, 120, 170, 140, 160][i]} height={10} />
              <Skeleton width={90} height={8} />
            </div>
            <div className="relative h-3 min-w-0 flex-1">
              <Skeleton
                className="absolute"
                style={{ left: `${8 + i * 6}%`, width: `${14 + ((i * 13) % 30)}%` }}
                height={12}
                radius={4}
              />
            </div>
            <Skeleton width={220} height={10} className="shrink-0" />
          </div>
        ))}
      </div>
    );
  }

  if (!model) return null;

  return (
    <section className={cn('flex flex-col', className)} aria-label={t('nav.executions')}>
      {/* 时间轴头：窗口两端钟点刻度（参考屏 axis 行） */}
      <div className="flex items-center gap-3 px-3 pb-1.5" aria-hidden="true">
        <span className="w-64 shrink-0" />
        <div className="relative h-4 min-w-0 flex-1">
          {ticks.map((tick) => (
            <span
              key={tick.pct}
              className="absolute top-0.5 -translate-x-1/2 whitespace-nowrap text-3xs tabular-nums text-muted-foreground/70"
              style={{ left: `${tick.pct}%` }}
            >
              {tick.label}
            </span>
          ))}
        </div>
        <span className="w-60 shrink-0" />
      </div>
      <ul className="flex flex-col">
        {model.rows.map((row) => (
          <WaterfallRowItem
            key={row.run.id}
            row={row}
            detailButton={detailButton}
            menuItems={(run) => onRowContextMenu?.(run) ?? []}
            onRowClick={onRunClick}
            onOpenRunId={onOpenRunId}
          />
        ))}
      </ul>
    </section>
  );
}
