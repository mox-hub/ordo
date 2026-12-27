/**
 * ApprovalCard —— 审批操作统一件（组件规划账本 B2 · CAP-A-27，批 14 自建主仓版）。
 *
 * 替代 semantic/approval-card（@mox-hub/patterns adapter → ui-next ApprovalCard）在
 * 执行详情审批段的消费：semantic/ 目录随 affectui 收口退役，本件按旧 adapter 的
 * props 面（title/riskSignal/riskLabel/riskNote/preview/busy/disabled/onResolve/
 * onDismiss/resolved/resolvedLabel/labels/className）与 DOM 契约（role="group"、
 * data-slot="approval-card"、确认层 role="status" + data-approval-confirm、
 * Ctrl+Enter 批准 / Esc 拒绝快捷键）复刻——新 API 面（request_changes / 意见槽 /
 * 审计）不在旧 adapter 暴露面内，不予复刻。
 *
 * 状态机与旧件同构：pending → submitting → confirm（1s 收场仪式）→ done；
 * resolve promise reject 回滚 pending（两键恢复可用）。风险档配色（0 灰/1 蓝/2 黄/3 红）
 * 与三格信号计（格数即档位，§8.5）逐字对齐。
 * 消费方：executions run-approvals-section（待决单操作件 / 终态单凭证行）。
 */
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Check, MessageSquare, PauseCircle, X } from 'lucide-react';
import { cn } from '@/lib/utils';

/** 四档信号枚举（0 未知 / 1 低 / 2 中 / 3 高；风险方向与置信相反，折算在消费方） */
export type ConfidenceSignal = 0 | 1 | 2 | 3;

/** 旧受控终态（approve/reject 人决；expired/cancelled 系统处置走 neutral） */
export type ApprovalResolvedState = 'approve' | 'reject' | 'neutral';

export interface ApprovalCardLabels {
  approve: string;
  reject: string;
  dismiss: string;
  busyNote: string;
  confirmApprove: string;
  confirmReject: string;
  receiptApprove: string;
  receiptReject: string;
  receiptNeutral: string;
  riskUnknown: string;
  riskLow: string;
  riskMedium: string;
  riskHigh: string;
}

const DEFAULT_LABELS: ApprovalCardLabels = {
  approve: '批准',
  reject: '拒绝',
  dismiss: '跳过',
  busyNote: '等待 AI 完成当前步',
  confirmApprove: '已批准',
  confirmReject: '已拒绝',
  receiptApprove: '已批准',
  receiptReject: '已拒绝',
  receiptNeutral: '已关闭',
  riskUnknown: '风险未知',
  riskLow: '低风险',
  riskMedium: '中风险',
  riskHigh: '高风险',
};

export interface ApprovalCardProps {
  title: string;
  requester?: ReactNode;
  riskSignal?: ConfidenceSignal | null;
  riskLabel?: ReactNode;
  riskNote?: ReactNode;
  reviewLink?: ReactNode;
  preview?: ReactNode;
  busy?: boolean;
  disabled?: boolean;
  /** 裁决回调；promise reject = 提交失败（卡片回滚待决态，两键恢复可用） */
  onResolve?: (action: 'approve' | 'reject') => void | Promise<void>;
  onDismiss?: () => void;
  resolved?: ApprovalResolvedState | null;
  resolvedLabel?: ReactNode;
  labels?: Partial<ApprovalCardLabels>;
  className?: string;
}

/** 确认层时长（收场仪式第 1 拍） */
const CONFIRM_MS = 1000;

/** 风险档 pill 配色（0 灰 / 1 蓝 / 2 黄 / 3 红；与旧件逐字同源） */
const RISK_TIER_VISUALS: Record<ConfidenceSignal, string> = {
  0: 'border-border bg-muted/40 text-content-text-muted',
  1: 'border-accent-blue/30 bg-accent-blue-light/40 text-accent-blue',
  2: 'border-accent-yellow/30 bg-accent-yellow-light/40 text-accent-yellow',
  3: 'border-accent-red/30 bg-accent-red-light/40 text-accent-red',
};

const RECEIPT_VISUALS: Record<ApprovalResolvedState, { icon: 'check' | 'x' | 'square'; text: string }> = {
  approve: { icon: 'check', text: 'text-accent-green' },
  reject: { icon: 'x', text: 'text-accent-red' },
  neutral: { icon: 'square', text: 'text-content-text-muted' },
};

/** 防御归一：非有限数落 0 档（与旧件 normalizeConfidenceSignal 同口径） */
function normalizeSignal(input: unknown): ConfidenceSignal {
  const n = typeof input === 'number' ? input : Number(input);
  if (!Number.isFinite(n)) return 0;
  return Math.min(3, Math.max(0, Math.round(n))) as ConfidenceSignal;
}

