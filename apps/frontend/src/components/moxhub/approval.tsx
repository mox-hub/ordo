import {
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentProps,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import {
  Bot,
  Check,
  ChevronRight,
  FileText,
  MessageSquare,
  Minus,
  PauseCircle,
  ShieldCheck,
  Wrench,
  X,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Kbd } from "@/components/ui/kbd";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
  normalizeConfidenceSignal,
  type ConfidenceSignal,
} from "@/components/moxhub/ai-figures";

/** 确认覆盖层停留时长（与旧件一致，约 1s） */
const CONFIRM_MS = 1000;

/* ──────────────────────────────── 类型 ──────────────────────────────── */

/**
 * 审批状态机（受控）：
 *
 * ```
 * pending ──approve──▶ approved
 *         ──reject───▶ rejected
 *         ──request_changes──▶ changes_requested
 *         ──cancel───▶ cancelled
 *         ──expire───▶ expired
 * ```
 *
 * 终态无出边；changes_requested 表示本次请求关闭，修订请求由数据层创建新 id。
 */
export type ApprovalStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "changes_requested"
  | "cancelled"
  | "expired";

/** 可发起的审批决策（dismiss 仍走 onDismiss，不进入决策联合） */
export type ApprovalDecision = "approve" | "reject" | "request_changes";

/** 旧兼容：凭证行视觉态（neutral 承载过期 / 取消 / 系统处置） */
export type ApprovalResolvedState = "approve" | "reject" | "neutral";

/** 凭证行完整视觉态（新增 changes_requested） */
export type ApprovalReceiptState = ApprovalResolvedState | "changes_requested";

/** 决策 → 状态（纯函数；状态机归数据层，组件只发决策） */
export function approvalStatusFromDecision(
  decision: ApprovalDecision,
): ApprovalStatus {
  if (decision === "approve") return "approved";
  if (decision === "reject") return "rejected";
  return "changes_requested";
}

export interface ApprovalActionConfig {
  value: ApprovalDecision;
  /** 覆盖默认动作文案 */
  label?: string;
  /** 默认：approve=default / reject=destructive / request_changes=outline */
  variant?: "default" | "destructive" | "outline" | "ghost";
  /** 该动作必须先填写审批意见 */
  requiresComment?: boolean;
  disabled?: boolean;
  disabledReason?: string;
}

export interface ApprovalCommentConfig {
  /** 受控值；提供时组件不持有内部状态 */
  value?: string;
  /** 非受控初值 */
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  label?: string;
  placeholder?: string;
  /** 默认 ["request_changes"]；只有这些决策会校验非空 */
  requiredFor?: ApprovalDecision[];
  disabled?: boolean;
}

export interface ApprovalAuditEntry {
  id: string;
  actor?: ReactNode;
  role?: ReactNode;
  /** 已发生的动作 / 状态变化，如「批准」「要求修改」「已过期」 */
  action: ReactNode;
  at?: ReactNode;
  note?: ReactNode;
}

export interface ApprovalResolveDetail {
  /** 已 trim 的审批意见；未填写时为 undefined */
  comment?: string;
}

export interface ApprovalCardLabels {
  approve: string;
  reject: string;
  requestChanges: string;
  dismiss: string;
  busyNote: string;
  confirmApprove: string;
  confirmReject: string;
  confirmRequestChanges: string;
  receiptApprove: string;
  receiptReject: string;
  receiptChangesRequested: string;
  receiptNeutral: string;
  receiptCancelled: string;
  receiptExpired: string;
  riskUnknown: string;
  riskLow: string;
  riskMedium: string;
  riskHigh: string;
  commentLabel: string;
  commentPlaceholder: string;
  commentRequired: string;
  auditTitle: string;
  blocked: string;
}

