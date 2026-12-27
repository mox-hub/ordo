import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { extractFailures } from '@/modules/acceptance/api/acceptance-api';
import { Badge } from '@/components/aui/badge';
import { TextArea } from '@/components/aui/text-area';
import { Button } from '@/components/aui/button';
import { Facts, Options, type InboxOption } from '@/shared/layout/affectui/inbox';
import { ApiClientError } from '@/shared/types/api';
import { KIND_ACTIONS, SLOT_BUILDERS } from './decision-card';
import {
  decisionActionPolicy,
  resolveActionOutcome,
  type Decision,
  type DecisionActionOptions,
  type DecisionReceiptData,
} from './types';
import '@/shared/layout/affectui/inbox.css';
import './decision-reader.css';

function receiptTime() {
  return new Date().toISOString();
}

export type ResolveAction = (
  action: string,
  decision: Decision,
  opts?: DecisionActionOptions,
) => Promise<string | undefined>;

export function reviewKey(d: Decision) {
  return JSON.stringify([d.id, d.contentFingerprint, d.riskLevel, d.title, d.detail, d.payload]);
}

function choices(d: Decision): InboxOption[] {
  const options = d.payload?.choices;
  if (!Array.isArray(options)) return [];
  return options.flatMap((c) =>
    c && typeof c.label === 'string'
      ? [{ id: String(c.key ?? c.label), title: c.label, summary: c.sub, recommended: c.guess === true }]
      : [],
  );
}

