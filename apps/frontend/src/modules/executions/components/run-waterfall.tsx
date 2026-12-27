import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ContextMenu, type ContextMenuItem } from '@/components/aui/context-menu';
import { Skeleton } from '@/components/aui/skeleton';
import { ExecutionRow } from '@/shared/layout/affectui/execution-row';
import type { ExecutionRunRecord } from '../api/execution-api';
import { RUN_STATUS_CONFIG } from './run-status';
import { formatCost, formatDurationMs, formatTokens } from './run-details-format';

export function toMs(iso?: string | null) {
  const ms = Date.parse(iso || '');
  return Number.isFinite(ms) ? ms : undefined;
}

/** 仅已知起止时刻绘制区间。缺开始时间的记录仍在台账内，未结束的记录仅标出起点。 */
export function buildWaterfall(runs: ExecutionRunRecord[]) {
  const rows = runs.map((run) => {
    const start = toMs(run.startedAt);
    const end = toMs(run.completedAt) ?? toMs(run.terminatedAt);
    return { run, start, end: start != null && end != null && end >= start ? end : undefined };
  });
  const times = rows.flatMap((r) => [r.start, r.end]).filter((v): v is number => v != null);
  const from = times.length ? Math.min(...times) : 0;
  const to = times.length ? Math.max(...times) : 0;
  const date = to - from >= 86400000 || new Date(from).toDateString() !== new Date(to).toDateString();
  const format = new Intl.DateTimeFormat(undefined, {
    ...(date ? ({ day: 'numeric', month: 'numeric' } as const) : {}),
    hour: '2-digit',
    minute: '2-digit',
    second: to - from < 300000 ? '2-digit' : undefined,
    hour12: false,
  });
  const ticks = (!times.length ? [] : from === to ? [0] : date ? [0, 50, 100] : [0, 25, 50, 75, 100]).map(
    (pct) => ({ pct, label: format.format(from + ((to - from) * pct) / 100) }),
  );
  return { rows, from, to, ticks };
}

export function RunWaterfall({
  runs,
  loading,
  selected,
  onRunClick,
  onRowContextMenu,
}: {
  runs: ExecutionRunRecord[];
  loading?: boolean;
  selected?: string | null;
  onRunClick: (run: ExecutionRunRecord) => void;
  onRowContextMenu: (run: ExecutionRunRecord) => ContextMenuItem[];
}) {
  const { t } = useTranslation();
  const { rows, from, to, ticks } = useMemo(() => buildWaterfall(runs), [runs]);
  if (loading)
    return (
      <div role="status" aria-label={t('flat.runReading')} className="space-y-3 p-4">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} height={36} />
        ))}
      </div>
    );
  return (
    <div className="ui-aex__in">
      <div className="ui-aex-grid">
        <div className="ui-aex-axis ui-aex-num" aria-hidden>
          <span>{t('flat.runLedger')}</span>
          <div className="ui-aex-axis__track">
            {ticks.map(({ pct, label }) => (
              <span className="ui-aex-axis__tick" key={pct} style={{ left: pct + '%' }}>
                {label}
              </span>
            ))}
          </div>
          <span className="ordo-run-numbers">
            <span>{t('flat.runToken')}</span>
            <span>{t('flat.runCost')}</span>
          </span>
        </div>
        <div className="ui-aex-rows" data-many={runs.length > 50 || undefined}>
          <div className="ui-aex-lines" aria-hidden>
            <span />
            <div className="ui-aex-lines__track">
              {ticks.map(({ pct }) => (
                <i key={pct} style={{ left: pct + '%' }} />
              ))}
            </div>
          </div>
          <ul aria-label={t('flat.runWaterfall')}>
            {rows.map(({ run, start, end }, index) => {
              const { icon: Icon, color } = RUN_STATUS_CONFIG[run.status] || RUN_STATUS_CONFIG.draft;
              const status =
                run.status === 'pending_approval'
                  ? 'waiting'
                  : run.status === 'in_progress'
                    ? 'running'
                    : run.status;
              const state = t('runDetails.status.' + run.status, { defaultValue: run.status });
              const duration = end != null && start != null ? formatDurationMs(end - start) : null;
              const tag = [state, duration].filter(Boolean).join(' · ');
              const agent = {
                name: run.subjectName || run.project?.name || run.subjectId,
                color: status === 'completed' ? 'var(--aex-ok)' : 'var(--aex-blue)',
              };
              return (
                <ContextMenu
                  key={run.id}
                  items={() => onRowContextMenu(run)}
                  aria-label={t('flat.runActions')}
                >
                  <ExecutionRow
                    index={index}
                    run={{
                      id: run.id,
                      title:
                        run.retryOfId && !run.goal.startsWith(t('flat.runRetried'))
                          ? t('flat.runRetried') + ' · ' + run.goal
                          : run.goal,
                      start,
                      end: end ?? start,
                      status,
                    }}
                    agent={agent}
                    mark={<Icon size={13} className={color} />}
                    tag={tag}
                    open={selected === run.id}
                    onPick={() => onRunClick(run)}
                    from={from}
                    to={to}
                    detail={
                      <span className="ordo-run-numbers ui-aex-num">
                        <span>{formatTokens(run.totalTokens) ?? '—'}</span>
                        <span>{formatCost(run.totalCost) ?? '—'}</span>
                      </span>
                    }
                  />
                </ContextMenu>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}