export const APPROVAL_CARD_DEFAULT_LABELS: ApprovalCardLabels = {
  approve: "批准",
  reject: "拒绝",
  requestChanges: "要求修改",
  dismiss: "跳过",
  busyNote: "等待 AI 完成当前步",
  confirmApprove: "已批准",
  confirmReject: "已拒绝",
  confirmRequestChanges: "已要求修改",
  receiptApprove: "已批准",
  receiptReject: "已拒绝",
  receiptChangesRequested: "已要求修改",
  receiptNeutral: "已关闭",
  receiptCancelled: "已取消",
  receiptExpired: "已过期",
  riskUnknown: "风险未知",
  riskLow: "低风险",
  riskMedium: "中风险",
  riskHigh: "高风险",
  commentLabel: "审批意见",
  commentPlaceholder: "说明理由或修改要求（可选）",
  commentRequired: "请填写审批意见",
  auditTitle: "审批记录",
  blocked: "当前账号无审批权限",
};

/** 风险方向配色：高=红 · 中=黄 · 低=蓝 · 未知=中性灰 */
const RISK_TIER_VISUALS: Record<ConfidenceSignal, string> = {
  0: "border-border bg-muted/40 text-content-text-muted",
  1: "border-accent-blue/30 bg-accent-blue-light/40 text-accent-blue",
  2: "border-accent-yellow/30 bg-accent-yellow-light/40 text-accent-yellow",
  3: "border-accent-red/30 bg-accent-red-light/40 text-accent-red",
};

const RECEIPT_VISUALS: Record<
  ApprovalReceiptState,
  { icon: LucideIcon; chip: string; text: string }
> = {
  approve: {
    icon: Check,
    chip: "bg-accent-green-light text-accent-green",
    text: "text-accent-green",
  },
  reject: {
    icon: X,
    chip: "bg-accent-red-light text-accent-red",
    text: "text-accent-red",
  },
  changes_requested: {
    icon: MessageSquare,
    chip: "bg-accent-yellow-light text-accent-yellow",
    text: "text-accent-yellow",
  },
  neutral: {
    icon: Minus,
    chip: "bg-muted text-content-text-muted",
    text: "text-content-text-secondary",
  },
};

const ACTION_DEFAULT_VARIANT: Record<
  ApprovalDecision,
  NonNullable<ApprovalActionConfig["variant"]>
> = {
  approve: "default",
  reject: "destructive",
  request_changes: "outline",
};

const ACTION_ICON: Record<ApprovalDecision, LucideIcon> = {
  approve: Check,
  reject: X,
  request_changes: MessageSquare,
};

/** 默认动作顺序沿用旧卡：拒绝在左、批准在右；dismiss 始终最先渲染 */
const DEFAULT_ACTIONS: ApprovalActionConfig[] = [
  { value: "reject" },
  { value: "approve" },
];

function statusToReceipt(status: ApprovalStatus): ApprovalReceiptState | null {
  if (status === "pending") return null;
  if (status === "approved") return "approve";
  if (status === "rejected") return "reject";
  if (status === "changes_requested") return "changes_requested";
  return "neutral";
}

function decisionToReceipt(decision: ApprovalDecision): ApprovalReceiptState {
  if (decision === "approve") return "approve";
  if (decision === "reject") return "reject";
  return "changes_requested";
}

