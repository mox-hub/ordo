import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Circle, Clock, X, XCircle } from 'lucide-react';
import { Button } from '@/components/aui/button';
import { IconButton } from '@/components/aui/icon-button';
import { Skeleton } from '@/components/aui/skeleton';
import { RunStats, RunStep } from '@/shared/layout/affectui/run-detail';
import {
  isTerminalRunStatus,
  useExecutionRunDetail,
  type ExecutionRunRecord,
  type ExecutionStepRecord,
} from '../api/execution-api';
import { RunStatusBadge, formatRunDateTime } from './run-status';
import { formatCost, formatDurationMs, formatTokens } from './run-details-format';
import { toMs } from './run-waterfall';
import { RunApprovalsSection } from './run-approvals-section';
import '@/shared/layout/affectui/agent-run-detail.css';

export function stepWindow(steps: ExecutionStepRecord[]) {
  const rows = [...steps]
    .sort((a, b) => a.sequence - b.sequence)
    .map((step) => {
      const start = toMs(step.startedAt);
      const end =
        toMs(step.completedAt) ??
        (start != null && step.duration != null ? start + step.duration : undefined);
      const timed = start != null && end != null && end >= start;
      return { step, start, end, timed };
    });
  const times = rows.flatMap((r) => (r.timed ? [r.start!, r.end!] : []));
  const from = times.length ? Math.min(...times) : 0;
  return { rows, from, range: times.length ? Math.max(1, Math.max(...times) - from) : 1 };
}