/** 三格档位信号计（§8.5 第 4 条：档位不得只靠颜色传达——格数即档位） */
function SignalMeter({ level, className }: { level: ConfidenceSignal; className?: string }) {
  return (
    <span aria-hidden="true" className={cn('inline-flex shrink-0 items-end gap-px', className)}>
      {[0, 1, 2].map((index) => (
        <span
          key={index}
          className={cn(
            'w-0.5 rounded-full',
            index === 0 && 'h-1',
            index === 1 && 'h-1.5',
            index === 2 && 'h-2',
            index < level ? 'bg-current' : 'bg-current/30',
          )}
        />
      ))}
    </span>
  );
}

type Phase = 'pending' | 'submitting' | 'confirm' | 'done';

export function ApprovalCard({
  title,
  requester,
  riskSignal,
  riskLabel,
  riskNote,
  reviewLink,
  preview,
  busy = false,
  disabled = false,
  onResolve,
  onDismiss,
  resolved,
  resolvedLabel,
  labels,
  className,
}: ApprovalCardProps) {
  const text: ApprovalCardLabels = { ...DEFAULT_LABELS, ...labels };
  const tier = normalizeSignal(riskSignal ?? 0);
  const tierLabel = riskLabel ?? [text.riskUnknown, text.riskLow, text.riskMedium, text.riskHigh][tier];

  const [phase, setPhase] = useState<Phase>('pending');
  const [decided, setDecided] = useState<'approve' | 'reject' | null>(null);
  const confirmTimer = useRef<number | null>(null);
  const confirmId = useId();

  useEffect(
    () => () => {
      if (confirmTimer.current !== null) window.clearTimeout(confirmTimer.current);
    },
    [],
  );

  const controlled = resolved !== undefined;
  const receipt = controlled ? (resolved ?? null) : phase === 'done' && decided ? decided : null;
  const pending = controlled ? resolved === null || resolved === undefined : phase === 'pending';
  const actionBlocked = disabled || phase === 'submitting';

  const runDecision = (decision: 'approve' | 'reject') => {
    if (disabled || !pending || phase === 'submitting') return;
    if (controlled) {
      void onResolve?.(decision);
      return;
    }
    if (phase !== 'pending') return;
    const finish = () => {
      setDecided(decision);
      setPhase('confirm');
      confirmTimer.current = window.setTimeout(() => setPhase('done'), CONFIRM_MS);
    };
    const result = onResolve?.(decision);
    if (result && typeof (result as Promise<void>).then === 'function') {
      setPhase('submitting');
      void (result as Promise<void>).then(finish, () => setPhase('pending'));
    } else {
      finish();
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (disabled || !pending) return;
    const target = event.target as HTMLElement | null;
    if (
      target &&
      (target.isContentEditable ||
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT')
    ) {
      return;
    }
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      runDecision('approve');
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      runDecision('reject');
    }
  };

  // 终态凭证行（§22.4 第 2 拍）：状态色 + 凭证文案 + 风险 pill + 标题
  if (receipt) {
    const visual = RECEIPT_VISUALS[receipt];
    const receiptText =
      resolvedLabel ?? (receipt === 'approve' ? text.receiptApprove : receipt === 'reject' ? text.receiptReject : text.receiptNeutral);
    return (
      <div
        role="group"
        aria-label={title}
        data-slot="approval-card"
        data-approval-card=""
        data-approval-state={resolved ?? 'pending'}
        className={cn(
          'flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-xs shadow-xs',
          className,
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            'flex size-5 shrink-0 items-center justify-center rounded-full',
            receipt === 'approve'
              ? 'bg-accent-green-light text-accent-green'
              : receipt === 'reject'
                ? 'bg-accent-red-light text-accent-red'
                : 'bg-muted text-content-text-muted',
          )}
        >
          {visual.icon === 'check' ? <Check className="size-3" /> : visual.icon === 'x' ? <X className="size-3" /> : <MessageSquare className="size-3" />}
        </span>
        <span className={cn('shrink-0 font-medium', visual.text)}>{receiptText}</span>
        {riskSignal !== null && riskSignal !== undefined ? (
          <span
            data-risk-pill=""
            className={cn(
              'inline-flex shrink-0 items-center gap-1 rounded-full border px-1.5 py-0.5 text-xs font-medium',
              RISK_TIER_VISUALS[tier],
            )}
          >
            <SignalMeter level={tier} />
            {tierLabel}
          </span>
        ) : null}
        <span className="min-w-0 truncate text-content-text-muted">{title}</span>
      </div>
    );
  }

  return (
    <div
      role="group"
      aria-label={title}
      aria-busy={busy || phase === 'submitting' || undefined}
      aria-describedby={phase === 'confirm' ? confirmId : undefined}
      data-slot="approval-card"
      data-approval-card=""
      data-approval-state={controlled ? 'pending' : phase}
      data-risk-tier={tier}
      onKeyDown={reviewLink ? undefined : handleKeyDown}
      className={cn('relative rounded-xl border border-border bg-card py-0 text-card-foreground shadow-xs', className)}
    >
      <span aria-hidden="true" className="absolute inset-y-0 start-0 w-0.5 rounded-l-xl bg-accent-yellow" />

      <div className="flex flex-col gap-1.5 py-2 pe-2.5 ps-3.5 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            data-risk-pill=""
            className={cn(
              'inline-flex shrink-0 items-center gap-1 rounded-full border px-1.5 py-0.5 text-xs font-medium',
              RISK_TIER_VISUALS[tier],
            )}
          >
            <SignalMeter level={tier} />
            {tierLabel}
          </span>
          {requester ? (
            <span className="min-w-0 truncate text-xs text-content-text-muted">{requester}</span>
          ) : null}
          {busy ? (
            <span className="ms-auto inline-flex shrink-0 items-center gap-1 text-xs text-accent-yellow">
              <PauseCircle aria-hidden="true" className="size-3" />
              {text.busyNote}
            </span>
          ) : null}
        </div>

        <p className="break-words font-medium text-content-text">{title}</p>

        {preview ? (
          <div className="break-words rounded-sm bg-muted/40 px-2 py-1.5 text-xs text-content-text-secondary">
            {preview}
          </div>
        ) : null}

        {riskNote ? (
          <div className="flex flex-wrap items-center gap-1 text-xs text-content-text-muted">{riskNote}</div>
        ) : null}

        {reviewLink ?? <div className="mt-0.5 flex flex-wrap items-center gap-1.5 border-t border-border/40 pt-2">
          <span aria-hidden="true" className="me-auto inline-flex flex-wrap items-center gap-1 text-xs text-content-text-muted">
            <kbd className="rounded border border-border bg-muted px-1 font-mono text-2xs">Ctrl</kbd>
            <kbd className="rounded border border-border bg-muted px-1 font-mono text-2xs">↵</kbd>
            <span>{text.approve}</span>
            <kbd className="ms-1 rounded border border-border bg-muted px-1 font-mono text-2xs">Esc</kbd>
            <span>{text.reject}</span>
          </span>
          {onDismiss ? (
            <button
              type="button"
              disabled={actionBlocked}
              onClick={onDismiss}
              data-ai-action="approval-card.dismiss"
              className="rounded-md px-2 py-1 text-xs text-content-text-secondary transition-colors hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
            >
              {text.dismiss}
            </button>
          ) : null}
          <button
            type="button"
            disabled={actionBlocked}
            onClick={() => runDecision('approve')}
            data-ai-action="approval-card.approve"
            className="rounded-md bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:pointer-events-none disabled:opacity-40"
          >
            {text.approve}
          </button>
          <button
            type="button"
            disabled={actionBlocked}
            onClick={() => runDecision('reject')}
            data-ai-action="approval-card.reject"
            className="rounded-md border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:bg-muted disabled:pointer-events-none disabled:opacity-40"
          >
            {text.reject}
          </button>
        </div>}
      </div>

      {/* 收场仪式（确认层 1s → 凭证行）：提交中不渲染，落定后 overlay 展示 */}
      {phase === 'confirm' && decided !== null ? (
        <div
          role="status"
          data-approval-confirm={decided}
          className={cn(
            'absolute inset-0 z-overlay flex flex-col items-center justify-center gap-2 rounded-xl bg-background/85 backdrop-blur-sm',
            decided === 'approve' ? 'text-accent-green' : 'text-accent-red',
          )}
        >
          <span
            aria-hidden="true"
            className={cn(
              'flex size-9 items-center justify-center rounded-full shadow-xs',
              decided === 'approve' ? 'bg-accent-green-light text-accent-green' : 'bg-accent-red-light text-accent-red',
            )}
          >
            {decided === 'approve' ? <Check className="size-5" /> : <X className="size-5" />}
          </span>
          <span id={confirmId} className="font-semibold">
            {decided === 'approve' ? text.confirmApprove : text.confirmReject}
          </span>
        </div>
      ) : null}
    </div>
  );
}