export function DecisionReader({
  decision: d,
  busy,
  onAction,
  onResolved,
  onVisit,
  onRefresh,
}: {
  decision: Decision;
  busy: boolean;
  onAction: ResolveAction;
  onResolved: (receipt: DecisionReceiptData) => void;
  onVisit?: (path: string) => void;
  onRefresh?: () => void;
}) {
  const { t } = useTranslation();
  const policy = decisionActionPolicy(d);
  const [open, setOpen] = useState(false);
  const [seconds, setSeconds] = useState(policy.cooldownSecs);
  const [answer, setAnswer] = useState<string>();
  const [reason, setReason] = useState('');
  const [prompt, setPrompt] = useState<string>();
  const [error, setError] = useState('');
  const [expired, setExpired] = useState(
    () => !!d.approvalStale || !!(d.expiresAt && Date.parse(d.expiresAt) <= Date.now()),
  );
  const lock = useRef(false);
  useEffect(() => {
    if (!open || !policy.cooldownSecs) return;
    let left = policy.cooldownSecs;
    const id = window.setInterval(() => {
      left -= 1;
      setSeconds(left);
      if (!left) window.clearInterval(id);
    }, 1000);
    return () => window.clearInterval(id);
  }, [open, policy.cooldownSecs]);
  useEffect(() => {
    if (!d.expiresAt || expired) return;
    const deadline = Date.parse(d.expiresAt);
    const id = window.setInterval(() => {
      if (Date.now() >= deadline) setExpired(true);
    }, 1000);
    return () => window.clearInterval(id);
  }, [d.expiresAt, expired]);

  const slots =
    (Object.hasOwn(SLOT_BUILDERS, d.kind) ? SLOT_BUILDERS[d.kind] : undefined)?.(d, (k, opts) =>
      t(k, { defaultValue: k.split('.').at(-1) ?? k, ...opts }),
    ) ?? {};
  const options = choices(d);
  const clarify = d.kind === 'clarify';
  const run = d.payload?.executionRun as { id?: string } | undefined;
  const actions = (Object.hasOwn(KIND_ACTIONS, d.kind) ? KIND_ACTIONS[d.kind] : []).filter(
    (a) => !(d.kind === 'acceptance' && a.action === 'accept' && d.status !== 'in_review'),
  );
  const needsReason = actions.find((a) => a.action === prompt);
  const blocked = busy || expired || (policy.requireEvidence && (!open || seconds > 0));
  const facts = (slots.impact ?? []).map(({ label, value }) => ({ label, value }));
  const submit = async (action: string) => {
    if (blocked || lock.current || (clarify && !answer)) return;
    const opts = clarify ? { answer } : needsReason ? { reason: reason.trim() } : undefined;
    if (needsReason && !reason.trim()) return;
    lock.current = true;
    setError('');
    try {
      const label = await onAction(action, d, opts);
      onResolved({
        decision: d,
        action,
        opts,
        label: label || t('flat.inResolved'),
        outcome: resolveActionOutcome(action),
        resolvedAt: receiptTime(),
      });
    } catch (e) {
      lock.current = false;
      if (e instanceof ApiClientError && (e.status === 409 || e.status === 410)) setExpired(true);
      else if (e instanceof ApiClientError && e.status === 403) setError(t('flat.accDeny'));
      else
        setError(
          extractFailures(e)
            ?.map((f) => f.reason)
            .join('\n') || (e instanceof Error ? e.message : t('flat.inFail')),
        );
    }
  };

  return (
    <article className="ui-ib-col ordo-reader" data-ai-component="decision.reader" aria-busy={busy}>
      <div className="ui-ib-meta">
        <span className="ui-ib-badge" data-tone={policy.requireEvidence ? 'approval' : 'rec'}>
          {t('flat.inTypes.' + d.kind)}
        </span>
        {d.urgency === 'blocking' && <span>{t('flat.inBlocked')}</span>}
        <span className="truncate">{d.proposer?.name || t('decision.proposer.' + d.proposer?.type)}</span>
        <time dateTime={d.createdAt}>
          {new Date(d.createdAt).toLocaleString([], {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          })}
        </time>
      </div>
      <h2 className="ui-ib-q">{d.title}</h2>
      {d.kind==='release' && <p className="ui-ib-context">{t('flat.releaseReview')}</p>}
      {d.detail && <p className="ui-ib-context">{d.detail}</p>}
      <div className="ui-ib-answer">
        {clarify ? (
          <Options
            options={options}
            label={t('decision.clarify.pickOne')}
            recommended={t('decision.clarify.aiGuess')}
            value={answer}
            onPick={(key) => {
              if (!busy) setAnswer(key);
            }}
          />
        ) : (
          <>
            {d.kind !== 'approval' && d.kind !== 'acceptance' && slots.body}
            {facts.length > 0 && <Facts facts={facts} />}
          </>
        )}
      </div>
      {slots.evidence && (
        <div className="ordo-evidence">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              aria-expanded={open}
              data-ai-action="decision.evidence"
              disabled={busy}
              onClick={() => {
                setSeconds(policy.cooldownSecs);
                setOpen(!open);
              }}
            >
              {t(open ? 'flat.inHide' : 'flat.inEvidence')}
            </Button>
            {policy.requireEvidence &&
              (open ? (
                seconds > 0 && <Badge tone="warning">{t('decision.action.cooldown', { n: seconds })}</Badge>
              ) : (
                <span className="text-accent-orange">{t('flat.inRisk')}</span>
              ))}
          </div>
          {open && <div className="ordo-evidence-body">{slots.evidence}</div>}
        </div>
      )}
      {d.kind === 'acceptance' && d.status !== 'in_review' && (
        <p className="mt-3 text-xs text-muted-foreground">{t('flat.accPendingState')}</p>
      )}
      {expired ? (
        <div role="alert" className="mt-4 space-y-2">
          <p>{t('flat.inExpired')}</p>
          {onRefresh && <Button onClick={onRefresh}>{t('flat.inRefetch')}</Button>}
        </div>
      ) : (
        <>
          {needsReason && (
            <TextArea
              className="mt-4 w-full"
              minRows={3}
              value={reason}
              disabled={busy}
              aria-label={t('flat.inReason', { action: t(needsReason.label) })}
              placeholder={t('flat.inReason', { action: t(needsReason.label) })}
              onChange={(e) => setReason(e.target.value)}
            />
          )}
          {error && (
            <p role="alert" className="mt-3 whitespace-pre-wrap text-accent-red">
              {error}
            </p>
          )}
          <div className="ui-ib-foot">
            {clarify ? (
              <Button
                data-ai-action="decision.answer"
                disabled={blocked || !answer}
                loading={busy}
                onClick={() => submit('accept')}
              >
                {t('flat.inReply')}
              </Button>
            ) : needsReason ? (
              <>
                <Button
                  variant="destructive"
                  data-ai-action="decision.confirm-reason"
                  disabled={blocked || !reason.trim()}
                  loading={busy}
                  onClick={() => submit(needsReason.action)}
                >
                  {t('flat.inConfirm', { action: t(needsReason.label) })}
                </Button>
                <Button
                  variant="ghost"
                  disabled={busy}
                  onClick={() => {
                    setPrompt(undefined);
                    setReason('');
                    setError('');
                  }}
                >
                  {t('common.cancel')}
                </Button>
              </>
            ) : (
              actions.map(({ action, label, needsReason: ask }, i) => (
                <Button
                  key={action}
                  data-ai-action={'decision.' + action}
                  variant={i === 0 ? 'primary' : 'secondary'}
                  disabled={blocked}
                  onClick={() => (ask ? setPrompt(action) : submit(action))}
                >
                  {t(label)}
                </Button>
              ))
            )}
          </div>
        </>
      )}
      {onVisit && (
        <div className="ordo-reader-links">
          {d.issueId && (
            <Button size="sm" variant="ghost" onClick={() => onVisit('/app/issues/' + d.issueId)}>
              {t('flat.inIssue')}
            </Button>
          )}
          {d.kind === 'acceptance' && (
            <Button size="sm" variant="ghost" onClick={() => onVisit('/app/acceptance/' + d.sourceId)}>
              {t('flat.inAcc')}
            </Button>
          )}
          {run?.id && (
            <Button size="sm" variant="ghost" onClick={() => onVisit('/app/executions?run=' + run.id)}>
              {t('flat.inRun')}
            </Button>
          )}
        </div>
      )}
    </article>
  );
}