export function RunTrace({
  id,
  runs,
  select,
  inspect,
  close,
}: {
  id: string;
  runs: ExecutionRunRecord[];
  select: (id: string) => void;
  inspect: () => void;
  close: () => void;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const {
    data: run,
    isError,
    refetch,
  } = useExecutionRunDetail(id, {
    refetchInterval: (query) =>
      query.state.data && !isTerminalRunStatus(query.state.data.status) ? 10000 : false,
  });
  const [picked, setPicked] = useState<string>();
  const { rows, from, range } = stepWindow(run?.steps ?? []);
  const step =
    rows.find((r) => r.step.id === picked)?.step ??
    rows.find((r) => ['failed', 'running'].includes(r.step.status))?.step ??
    rows[0]?.step;
  const start = toMs(run?.startedAt);
  const end = toMs(run?.completedAt ?? run?.terminatedAt);
  const replays = runs.filter((r) => r.retryOfId === id);
  const detail = run?.errorDetail?.message;
  return (
    <section
      className="ui-ard ordo-trace"
      aria-label={t('flat.runTrace')}
      data-ai-component="executions.trace"
    >
      <header className="ordo-trace-head">
        <span>{t('flat.runTrace')}</span>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={inspect} data-ai-action="executions.inspect">
            {t('flat.runInspect')}
          </Button>
          <IconButton size="sm" icon={<X size={15} />} label={t('common.close')} onClick={close} />
        </div>
      </header>
      <div className="ui-ard__scroll">
        {isError ? (
          <p role="alert" className="p-5">
            {t('runDetails.loadFailed')}{' '}
            <Button variant="secondary" size="sm" onClick={() => refetch()}>
              {t('common.retry')}
            </Button>
          </p>
        ) : !run ? (
          <Skeleton height={120} />
        ) : (
          <div className="ui-ard__in">
            <div className="ui-ard-head">
              <div className="ui-ard-head__titles">
                <h2 className="ui-ard-head__title">{run.goal}</h2>
                <p className="ui-ard-head__sub">
                  {[
                    run.project?.name,
                    run.subjectName || run.identitySource,
                    formatRunDateTime(run.startedAt),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>
              <RunStatusBadge status={run.status} />
            </div>
            <RunStats
              stats={[
                [
                  t('runDetails.duration'),
                  start != null && end != null ? formatDurationMs(end - start) : null,
                ],
                [t('flat.runSteps'), run.steps?.length],
                [t('flat.runToken'), formatTokens(run.totalTokens)],
                [t('flat.runCost'), formatCost(run.totalCost)],
              ]}
            />
            {typeof detail === 'string' && <p className="ui-ard-error">{detail}</p>}
            <div className="flex flex-wrap gap-2">
              {run.retryOfId && (
                <Button size="sm" variant="secondary" onClick={() => select(run.retryOfId!)}>
                  {t('flat.runPrevious')}
                </Button>
              )}
              {replays.map((r) => (
                <Button key={r.id} size="sm" variant="secondary" onClick={() => select(r.id)}>
                  {t('flat.runNext')} · {t('runDetails.status.' + r.status)}
                </Button>
              ))}
              {run.issueId && (
                <Button size="sm" variant="ghost" onClick={() => navigate('/app/issues/' + run.issueId)}>
                  {t('flat.inIssue')}
                </Button>
              )}
              {run.acceptanceId && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => navigate('/app/acceptance/' + run.acceptanceId)}
                >
                  {t('execution.row.viewAcceptance')}
                </Button>
              )}
            </div>
            {!!run.approvals?.length && <RunApprovalsSection approvals={run.approvals} />}
            <div className="ui-ard-trace">
              <div className="ui-ard-grid">
                <div className="ui-ard-axis ui-ard-num">
                  <span />
                  <div className="ui-ard-axis__track">
                    {from !== 0 &&
                      [0, 50, 100].map((pct) => (
                        <span
                          key={pct}
                          className="ui-ard-axis__tick"
                          data-first={pct === 0 || undefined}
                          data-last={pct === 100 || undefined}
                          style={{ left: pct + '%' }}
                        >
                          {formatDurationMs((range * pct) / 100)}
                        </span>
                      ))}
                  </div>
                </div>
                <ul className="ui-ard-rows">
                  {rows.map(({ step: s, start: a, end: b, timed }) => {
                    const running = s.status === 'running',
                      failed = s.status === 'failed';
                    const Icon = failed
                      ? XCircle
                      : running
                        ? Clock
                        : s.status === 'completed'
                          ? CheckCircle2
                          : Circle;
                    const label = s.name || s.stepType;
                    const time =
                      formatDurationMs(timed ? b! - a! : s.duration) ||
                      t('flat.runStepState.' + s.status, { defaultValue: s.status });
                    return (
                      <RunStep
                        key={s.id}
                        opened={step?.id || null}
                        show={setPicked}
                        range={range}
                        time={time}
                        mark={
                          <Icon
                            size={14}
                            className={
                              failed
                                ? 'text-accent-red'
                                : running
                                  ? 'text-accent-blue'
                                  : 'text-muted-foreground'
                            }
                          />
                        }
                        s={{
                          id: s.id,
                          label,
                          timed,
                          running,
                          failed,
                          kind: s.stepType === 'thinking' ? 'llm' : 'tool',
                          start: timed ? a! - from : 0,
                          end: timed ? b! - from : 0,
                        }}
                      />
                    );
                  })}
                </ul>
              </div>
              {!step && <p className="text-muted-foreground">{t('flat.runNone')}</p>}
            </div>
            {step && (
              <section className="ui-ard-panel__section" aria-live="polite">
                <h3>
                  {step.sequence}. {step.name || step.stepType} ·{' '}
                  {t('flat.runStepState.' + step.status, { defaultValue: step.status })}
                </h3>
                <dl className="ui-ard-props">
                  <dt>{t('flat.runStart')}</dt>
                  <dd>{formatRunDateTime(step.startedAt)}</dd>
                  <dt>{t('flat.runEnd')}</dt>
                  <dd>{formatRunDateTime(step.completedAt)}</dd>
                </dl>
                {(['input', 'output'] as const).map(
                  (key) =>
                    step[key] != null && (
                      <div key={key}>
                        <h4>{t(key === 'input' ? 'runDetails.stepInput' : 'runDetails.stepOutput')}</h4>
                        <pre className="ordo-run-code">
                          {typeof step[key] === 'string' ? step[key] : JSON.stringify(step[key], null, 2)}
                        </pre>
                      </div>
                    ),
                )}
              </section>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