function toDate(value: Date | number | string | null | undefined): Date | null {
  if (value === null || value === undefined) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function SignalMeter({ level }: { level: ConfidenceSignal }) {
  return (
    <span aria-hidden="true" className="flex items-center gap-0.5">
      {([1, 2, 3, 4] as const).map((cell) => (
        <span
          key={cell}
          className={cn(
            "h-1 w-2 rounded-xs",
            cell <= level ? "bg-current" : "bg-current/20",
          )}
        />
      ))}
    </span>
  );
}

function ApprovalAudit({
  entries,
  labels,
}: {
  entries: ApprovalAuditEntry[];
  labels: ApprovalCardLabels;
}) {
  if (entries.length === 0) return null;
  return (
    <details
      data-slot="approval-audit"
      className="group rounded-md border border-border/60 bg-muted/20 px-2 py-1.5 text-xs"
    >
      <summary className="flex cursor-pointer list-none items-center gap-1 font-medium text-content-text-secondary outline-none select-none focus-visible:ring-2 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
        <ChevronRight
          aria-hidden="true"
          className="size-3 shrink-0 transition-transform group-open:rotate-90 rtl:-scale-x-100"
        />
        {labels.auditTitle}
        <span className="font-mono text-2xs text-content-text-muted tabular-nums">
          ({entries.length})
        </span>
      </summary>
      <ul className="m-0 mt-1.5 flex list-none flex-col gap-1 p-0">
        {entries.map((entry) => (
          <li
            key={entry.id}
            data-slot="approval-audit-entry"
            className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 gap-y-0.5 text-2xs text-content-text-muted"
          >
            {entry.actor ? (
              <span className="font-medium text-content-text-secondary">
                {entry.actor}
              </span>
            ) : null}
            {entry.role ? (
              <span className="rounded-sm bg-muted px-1 text-content-text-muted">
                {entry.role}
              </span>
            ) : null}
            <span className="text-content-text-secondary">{entry.action}</span>
            {entry.at ? (
              <span className="font-mono tabular-nums">{entry.at}</span>
            ) : null}
            {entry.note ? (
              <span className="min-w-0 basis-full break-words text-content-text-muted">
                {entry.note}
              </span>
            ) : null}
          </li>
        ))}
      </ul>
    </details>
  );
}

export interface ApprovalCardProps {
  /** 请求标题（做什么） */
  title: string;
  /** 请求者（AI 成员名 / 头像等任意节点） */
  requester?: ReactNode;
  /** 风险档四档（复用 ConfidenceSignal 枚举，按风险方向渲染） */
  riskSignal?: ConfidenceSignal | null;
  /** 风险档文案覆写 */
  riskLabel?: ReactNode;
  /** AI 附注 / 风险说明 */
  riskNote?: ReactNode;
  /** 行动预览区（会做什么：命令 / 文件 / 差异摘要） */
  preview?: ReactNode;
  /** AI 链路进行中：显示暂停语境提示 + aria-busy */
  busy?: boolean;
  disabled?: boolean;
  /** 受控状态；提供时优先于 resolved */
  status?: ApprovalStatus;
  /** 声明式动作；默认 [reject, approve]（保持旧卡视觉顺序） */
  actions?: ApprovalActionConfig[];
  /** 裁决回调；返回 Promise 时等待落定再进确认态，reject 回滚待决 */
  onResolve?: (
    decision: ApprovalDecision,
    detail?: ApprovalResolveDetail,
  ) => void | Promise<void>;
  onDismiss?: () => void;
  /** 旧受控终态；undefined=非受控；null=待决；状态值=受控已决 */
  resolved?: ApprovalResolvedState | null;
  resolvedLabel?: ReactNode;
  /** 受控终态完成时间；不传不伪造 */
  resolvedAt?: Date | number | string | null;
  /** 终态时间格式化；缺省 toLocaleTimeString */
  formatResolvedAt?: (date: Date) => ReactNode;
  /** 需要哪个角色审批（纯展示；鉴权由消费方完成） */
  requiredRole?: ReactNode;
  /** 无权限 / 阻塞原因（纯展示） */
  blockedReason?: ReactNode;
  /** 审批意见输入；提供或任一动作 requiresComment 时渲染 */
  comment?: ApprovalCommentConfig;
  /** 审计记录；缺省不渲染 */
  audit?: ApprovalAuditEntry[];
  /** 默认 true */
  showAudit?: boolean;
  labels?: Partial<ApprovalCardLabels>;
  className?: string;
}

type InternalPhase = "pending" | "submitting" | "confirm" | "done";

/**
 * ApprovalCard —— 审批操作统一件：风险档 + 行动预览 + 声明式决策 + 决后收场。
 *
 * 状态机归数据层：`status` 受控，组件只发 `decision`。`request_changes` 需显式
 * 加入 `actions`；`dismiss` 仍走 `onDismiss`。角色 / 权限只展示不鉴权；意见与
 * 审计均为可选增强，旧 API 行为保持不变。
 */
export function ApprovalCard({
  title,
  requester,
  riskSignal,
  riskLabel,
  riskNote,
  preview,
  busy = false,
  disabled = false,
  status,
  actions,
  onResolve,
  onDismiss,
  resolved,
  resolvedLabel,
  resolvedAt,
  formatResolvedAt,
  requiredRole,
  blockedReason,
  comment,
  audit,
  showAudit = true,
  labels,
  className,
}: ApprovalCardProps) {
  const text: ApprovalCardLabels = {
    ...APPROVAL_CARD_DEFAULT_LABELS,
    ...labels,
  };
  const tier = normalizeConfidenceSignal(riskSignal ?? 0);
  const tierLabel =
    riskLabel ??
    [text.riskUnknown, text.riskLow, text.riskMedium, text.riskHigh][tier];

  const resolvedActions = actions ?? DEFAULT_ACTIONS;
  const needsComment =
    !!comment ||
    resolvedActions.some((action) => action.requiresComment) ||
    (comment?.requiredFor?.length ?? 0) > 0;
  const requiredFor: ApprovalDecision[] =
    comment?.requiredFor ??
    resolvedActions
      .filter((action) => action.requiresComment)
      .map((action) => action.value);
  const commentLabel = comment?.label ?? text.commentLabel;
  const commentPlaceholder = comment?.placeholder ?? text.commentPlaceholder;
  const commentId = useId();
  const commentErrorId = `${commentId}-error`;
  const commentRef = useRef<HTMLTextAreaElement | null>(null);
  const [innerComment, setInnerComment] = useState(comment?.defaultValue ?? "");
  const [commentError, setCommentError] = useState(false);
  const commentValue = comment?.value ?? innerComment;
  const commentDisabled = comment?.disabled ?? false;

  const controlledStatus = status !== undefined;
  const legacyControlled = !controlledStatus && resolved !== undefined;
  const controlled = controlledStatus || legacyControlled;

  const [phase, setPhase] = useState<InternalPhase>("pending");
  const [decided, setDecided] = useState<ApprovalDecision | null>(null);
  const [decidedAt, setDecidedAt] = useState<Date | null>(null);
  const confirmTimer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (confirmTimer.current !== null) {
        window.clearTimeout(confirmTimer.current);
      }
    },
    [],
  );

  const statusValue: ApprovalStatus = controlledStatus
    ? status
    : legacyControlled
      ? resolved === null
        ? "pending"
        : resolved === "approve"
          ? "approved"
          : resolved === "reject"
            ? "rejected"
            : "cancelled"
      : phase === "done" && decided
        ? approvalStatusFromDecision(decided)
        : "pending";

  const receipt: ApprovalReceiptState | null = controlledStatus
    ? statusToReceipt(status)
    : legacyControlled
      ? (resolved ?? null)
      : phase === "done" && decided
        ? decisionToReceipt(decided)
        : null;

  const pending = controlled
    ? statusValue === "pending"
    : phase === "pending";

  const setComment = (value: string) => {
    if (comment?.value === undefined) setInnerComment(value);
    comment?.onValueChange?.(value);
    if (commentError && value.trim()) setCommentError(false);
  };

  const validateComment = (decision: ApprovalDecision): boolean => {
    if (!needsComment || !requiredFor.includes(decision)) return true;
    if (commentValue.trim().length > 0) return true;
    setCommentError(true);
    commentRef.current?.focus();
    return false;
  };

  const runDecision = (decision: ApprovalDecision) => {
    if (disabled || !pending || phase === "submitting") return;
    if (!validateComment(decision)) return;
    const detail: ApprovalResolveDetail = {
      comment: commentValue.trim() || undefined,
    };
    // 旧 API 只有单参回调；没有意见槽时保持一参调用，避免旧断言 / 旧消费方形参错位。
    const invokeResolve = () =>
      needsComment
        ? onResolve?.(decision, detail)
        : onResolve?.(decision);
    if (controlled) {
      void invokeResolve();
      return;
    }
    if (phase !== "pending") return;
    const finish = () => {
      setDecided(decision);
      setDecidedAt(new Date());
      setPhase("confirm");
      confirmTimer.current = window.setTimeout(
        () => setPhase("done"),
        CONFIRM_MS,
      );
    };
    const result = invokeResolve();
    if (result && typeof (result as Promise<void>).then === "function") {
      setPhase("submitting");
      void (result as Promise<void>).then(finish, () => setPhase("pending"));
    } else {
      finish();
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    if (!pending) return;
    const target = event.target as HTMLElement | null;
    if (
      target &&
      (target.isContentEditable ||
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT")
    ) {
      return;
    }
    const findAction = (value: ApprovalDecision) =>
      resolvedActions.find(
        (action) => action.value === value && !action.disabled,
      );
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      const approve = findAction("approve");
      if (!approve) return;
      event.preventDefault();
      runDecision("approve");
    } else if (event.key === "Escape") {
      const reject = findAction("reject");
      if (!reject) return;
      event.preventDefault();
      event.stopPropagation();
      runDecision("reject");
    }
  };

  const formatReceiptTime = (date: Date): ReactNode => {
    if (formatResolvedAt) return formatResolvedAt(date);
    return date.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const receiptDate = controlledStatus
    ? toDate(resolvedAt)
    : legacyControlled
      ? null
      : (decidedAt ?? null);

  const receiptLabel = (() => {
    if (resolvedLabel !== undefined) return resolvedLabel;
    if (receipt === "approve") return text.receiptApprove;
    if (receipt === "reject") return text.receiptReject;
    if (receipt === "changes_requested") return text.receiptChangesRequested;
    if (statusValue === "cancelled") return text.receiptCancelled;
    if (statusValue === "expired") return text.receiptExpired;
    return text.receiptNeutral;
  })();

  if (receipt !== null) {
    const visual = RECEIPT_VISUALS[receipt];
    const Icon = visual.icon;
    return (
      <div className="flex min-w-0 flex-col gap-1.5">
        <div
          data-slot="approval-card"
          data-approval-card=""
          data-approval-state={receipt}
          data-approval-status={statusValue}
          data-risk-tier={tier}
          aria-live="polite"
          className={cn(
            "flex items-center gap-2 rounded-md border border-border/60 bg-card px-2.5 py-1.5 text-xs",
            className,
          )}
        >
          <span
            aria-hidden="true"
            className={cn(
              "flex size-5 shrink-0 items-center justify-center rounded-full",
              visual.chip,
            )}
          >
            <Icon className="size-3" />
          </span>
          <span className={cn("shrink-0 font-medium", visual.text)}>
            {receiptLabel}
          </span>
          {receiptDate ? (
            <span className="shrink-0 font-mono text-xs text-content-text-muted">
              {formatReceiptTime(receiptDate)}
            </span>
          ) : null}
          {riskSignal !== null && riskSignal !== undefined ? (
            <span
              data-risk-pill=""
              className={cn(
                "inline-flex shrink-0 items-center gap-1 rounded-full border px-1.5 py-0.5 text-xs font-medium",
                RISK_TIER_VISUALS[tier],
              )}
            >
              <SignalMeter level={tier} />
              {tierLabel}
            </span>
          ) : null}
          <span className="min-w-0 truncate text-content-text-muted">
            {title}
          </span>
        </div>
        {showAudit && audit ? (
          <ApprovalAudit entries={audit} labels={text} />
        ) : null}
      </div>
    );
  }

  const actionBlocked = disabled || phase === "submitting";

  return (
    <Card
      role="group"
      aria-label={title}
      aria-busy={busy || phase === "submitting" || undefined}
      data-slot="approval-card"
      data-approval-card=""
      data-approval-state={controlled ? statusValue : phase}
      data-approval-status={statusValue}
      data-risk-tier={tier}
      onKeyDown={handleKeyDown}
      className={cn("relative gap-0 py-0", className)}
    >
      <span
        aria-hidden="true"
        className="absolute inset-y-0 start-0 w-0.5 bg-accent-yellow"
      />

      <div className="flex flex-col gap-1.5 py-2 pe-2.5 ps-3.5 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            data-risk-pill=""
            className={cn(
              "inline-flex shrink-0 items-center gap-1 rounded-full border px-1.5 py-0.5 text-xs font-medium",
              RISK_TIER_VISUALS[tier],
            )}
          >
            <SignalMeter level={tier} />
            {tierLabel}
          </span>
          {requester ? (
            <span className="min-w-0 truncate text-xs text-content-text-muted">
              {requester}
            </span>
          ) : null}
          {requiredRole ? (
            <span
              data-slot="approval-role"
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-muted px-1.5 py-0.5 text-2xs text-content-text-muted"
            >
              <ShieldCheck aria-hidden="true" className="size-3" />
              {requiredRole}
            </span>
          ) : null}
          {busy ? (
            <span className="ms-auto inline-flex shrink-0 items-center gap-1 text-xs text-accent-yellow">
              <PauseCircle aria-hidden="true" className="size-3" />
              {text.busyNote}
            </span>
          ) : null}
        </div>

        <p className="font-medium break-words text-content-text">{title}</p>

        {preview ? (
          <div className="rounded-sm bg-muted/40 px-2 py-1.5 text-xs break-words text-content-text-secondary">
            {preview}
          </div>
        ) : null}

        {riskNote ? (
          <div className="flex flex-wrap items-center gap-1 text-xs text-content-text-muted">
            {riskNote}
          </div>
        ) : null}

        {blockedReason ? (
          <div
            data-slot="approval-blocked"
            className="flex items-start gap-1 rounded-sm bg-accent-yellow-light/50 px-2 py-1 text-xs text-accent-yellow"
          >
            <ShieldCheck aria-hidden="true" className="mt-0.5 size-3 shrink-0" />
            <span className="min-w-0 break-words">
              {blockedReason ?? text.blocked}
            </span>
          </div>
        ) : null}

        {needsComment ? (
          <div className="flex flex-col gap-1">
            <Label
              htmlFor={commentId}
              className="text-xs text-content-text-secondary"
            >
              {commentLabel}
            </Label>
            <Textarea
              id={commentId}
              ref={commentRef}
              value={commentValue}
              onChange={(event) => setComment(event.target.value)}
              placeholder={commentPlaceholder}
              disabled={commentDisabled || actionBlocked}
              aria-invalid={commentError || undefined}
              aria-describedby={commentError ? commentErrorId : undefined}
              aria-required={requiredFor.length > 0 || undefined}
              className="min-h-14 text-xs"
            />
            {commentError ? (
              <p
                id={commentErrorId}
                role="alert"
                className="m-0 text-2xs text-accent-red"
              >
                {text.commentRequired}
              </p>
            ) : null}
          </div>
        ) : null}

        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 border-t border-border/40 pt-2">
          <span
            aria-hidden="true"
            className="me-auto inline-flex flex-wrap items-center gap-1 text-xs text-content-text-muted"
          >
            {resolvedActions.some((action) => action.value === "approve") ? (
              <>
                <Kbd>Ctrl</Kbd>
                <Kbd>↵</Kbd>
                <span>{text.approve}</span>
              </>
            ) : null}
            {resolvedActions.some((action) => action.value === "reject") ? (
              <>
                <Kbd className="ms-1">Esc</Kbd>
                <span>{text.reject}</span>
              </>
            ) : null}
          </span>
          {onDismiss ? (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              disabled={actionBlocked}
              onClick={onDismiss}
              data-ai-action="approval-card.dismiss"
            >
              {text.dismiss}
            </Button>
          ) : null}
          {resolvedActions.map((action) => {
            const Icon = ACTION_ICON[action.value];
            const label =
              action.label ??
              (action.value === "approve"
                ? text.approve
                : action.value === "reject"
                  ? text.reject
                  : text.requestChanges);
            return (
              <Button
                key={action.value}
                type="button"
                variant={action.variant ?? ACTION_DEFAULT_VARIANT[action.value]}
                size="xs"
                disabled={actionBlocked || action.disabled}
                title={action.disabledReason}
                onClick={() => runDecision(action.value)}
                data-ai-action={`approval-card.${action.value}`}
              >
                <Icon aria-hidden="true" />
                {label}
              </Button>
            );
          })}
        </div>

        {showAudit && audit ? (
          <ApprovalAudit entries={audit} labels={text} />
        ) : null}
      </div>

      {phase === "confirm" && decided !== null ? (
        <div
          role="status"
          data-approval-confirm={decided}
          className={cn(
            "absolute inset-0 z-overlay flex flex-col items-center justify-center gap-2 rounded-xl bg-background/85 backdrop-blur-sm",
            "motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-95",
            decided === "approve"
              ? "text-accent-green"
              : decided === "reject"
                ? "text-accent-red"
                : "text-accent-yellow",
          )}
        >
          <span
            aria-hidden="true"
            className={cn(
              "flex size-9 items-center justify-center rounded-full shadow-xs",
              decided === "approve"
                ? "bg-accent-green-light text-accent-green"
                : decided === "reject"
                  ? "bg-accent-red-light text-accent-red"
                  : "bg-accent-yellow-light text-accent-yellow",
            )}
          >
            {decided === "approve" ? (
              <Check className="size-5" />
            ) : decided === "reject" ? (
              <X className="size-5" />
            ) : (
              <MessageSquare className="size-5" />
            )}
          </span>
          <span className="font-semibold">
            {decided === "approve"
              ? text.confirmApprove
              : decided === "reject"
                ? text.confirmReject
                : text.confirmRequestChanges}
          </span>
        </div>
      ) : null}
    </Card>
  );
}

/* ───────────────────────────── ApprovalGates ───────────────────────────── */

export type ApprovalGateKind = "tool" | "file" | "agent" | "message";

export interface ApprovalGate {
  id: string;
  kind: ApprovalGateKind;
  title: string;
  requester?: ReactNode;
  riskSignal?: ConfidenceSignal | null;
  riskLabel?: ReactNode;
  riskNote?: ReactNode;
  preview?: ReactNode;
  /** kind 对应的主体：tool 参数 / 文件 diff / agent 计划 / 消息草稿 */
  payload?: unknown;
  busy?: boolean;
  disabled?: boolean;
  /** 旧受控终态 */
  resolved?: ApprovalResolvedState | null;
  resolvedLabel?: ReactNode;
  /** 新受控状态（优先于 resolved） */
  status?: ApprovalStatus;
  /** 声明式动作（透传 ApprovalCard） */
  actions?: ApprovalActionConfig[];
  /** 审批角色 / 权限展示 */
  requiredRole?: ReactNode;
  blockedReason?: ReactNode;
  /** 审批意见配置 */
  comment?: ApprovalCommentConfig;
  /** 审计记录 */
  audit?: ApprovalAuditEntry[];
  resolvedAt?: Date | number | string | null;
  formatResolvedAt?: (date: Date) => ReactNode;
}

export interface ApprovalGatesLabels {
  region: string;
  kindTool: string;
  kindFile: string;
  kindAgent: string;
  kindMessage: string;
  more: (count: number) => string;
  showAll: string;
  empty: string;
}

export const APPROVAL_GATES_DEFAULT_LABELS: ApprovalGatesLabels = {
  region: "待审批事项",
  kindTool: "工具调用",
  kindFile: "文件变更",
  kindAgent: "Agent 委派",
  kindMessage: "消息发送",
  more: (count) => `还有 ${count} 项待审批`,
  showAll: "展开全部",
  empty: "没有待审批事项",
};

const KIND_VISUAL = {
  tool: { icon: Wrench, className: "text-accent-blue" },
  file: { icon: FileText, className: "text-accent-orange" },
  agent: { icon: Bot, className: "text-accent-purple" },
  message: { icon: MessageSquare, className: "text-accent-green" },
} as const;

function payloadPreview(payload: unknown): ReactNode {
  if (payload === undefined || payload === null) return null;
  if (typeof payload === "string") {
    return (
      <pre className="max-h-40 overflow-auto overscroll-contain rounded-md bg-content-bg-secondary p-2 font-mono text-2xs break-words whitespace-pre-wrap text-content-text-secondary">
        {payload}
      </pre>
    );
  }
  try {
    return (
      <pre className="max-h-40 overflow-auto overscroll-contain rounded-md bg-content-bg-secondary p-2 font-mono text-2xs break-words whitespace-pre-wrap text-content-text-secondary">
        {JSON.stringify(payload, null, 2)}
      </pre>
    );
  } catch {
    return (
      <span className="text-2xs text-content-text-muted">
        {String(payload)}
      </span>
    );
  }
}

export interface ApprovalGatesProps
  extends Omit<ComponentProps<"section">, "children"> {
  gates: ApprovalGate[];
  onDecide: (
    id: string,
    decision: ApprovalDecision,
    gate: ApprovalGate,
    detail?: ApprovalResolveDetail,
  ) => void | Promise<void>;
  onDismiss?: (id: string, gate: ApprovalGate) => void;
  /** 收起态最多显示的完整卡数；默认 3 */
  maxVisible?: number;
  /** kind 预览渲染器；缺省渲染 payload */
  renderPreview?: (gate: ApprovalGate) => ReactNode;
  labels?: Partial<ApprovalGatesLabels>;
}

/**
 * ApprovalGates —— 多道审批门的堆叠容器：组合 ApprovalCard，不重写一张卡。
 * gate 是独立审批请求，不是步骤；本件只负责排队、折叠、kind 徽标与 payload 预览。
 */
export function ApprovalGates({
  gates,
  onDecide,
  onDismiss,
  maxVisible = 3,
  renderPreview,
  labels,
  className,
  ...props
}: ApprovalGatesProps) {
  const text: ApprovalGatesLabels = {
    ...APPROVAL_GATES_DEFAULT_LABELS,
    ...labels,
    more: labels?.more ?? APPROVAL_GATES_DEFAULT_LABELS.more,
  };
  const [expanded, setExpanded] = useState(false);
  const visibleCount = expanded
    ? gates.length
    : Math.min(Math.max(maxVisible, 1), gates.length);
  const visible = gates.slice(0, visibleCount);
  const hidden = gates.length - visibleCount;
  const kindLabel: Record<ApprovalGateKind, string> = {
    tool: text.kindTool,
    file: text.kindFile,
    agent: text.kindAgent,
    message: text.kindMessage,
  };

  if (gates.length === 0) {
    return (
      <section
        aria-label={text.region}
        data-slot="approval-gates"
        data-ai-component="approval.gates"
        className={cn(
          "rounded-lg border border-content-border bg-content-bg-secondary px-3 py-2 text-xs text-content-text-muted",
          className,
        )}
        {...props}
      >
        {text.empty}
      </section>
    );
  }

  return (
    <section
      aria-label={text.region}
      data-slot="approval-gates"
      data-ai-component="approval.gates"
      className={cn("space-y-2", className)}
      {...props}
    >
      {visible.map((gate) => {
        const visual = KIND_VISUAL[gate.kind];
        const Icon = visual.icon;
        const badge = (
          <span className="inline-flex items-center gap-1 text-2xs text-content-text-muted">
            <Icon aria-hidden="true" className={cn("size-3", visual.className)} />
            {kindLabel[gate.kind]}
          </span>
        );
        return (
          <div key={gate.id} data-gate-kind={gate.kind} data-gate-status={gate.status}>
            <ApprovalCard
              title={gate.title}
              requester={
                gate.requester ? (
                  <span className="inline-flex items-center gap-2">
                    {badge}
                    {gate.requester}
                  </span>
                ) : (
                  badge
                )
              }
              riskSignal={gate.riskSignal}
              riskLabel={gate.riskLabel}
              riskNote={gate.riskNote}
              preview={
                gate.preview ??
                renderPreview?.(gate) ??
                payloadPreview(gate.payload)
              }
              busy={gate.busy}
              disabled={gate.disabled}
              status={gate.status}
              actions={gate.actions}
              resolved={gate.resolved}
              resolvedLabel={gate.resolvedLabel}
              resolvedAt={gate.resolvedAt}
              formatResolvedAt={gate.formatResolvedAt}
              requiredRole={gate.requiredRole}
              blockedReason={gate.blockedReason}
              comment={gate.comment}
              audit={gate.audit}
              onResolve={(decision, detail) =>
                detail?.comment
                  ? onDecide(gate.id, decision, gate, detail)
                  : onDecide(gate.id, decision, gate)
              }
              onDismiss={
                onDismiss ? () => onDismiss(gate.id, gate) : undefined
              }
            />
          </div>
        );
      })}

      {hidden > 0 ? (
        <Button
          type="button"
          variant="ghost"
          size="xs"
          className="w-full justify-center text-content-text-muted"
          onClick={() => setExpanded(true)}
        >
          {text.more(hidden)} · {text.showAll}
        </Button>
      ) : null}
    </section>
  );
}
