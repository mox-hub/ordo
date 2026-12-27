import { ConfidenceBar } from '@/shared/components/confidence-bar';
import { readCriteriaProbability } from '@/modules/acceptance/api/acceptance-probability-api';
import { OAiVerdictBadge } from '@/components/aui/o-ai-verdict-badge';
import { useJudgeAcceptanceProbability } from '@/modules/acceptance/hooks/use-acceptance-probability';
import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ApiClientError } from '@/shared/types/api';
import { Facts } from '@/shared/layout/affectui/inbox';
import { RunStats } from '@/shared/layout/affectui/run-detail';
import { IconButton } from '@/components/aui/icon-button';
import '@/shared/layout/affectui/agent-run-detail.css';
import '@/shared/layout/affectui/inbox.css';
import './acceptance.css';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  CheckCircle2,
  XCircle,
  Circle,
  Ban,
  Clock,
  AlertTriangle,
  ShieldCheck,
  Sparkles,
  ArrowLeft,
  ArrowUpRight,
  ThumbsUp,
  ThumbsDown,
  Trash2,
  Plus,
  FileCode,
  FileText,
  GitPullRequest,
  Package,
  Link2,
  DollarSign,
  Coins,
  Flag,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/aui/badge';
import { TextArea } from '@/components/aui/text-area';
import { Button } from '@/components/aui/button';
import { EmptyState } from '@/shared/components/empty-state';
import { TextField } from '@/components/aui/text-field';
import { SegmentedControl } from '@/components/aui/segmented-control';
import { Skeleton } from '@/components/aui/skeleton';
import { Dialog } from '@/components/aui/dialog';
import { toast } from '@/components/aui/toaster';
import { useConfirm } from '@/shared/confirm/use-confirm';
import { FavoriteToggle } from '@/shared/components/favorite-toggle';
import { SubscribeButton } from '@/shared/subscription/subscribe-button';
import {
  useAcceptanceDetail,
  useAudit,
  useApplySuggestions,
  useUpdateCriterion,
  useAddCriterion,
  useDeleteCriterion,
  useAcceptCompletion,
  useRejectCompletion,
  useWaiveCompletion,
  useChecklists,
} from '../hooks/use-acceptance';
import { Select } from '@/components/aui/select';
import { AuditReportPanel } from '../components/audit-report-panel';
import {
  extractFailures,
  isActiveAcceptance,
  type AcceptanceFailure,
  type AcceptanceStatus,
  type CompletionType,
  type CriterionStatus,
} from '../api/acceptance-api';
import {
  hasInsufficientEvidence,
  hasStaleEvidenceOnly,
  hasCurrentEvidence,
  isStaleEvidence,
} from '../lib/evidence';

const AI_PAGE = 'acceptance.acceptance-detail';

const STATUS_TONE: Record<AcceptanceStatus, string> = {
  draft: 'text-muted-foreground border-border',
  pending: 'text-muted-foreground border-border',
  in_review: 'text-accent-blue border-accent-blue/40',
  passed: 'text-accent-green border-accent-green/40',
  failed: 'text-accent-red border-accent-red/40',
  waived: 'text-muted-foreground border-border',
};

/** AI 判定类型值 → 契约类型枚举键（completion_type 场景四态与规则同枚举） */
const COMPLETION_TYPE_I18N = {
  pr: 'pr',
  test_report: 'test_report',
  document: 'document',
  artifact: 'artifact',
} as const;

const TYPE_ICON: Record<CompletionType, typeof GitPullRequest> = {
  pr: GitPullRequest,
  test_report: FileCode,
  document: FileText,
  artifact: Package,
};

const CRITERION_ICON: Record<CriterionStatus, typeof Circle> = {
  pending: Circle,
  passed: CheckCircle2,
  failed: XCircle,
  blocked: Ban,
};

const CRITERION_TONE: Record<CriterionStatus, string> = {
  pending: 'text-muted-foreground',
  passed: 'text-accent-green',
  failed: 'text-accent-red',
  blocked: 'text-accent-yellow',
};

/** 判定循环：待判定 → 已通过 → 未通过 → 待判定 */
function nextCriterionStatus(s: CriterionStatus): CriterionStatus {
  if (s === 'pending' || s === 'blocked') return 'passed';
  if (s === 'passed') return 'failed';
  return 'pending';
}

/** 页面级骨架 / 空态容器（PageShell 守卫态替代：自管滚动骨架同构） */
function DetailGuard({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="ui-ard ordo-acceptance-reader"
      data-ai-page={AI_PAGE}
      data-ai-component={`${AI_PAGE}.shell`}
      data-ai-role="page"
    >
      {children}
    </div>
  );
}

export function AcceptanceDetailPage() {
  const { id } = useParams<{ id: string }>();
  return <AcceptanceReader key={id} id={id || ''} />;
}

export function AcceptanceReader({ id, embedded = false }: { id: string; embedded?: boolean }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const submitting = useRef(false);
  const { t } = useTranslation();
  const confirmAction = useConfirm();

  // JEV 覆盖复核提示（扩展批三，advisory）：跑审计响应附带，落库报告不含——
  // 刷新后消失是有意行为（每次审计重判，快照不固化 AI 意见）
  const [aiCoverageHints, setAiCoverageHints] = useState<Record<
    string,
    { covered: number; confidence: number | null }
  > | null>(null);

  const { data: acceptance, isLoading, isError, refetch } = useAcceptanceDetail(id);
  const probability = useJudgeAcceptanceProbability(acceptance?.id);
  const auditMutation = useAudit(id!);
  const applySuggestionsMutation = useApplySuggestions(id!);
  const { data: checklists = [] } = useChecklists();
  const systemChecklists = checklists.filter((c) => c.isSystem);
  const teamChecklists = checklists.filter((c) => !c.isSystem);
  // 'auto' = 按项目类型与技术栈自动匹配；否则显式指定清单
  const [auditChecklistId, setAuditChecklistId] = useState<string>('auto');
  const updateCriterion = useUpdateCriterion();
  const addCriterion = useAddCriterion();
  const deleteCriterion = useDeleteCriterion();
  const acceptCompletion = useAcceptCompletion();
  const rejectCompletion = useRejectCompletion();
  const waiveCompletion = useWaiveCompletion();

  // 交互态：驳回/豁免弹窗、接收失败清单、添加标准行
  const [actionError, setActionError] = useState('');
  const reportError = (err: unknown) => {
    const message =
      err instanceof ApiClientError && err.status === 403
        ? t('flat.accDeny')
        : err instanceof Error
          ? err.message
          : t('flat.accFailed');
    setActionError(message);
    toast.error(message);
  };
  const [showRejectDialog, setShowRejectDialog] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [showWaiveDialog, setShowWaiveDialog] = useState(false);
  const [waiveReason, setWaiveReason] = useState('');
  const [acceptFailures, setAcceptFailures] = useState<AcceptanceFailure[] | null>(null);
  const [addType, setAddType] = useState<'functional' | 'technical'>('functional');
  const [addContent, setAddContent] = useState('');
  // 主区三段页签（aui SegmentedControl kind="tabs"）
  const [activeTab, setActiveTab] = useState<'criteria' | 'audit' | 'executions'>('criteria');
  // 已展开证据明细的标准（CAP-B-08 回流证据在此展示）
  const [expandedCriteria, setExpandedCriteria] = useState<Set<string>>(new Set());
  const toggleCriterionEvidence = (id: string) =>
    setExpandedCriteria((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  if (isLoading) {
    return (
      <DetailGuard>
        <div className="mx-auto w-full max-w-5xl space-y-4 p-6">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-48" />
          <Skeleton className="h-32" />
        </div>
      </DetailGuard>
    );
  }

  if (!acceptance || isError) {
    return (
      <DetailGuard>
        <div className="flex min-h-0 flex-1 items-center justify-center text-muted-foreground">
          <p role="alert">{t('acceptanceDetail.notFound')}</p>{' '}
          <Button size="sm" onClick={() => refetch()}>
            {t('common.retry')}
          </Button>
        </div>
      </DetailGuard>
    );
  }

  // 数据直接派生（修复原本地 state 初始化 bug）
  const criteria = acceptance.criteria ?? [];
  const functionalCriteria = criteria.filter((c) => c.criteriaType === 'functional');
  const technicalCriteria = criteria.filter((c) => c.criteriaType === 'technical');
  const passedCount = criteria.filter((c) => c.status === 'passed').length;
  const blockingCount = criteria.filter(
    (c) =>
      (c.severity === 'critical' || c.severity === 'high') &&
      (c.status === 'pending' || c.status === 'failed'),
  ).length;
  const sufficientCount = criteria.filter((c) => hasCurrentEvidence(c) && !hasInsufficientEvidence(c)).length;
  const pendingCount = criteria.length - sufficientCount;
  const checks = acceptance.completionEvidence?.autoChecks;
  const busy = acceptCompletion.isPending || rejectCompletion.isPending || waiveCompletion.isPending;
  const saving =
    busy ||
    updateCriterion.isPending ||
    deleteCriterion.isPending ||
    addCriterion.isPending ||
    auditMutation.isPending ||
    applySuggestionsMutation.isPending;

  const auditReport = acceptance.auditReport ?? null;
  const blockedCount = auditReport?.blockedItems?.length ?? 0;
  const suggestedCount = auditReport?.suggestedItems?.length ?? 0;
  const runAudit = () =>
    auditMutation
      .mutateAsync(auditChecklistId === 'auto' ? undefined : auditChecklistId)
      .then((res) => {
        const hints = (
          res?.result as
            | { aiCoverageHints?: Record<string, { covered: number; confidence: number | null }> }
            | null
            | undefined
        )?.aiCoverageHints;
        setAiCoverageHints(hints && Object.keys(hints).length > 0 ? hints : null);
      })
      .catch(reportError);

  const TypeIcon = TYPE_ICON[acceptance.completionType];
  const canReview = acceptance.status === 'in_review' || acceptance.status === 'pending';
  const active = isActiveAcceptance(acceptance);

  // ── 闭环动作 ─────────────────────────────────────────────
  const handleToggleCriterion = (criterionId: string, current: CriterionStatus) => {
    if (!id) return;
    updateCriterion.mutate(
      {
        criteriaId: criterionId,
        acceptanceId: id,
        data: { status: nextCriterionStatus(current) },
      },
      {
        onError: reportError,
        onSuccess: () => {
          setAcceptFailures(null);
          setActionError('');
        },
      },
    );
  };

  const handleDeleteCriterion = async (criterion: string) => {
    if (!id) return;
    const ok = await confirmAction({ title: t('acceptanceDetail.criteria.deleteConfirm') });
    if (!ok) return;
    deleteCriterion.mutate({ criteriaId: criterion, acceptanceId: id }, { onError: reportError });
  };

  const handleAddCriterion = () => {
    if (saving || !id || !addContent.trim()) return;
    addCriterion.mutate(
      { acceptanceId: id, dto: { criteriaType: addType, content: addContent.trim() } },
      {
        onSuccess: () => {
          setAddContent('');
          setActionError('');
        },
        onError: reportError,
      },
    );
  };

  const handleAccept = async () => {
    if (!id || !acceptance.issueId || saving || submitting.current || acceptance.status !== 'in_review')
      return;
    const ok = await confirmAction({ title: t('acceptanceDetail.actions.approveConfirm') });
    if (!ok) return;
    if (submitting.current) return;
    submitting.current = true;
    setActionError('');
    setAcceptFailures(null);
    try {
      const result = await acceptCompletion.mutateAsync({ id, issueId: acceptance.issueId });
      if (result.status !== 'passed') throw new Error(t('flat.accFailed'));
      toast.success(t('acceptanceDetail.actions.acceptedToast'));
    } catch (err) {
      const failures = extractFailures(err);
      if (failures) setAcceptFailures(failures);
      else reportError(err);
    } finally {
      submitting.current = false;
    }
  };

  const handleReject = async () => {
    if (!id || !acceptance.issueId || !rejectReason.trim()) return;
    if (submitting.current || saving) return;
    submitting.current = true;
    setActionError('');
    try {
      await rejectCompletion.mutateAsync({
        id,
        reason: rejectReason.trim(),
        issueId: acceptance.issueId,
      });
      toast.success(t('acceptanceDetail.actions.rejectedToast'));
      setShowRejectDialog(false);
      setRejectReason('');
    } catch (err) {
      reportError(err);
    } finally {
      submitting.current = false;
    }
  };

  const handleWaive = async () => {
    if (!id || !acceptance.issueId || !waiveReason.trim()) return;
    if (submitting.current || saving) return;
    submitting.current = true;
    setActionError('');
    try {
      await waiveCompletion.mutateAsync({
        id,
        reason: waiveReason.trim(),
        issueId: acceptance.issueId,
      });
      toast.success(t('acceptanceDetail.actions.waivedToast'));
      setShowWaiveDialog(false);
      setWaiveReason('');
    } catch (err) {
      reportError(err);
    } finally {
      submitting.current = false;
    }
  };

  const handleDeleteAcceptance = async () => {
    if (!id) return;
    const ok = await confirmAction({
      title: t('acceptanceDetail.delete.title'),
      description: t('acceptanceDetail.delete.confirm'),
      variant: 'destructive',
    });
    if (!ok) return;
    const { acceptanceApi } = await import('../api/acceptance-api');
    try {
      await acceptanceApi.remove(id);
      if (!embedded) navigate('/app/acceptance');
      await qc.invalidateQueries({ queryKey: ['acceptance', 'list'] });
      qc.invalidateQueries({ queryKey: ['acceptance', 'task', acceptance.issueId] });
      qc.invalidateQueries({ queryKey: ['decisions'] });
    } catch (err) {
      reportError(err);
    }
  };

  const renderCriterionGroup = (title: string, items: typeof criteria, emptyText: string) => (
    <div>
      <div className="mb-2 flex items-center gap-2">
        <h3 className="text-xs font-medium text-muted-foreground">{title}</h3>
        <span className="text-3xs text-muted-foreground">
          {t('acceptanceDetail.criteria.progress', {
            passed: items.filter((c) => c.status === 'passed').length,
            total: items.length,
          })}
        </span>
        {items.length > 0 && (
          <Button
            variant="ghost"
            size="sm"
            className="ml-auto"
            icon={<Sparkles size={13} />}
            title={t('aiJudge.estimateHint')}
            loading={probability.isPending}
            disabled={saving || probability.isPending}
            onClick={() => probability.mutate(items.map((c) => c.id))}
          >
            {t('aiJudge.estimateAction')}
          </Button>
        )}
      </div>
      <div className="space-y-1.5">
        {items.map((c) => {
          const Icon = CRITERION_ICON[c.status] ?? Circle;
          return (
            <div key={c.id} className="group ordo-criterion" data-status={c.status}>
              <div className="flex items-start gap-3 p-3">
                <IconButton
                  size="sm"
                  className="-mt-1"
                  label={t('acceptanceDetail.criteria.toggleHint') + ' · ' + c.content}
                  icon={<Icon size={16} className={CRITERION_TONE[c.status] ?? 'text-muted-foreground'} />}
                  onClick={() => handleToggleCriterion(c.id, c.status)}
                  data-ai-action="acceptance.criterion.toggle"
                  disabled={saving}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm">{c.content}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-3xs text-muted-foreground">
                    <Badge tone="neutral" className="text-3xs py-0">
                      {t(`acceptance.severity.${c.severity}`, c.severity)}
                    </Badge>
                    <span>{t(`acceptance.criterionStatus.${c.status}`, c.status)}</span>
                    {typeof c.revision === 'number' && c.revision > 1 && (
                      <Badge
                        tone="neutral"
                        className="text-3xs py-0"
                        title={c.revisedAt ? new Date(c.revisedAt).toLocaleString() : undefined}
                      >
                        v{c.revision}
                      </Badge>
                    )}
                    {(!c.evidences || !c.evidences.length) && (
                      <Badge tone="warning">{t('flat.accMissing')}</Badge>
                    )}
                    {hasStaleEvidenceOnly(c) && (
                      <Badge tone="warning" icon={<AlertTriangle size={12} />}>
                        {t('acceptanceDetail.criteria.evidenceStale')}
                      </Badge>
                    )}
                    {hasInsufficientEvidence(c) && (
                      <Badge
                        tone="warning"
                        icon={<AlertTriangle size={12} />}
                        title={t('acceptanceDetail.criteria.evidenceInsufficientHint')}
                      >
                        {t('acceptanceDetail.criteria.evidenceInsufficient')}
                      </Badge>
                    )}
                    {(() => {
                      const aiP = readCriteriaProbability(c);
                      return aiP ? <ConfidenceBar value={aiP.probability / 100} /> : null;
                    })()}
                    {c.evidences && c.evidences.length > 0 && (
                      <Button
                        size="sm"
                        variant="ghost"
                        icon={<ShieldCheck size={13} />}
                        aria-expanded={expandedCriteria.has(c.id)}
                        data-ai-action="acceptance.evidence"
                        title={t('acceptanceDetail.evidence.list.toggle')}
                        onClick={() => toggleCriterionEvidence(c.id)}
                      >
                        {t(expandedCriteria.has(c.id) ? 'flat.accHide' : 'flat.accInspect')} ·{' '}
                        {c.evidences.length}
                      </Button>
                    )}
                  </div>
                  {c.evidences && expandedCriteria.has(c.id) && (
                    <ul className="mt-2 space-y-1 border-l border-border pl-2.5">
                      {c.evidences.map((ev) => {
                        const prUrl =
                          typeof ev.metadata?.htmlUrl === 'string' ? ev.metadata.htmlUrl : ev.storageRef;
                        // CAP-A-27：AI 预审证据（advisory）展示置信度，低置信显式标注
                        const aiConfidence =
                          ev.metadata?.advisory === true && typeof ev.metadata?.confidence === 'number'
                            ? ev.metadata.confidence
                            : null;
                        return (
                          <li
                            key={ev.id}
                            className="flex flex-wrap items-center gap-1.5 py-1 text-xs text-muted-foreground"
                          >
                            <Badge tone="neutral" className="text-3xs py-0">
                              {t(`acceptanceDetail.evidenceType.${ev.evidenceType}`, ev.evidenceType)}
                            </Badge>
                            {isStaleEvidence(ev, c) && (
                              <Badge
                                tone="neutral"
                                className="py-0 text-3xs text-muted-foreground"
                                title={t('acceptanceDetail.evidence.list.staleHint', {
                                  revision: c.revision ?? 1,
                                })}
                              >
                                {t('acceptanceDetail.evidence.list.stale')}
                              </Badge>
                            )}
                            <span>{t('flat.accVersion', { n: ev.criteriaRevision ?? 1 })}</span>
                            <span className="w-full whitespace-pre-wrap">
                              {ev.content ?? ev.evidenceType}
                            </span>
                            {aiConfidence !== null && (
                              <span
                                className={cn(
                                  'shrink-0 font-medium',
                                  aiConfidence >= 0.7 ? 'text-accent-blue' : 'text-accent-yellow',
                                )}
                                title={t('acceptanceDetail.evidence.aiPrecheckTitle')}
                              >
                                {`AI ${Math.round(aiConfidence * 100)}%`}
                                {aiConfidence < 0.7
                                  ? ` · ${t('acceptanceDetail.evidence.lowConfidence')}`
                                  : ''}
                              </span>
                            )}
                            {prUrl && /^https?:\/\//.test(prUrl) && (
                              <a
                                href={prUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="shrink-0 text-accent-blue hover:underline"
                              >
                                <Link2 className="size-3" />
                              </a>
                            )}
                            <span className="ml-auto shrink-0">
                              {new Date(ev.createdAt).toLocaleString()}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
                <IconButton
                  icon={<Trash2 size={14} />}
                  size="sm"
                  className="-mt-1"
                  label={t('common.delete') + ' · ' + c.content}
                  disabled={saving}
                  onClick={() => handleDeleteCriterion(c.id)}
                />
              </div>
            </div>
          );
        })}
        {items.length === 0 && <EmptyState title={emptyText} className="min-h-20" />}
      </div>
    </div>
  );

  return (
    <DetailGuard>
      <header className="ordo-acc-header" data-ai-component="acceptance.detail.toolbar">
        <div className="flex min-w-0 items-center gap-2">
          {embedded ? (
            <Button
              variant="ghost"
              size="sm"
              icon={<ArrowUpRight size={15} />}
              onClick={() => navigate('/app/acceptance/' + id)}
              data-ai-action="acceptance.open"
            >
              {t('flat.accReview')}
            </Button>
          ) : (
            <>
              <IconButton
                icon={<ArrowLeft size={16} />}
                label={t('acceptance.title')}
                onClick={() => navigate('/app/acceptance')}
              />
              <span>{t('flat.accDetail')}</span>
              <FavoriteToggle label={acceptance.title || t('acceptance.title')} />
              <SubscribeButton />
            </>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {active && (
            <>
              {acceptance.status === 'in_review' && (
                <Button
                  size="sm"
                  icon={<ThumbsUp size={14} />}
                  onClick={handleAccept}
                  disabled={saving}
                  data-ai-component={AI_PAGE + '.approve'}
                  data-ai-action={AI_PAGE + '.approve.click'}
                >
                  {t('acceptanceDetail.actions.approve')}
                </Button>
              )}
              {canReview && (
                <Button
                  size="sm"
                  variant="secondary"
                  icon={<ThumbsDown size={14} />}
                  disabled={saving}
                  onClick={() => {
                    setActionError('');
                    setShowRejectDialog(true);
                  }}
                  data-ai-component={AI_PAGE + '.reject'}
                  data-ai-action={AI_PAGE + '.reject.click'}
                >
                  {t('acceptanceDetail.actions.reject')}
                </Button>
              )}
              <Button
                size="sm"
                variant="ghost"
                icon={<Ban size={14} />}
                disabled={saving}
                data-ai-action={AI_PAGE + '.waive.click'}
                onClick={() => {
                  setActionError('');
                  setShowWaiveDialog(true);
                }}
              >
                {t('acceptanceDetail.actions.waive')}
              </Button>
            </>
          )}
        </div>
      </header>
      <div className="ui-ard__scroll">
        <div className="ordo-acc-work">
          <div className="ordo-acc-main">
            {actionError && !showRejectDialog && !showWaiveDialog && (
              <p className="mx-6 mt-3 text-sm text-accent-red" role="alert">
                {actionError}
              </p>
            )}
            {/* 接收失败清单（聚合校验逐条展示） */}
            {acceptFailures && (
              <div
                role="alert"
                className="mx-6 mt-3 rounded-lg border border-accent-red/40 bg-accent-red/10 p-3"
              >
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-sm font-medium text-accent-red">
                    <AlertTriangle className="size-4" />
                    {t('acceptanceDetail.actions.blockedTitle')}
                  </span>
                  <IconButton
                    size="sm"
                    label={t('common.close')}
                    icon={<X size={16} />}
                    onClick={() => setAcceptFailures(null)}
                  />
                </div>
                <ul className="mt-2 space-y-1">
                  {acceptFailures.map((f, i) => (
                    <li key={i} className="text-xs text-foreground/80">
                      <span className="mr-1.5 font-mono text-3xs text-muted-foreground">[{f.check}]</span>
                      {f.reason}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="ordo-acc-title">
              <div className="ui-ib-meta">
                <Badge tone="neutral" className={STATUS_TONE[acceptance.status]}>
                  {t(`acceptance.status.${acceptance.status}`)}
                </Badge>
                <span className="flex items-center gap-1">
                  <TypeIcon className="size-3.5" />
                  {t(`acceptance.completionType.${acceptance.completionType}`)}
                </span>
                {(() => {
                  // AI 完成类型对照（CAP-A-27 扩展批，advisory）：仅在不一致时提示，
                  // 规则值照旧生效——人可改判（改 completionType 即走既有编辑入口）
                  const ai = (acceptance.metadata as Record<string, unknown> | null)?.aiCompletionType as
                    { type?: string; confidence?: number | null } | undefined;
                  if (
                    !ai?.type ||
                    ai.type === acceptance.completionType ||
                    !(ai.type in COMPLETION_TYPE_I18N)
                  )
                    return null;
                  return (
                    <OAiVerdictBadge
                      label={t('aiJudge.completionTypeMismatch', {
                        type: t(
                          `acceptance.completionType.${COMPLETION_TYPE_I18N[ai.type as keyof typeof COMPLETION_TYPE_I18N]}`,
                        ),
                      })}
                      confidence={ai.confidence ?? null}
                      advisory={t('aiJudge.advisoryTooltip')}
                      lowConfidence={t('aiJudge.lowConfidence')}
                    />
                  );
                })()}
                {acceptance.issue && (
                  <Link
                    to={`/app/issues/${acceptance.issueId}`}
                    className="flex items-center gap-1 hover:text-foreground hover:underline"
                  >
                    <Link2 className="size-3.5" />
                    {acceptance.issue.title}
                  </Link>
                )}
              </div>
              <h1 className="ui-ib-q">{acceptance.title || t('acceptance.title')}</h1>
              {acceptance.description && <p className="ui-ib-context">{acceptance.description}</p>}
              <RunStats
                stats={[
                  [t('flat.accPassed'), passedCount + ' / ' + criteria.length],
                  [t('flat.accReady'), sufficientCount + ' / ' + criteria.length],
                  [t('flat.accCheck'), checks ? checks.passed + ' / ' + checks.total : null],
                  [t('acceptanceDetail.tabs.executions'), acceptance.executions?.length],
                ]}
              />
              {pendingCount > 0 && active && (
                <p className="ordo-acc-hint">
                  <AlertTriangle size={14} />
                  {t('flat.accGate', { n: pendingCount })}
                </p>
              )}
            </div>
            {/* 审计横幅（与接收红牌规则对齐） */}
            {auditReport && (blockedCount > 0 || suggestedCount > 0) && (
              <div
                className={cn(
                  'mx-6 mt-3 flex items-center gap-3 rounded-lg border p-3',
                  blockedCount > 0
                    ? 'border-accent-red/40 bg-accent-red/10'
                    : 'border-accent-yellow/30 bg-accent-yellow/10',
                )}
              >
                <AlertTriangle
                  className={cn(
                    'size-4 shrink-0',
                    blockedCount > 0 ? 'text-accent-red' : 'text-accent-yellow',
                  )}
                />
                <p className="flex-1 text-sm">
                  {blockedCount > 0
                    ? t('acceptanceDetail.audit.bannerBlocked', { count: blockedCount })
                    : t('acceptanceDetail.audit.bannerWarn', { count: suggestedCount })}
                </p>
              </div>
            )}
            {/* CAP-B-02：审计后标准修订/新增 → 审计结论过期待重审 */}
            {auditReport?.stale && (
              <div className="mx-6 mt-3 flex items-center gap-3 rounded-lg border border-accent-yellow/40 bg-accent-yellow/10 p-3">
                <AlertTriangle className="size-4 shrink-0 text-accent-yellow" />
                <p className="flex-1 text-sm">
                  {t('acceptanceDetail.audit.staleBanner', {
                    count: auditReport.staleCriteriaIds?.length ?? 0,
                  })}
                </p>
                <Button
                  variant="secondary"
                  size="sm"
                  className="shrink-0 text-xs"
                  icon={<Sparkles size={14} />}
                  onClick={runAudit}
                  disabled={auditMutation.isPending}
                >
                  {t('acceptanceDetail.audit.rerun')}
                </Button>
              </div>
            )}
            {/* 接收门禁提示：critical/high 标准未通过 */}
            {blockingCount > 0 && active && (
              <div className="mx-6 mt-3 flex items-center gap-2 rounded-lg border border-border bg-muted/50 p-3 text-xs text-muted-foreground">
                <Flag className="size-3.5 shrink-0" />
                {t('acceptanceDetail.criteria.severityBlocked')}（{blockingCount}）
              </div>
            )}

            {/* Tabs（aui SegmentedControl kind="tabs"：tablist 语义 + 面板受控切换） */}
            <div className="px-6 pb-6 pt-4">
              <SegmentedControl<'criteria' | 'audit' | 'executions'>
                kind="tabs"
                variant="buttons"
                size="sm"
                className="text-xs"
                value={activeTab}
                onChange={setActiveTab}
                options={[
                  {
                    value: 'criteria',
                    controls: 'acceptance-tab-criteria',
                    label: (
                      <>
                        {t('acceptanceDetail.tabs.criteria')}
                        <span className="ml-1.5 rounded-md bg-muted px-1 text-3xs">{criteria.length}</span>
                      </>
                    ),
                  },
                  {
                    value: 'audit',
                    controls: 'acceptance-tab-audit',
                    label: (
                      <>
                        {t('acceptanceDetail.tabs.audit')}
                        {(blockedCount > 0 || suggestedCount > 0) && (
                          <span
                            className={cn(
                              'ml-1.5 rounded-md px-1 text-3xs',
                              blockedCount > 0
                                ? 'bg-accent-red/20 text-accent-red'
                                : 'bg-accent-yellow/20 text-accent-yellow',
                            )}
                          >
                            {blockedCount + suggestedCount}
                          </span>
                        )}
                      </>
                    ),
                  },
                  {
                    value: 'executions',
                    controls: 'acceptance-tab-executions',
                    label: (
                      <>
                        {t('acceptanceDetail.tabs.executions')}
                        <span className="ml-1.5 rounded-md bg-muted px-1 text-3xs">
                          {acceptance.executions?.length ?? 0}
                        </span>
                      </>
                    ),
                  },
                ]}
              />

              {/* 验收标准 */}
              {activeTab === 'criteria' && (
                <div
                  id="acceptance-tab-criteria"
                  role="tabpanel"
                  className="mt-4 space-y-5"
                  data-ai-entity={`acceptance:${id}`}
                >
                  {renderCriterionGroup(
                    t('acceptanceDetail.criteria.functional'),
                    functionalCriteria,
                    t('acceptanceDetail.criteria.emptyFunctional'),
                  )}
                  {renderCriterionGroup(
                    t('acceptanceDetail.criteria.technical'),
                    technicalCriteria,
                    t('acceptanceDetail.criteria.emptyTechnical'),
                  )}

                  {/* 内联添加 */}
                  <div className="ordo-acc-add">
                    <SegmentedControl<'functional' | 'technical'>
                      size="sm"
                      variant="buttons"
                      value={addType}
                      onChange={setAddType}
                      options={[
                        { value: 'functional', label: t('acceptanceDetail.criteria.functional') },
                        { value: 'technical', label: t('acceptanceDetail.criteria.technical') },
                      ]}
                      aria-label={t('acceptanceDetail.criteria.functional')}
                    />
                    <TextField
                      value={addContent}
                      onChange={(e) => setAddContent(e.target.value)}
                      onKeyDown={(e) =>
                        e.key === 'Enter' && !e.nativeEvent.isComposing && handleAddCriterion()
                      }
                      placeholder={t('acceptanceDetail.criteria.addPlaceholder')}
                      disabled={addCriterion.isPending}
                    />
                    <Button
                      variant="secondary"
                      size="sm"
                      className="shrink-0 text-xs"
                      icon={<Plus size={14} />}
                      onClick={handleAddCriterion}
                      disabled={!addContent.trim() || saving}
                    >
                      {t('acceptanceDetail.criteria.add')}
                    </Button>
                  </div>
                </div>
              )}

              {/* 审计报告 */}
              {activeTab === 'audit' && (
                <div
                  id="acceptance-tab-audit"
                  role="tabpanel"
                  className="mt-4 space-y-4"
                  data-ai-entity={`acceptance:${id}`}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-semibold">{t('acceptanceDetail.audit.title')}</h3>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {t('acceptanceDetail.audit.lastRun')}:{' '}
                        {auditReport
                          ? new Date(auditReport.auditDate).toLocaleString()
                          : t('acceptanceDetail.audit.never')}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Select
                        value={auditChecklistId}
                        onChange={(v) => setAuditChecklistId(v)}
                        size="sm"
                        className="w-52"
                        aria-label={t('acceptanceDetail.audit.checklistSelect')}
                        options={[
                          { value: 'auto', label: t('acceptanceDetail.audit.autoChecklist') },
                          ...[...systemChecklists, ...teamChecklists].map((c) => ({
                            value: c.id,
                            label: `${c.name} (${c.checklist?.length ?? 0})`,
                          })),
                        ]}
                      />
                      <Button
                        variant="secondary"
                        size="sm"
                        icon={<Sparkles size={14} />}
                        onClick={runAudit}
                        disabled={auditMutation.isPending}
                      >
                        {auditMutation.isPending
                          ? '…'
                          : auditReport
                            ? t('acceptanceDetail.audit.rerun')
                            : t('acceptanceDetail.audit.run')}
                      </Button>
                    </div>
                  </div>
                  {auditReport ? (
                    <AuditReportPanel
                      report={auditReport}
                      aiCoverageHints={aiCoverageHints}
                      onApplySuggestions={(itemIds) =>
                        applySuggestionsMutation.mutateAsync(itemIds).catch(reportError)
                      }
                      loading={applySuggestionsMutation.isPending}
                    />
                  ) : (
                    <EmptyState
                      icon={ShieldCheck}
                      title={t('acceptanceDetail.audit.empty')}
                      description={t('acceptanceDetail.audit.emptyHint')}
                      action={
                        <Button
                          variant="secondary"
                          size="sm"
                          icon={<Sparkles size={14} />}
                          onClick={runAudit}
                          disabled={auditMutation.isPending}
                        >
                          {t('acceptanceDetail.audit.run')}
                        </Button>
                      }
                    />
                  )}
                </div>
              )}

              {/* 执行历史（字段与服务端返回对齐） */}
              {activeTab === 'executions' && (
                <div id="acceptance-tab-executions" role="tabpanel" className="mt-4">
                  {acceptance.executions && acceptance.executions.length > 0 ? (
                    <>
                      <section className="divide-y divide-border rounded-lg border border-border/60 bg-card p-2">
                        {acceptance.executions.map((e) => (
                          <Link
                            key={e.id}
                            to={'/app/executions?run=' + encodeURIComponent(e.id)}
                            className="flex items-start gap-3 p-3 hover:bg-accent/40"
                          >
                            {e.status === 'completed' ? (
                              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-accent-green" />
                            ) : e.status === 'failed' ? (
                              <XCircle className="mt-0.5 size-4 shrink-0 text-accent-red" />
                            ) : (
                              <Clock className="mt-0.5 size-4 shrink-0 text-accent-blue" />
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <span className="truncate text-xs font-medium">{e.goal || e.id}</span>
                                <span className="text-3xs text-muted-foreground">
                                  {e.createdAt ? new Date(e.createdAt).toLocaleString() : ''}
                                </span>
                                <span className="ml-auto flex items-center gap-2 text-3xs text-muted-foreground">
                                  {typeof e.totalCost === 'number' && e.totalCost > 0 && (
                                    <span className="flex items-center gap-0.5">
                                      <DollarSign className="size-3" />
                                      {e.totalCost.toFixed(2)}
                                    </span>
                                  )}
                                  {typeof e.totalTokens === 'number' && e.totalTokens > 0 && (
                                    <span className="flex items-center gap-0.5">
                                      <Coins className="size-3" />
                                      {e.totalTokens}
                                    </span>
                                  )}
                                </span>
                              </div>
                            </div>
                          </Link>
                        ))}
                      </section>
                      <div className="mt-3 border-t border-border pt-3 text-xs text-muted-foreground">
                        {t('acceptanceDetail.executions.total', {
                          count: acceptance.executions.length,
                          cost: acceptance.totalCost?.toFixed(2) ?? '—',
                        })}
                      </div>
                    </>
                  ) : (
                    <EmptyState
                      icon={Clock}
                      title={t('acceptanceDetail.executions.empty')}
                      description={t('acceptanceDetail.executions.emptyHint')}
                      action={
                        acceptance.issueId ? (
                          <Link to={`/app/issues/${acceptance.issueId}`}>
                            <Button variant="secondary" size="sm">
                              {t('acceptanceDetail.actions.dispatchTask')}
                            </Button>
                          </Link>
                        ) : undefined
                      }
                    />
                  )}
                </div>
              )}
            </div>
          </div>
          <aside className="ordo-acc-side">
            <section>
              <h3>{t('acceptanceDetail.evidence.title')}</h3>
              {typeof acceptance.completionEvidence?.report?.summary === 'string' && (
                <p>{acceptance.completionEvidence.report.summary}</p>
              )}
              {acceptance.completionEvidence?.executionRunId && (
                <Link
                  to={
                    '/app/executions?run=' + encodeURIComponent(acceptance.completionEvidence.executionRunId)
                  }
                >
                  {t('flat.accView')}
                </Link>
              )}
              {acceptance.completionEvidence ? (
                <div className="space-y-1.5 text-xs text-muted-foreground">
                  {acceptance.completionEvidence.artifacts &&
                    acceptance.completionEvidence.artifacts.length > 0 && (
                      <p>
                        {t('acceptanceDetail.evidence.artifacts', {
                          count: acceptance.completionEvidence.artifacts.length,
                        })}
                      </p>
                    )}
                  {acceptance.completionEvidence.autoChecks && (
                    <p
                      className={
                        acceptance.completionEvidence.autoChecks.valid
                          ? 'text-accent-green'
                          : 'text-accent-red'
                      }
                    >
                      {acceptance.completionEvidence.autoChecks.valid
                        ? t('acceptanceDetail.evidence.autoChecks.valid')
                        : t('acceptanceDetail.evidence.autoChecks.invalid')}{' '}
                      ({acceptance.completionEvidence.autoChecks.passed}/
                      {acceptance.completionEvidence.autoChecks.total})
                    </p>
                  )}
                  {acceptance.completionEvidence.prUrl &&
                    /^https?:\/\//.test(acceptance.completionEvidence.prUrl) && (
                      <p className="flex items-center gap-1.5">
                        <GitPullRequest className="size-3.5 shrink-0" />
                        <a
                          href={acceptance.completionEvidence.prUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="truncate text-accent-blue hover:underline"
                        >
                          {acceptance.completionEvidence.prRepo
                            ? `${acceptance.completionEvidence.prRepo}#${acceptance.completionEvidence.prNumber ?? ''}`
                            : acceptance.completionEvidence.prUrl}
                        </a>
                        {acceptance.completionEvidence.state && (
                          <Badge
                            tone="neutral"
                            className={cn(
                              'text-3xs py-0 shrink-0',
                              acceptance.completionEvidence.state === 'merged' && 'text-accent-green',
                              acceptance.completionEvidence.state === 'closed' && 'text-accent-red',
                              acceptance.completionEvidence.state === 'open' && 'text-accent-blue',
                            )}
                          >
                            {acceptance.completionEvidence.state}
                          </Badge>
                        )}
                        {acceptance.completionEvidence.prSyncedAt && (
                          <span className="shrink-0">
                            {t('acceptanceDetail.evidence.pr.syncedAt', {
                              time: new Date(acceptance.completionEvidence.prSyncedAt).toLocaleString(),
                            })}
                          </span>
                        )}
                      </p>
                    )}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">{t('acceptanceDetail.evidence.none')}</p>
              )}
            </section>
            <section>
              <h3>{t('flat.accDetails')}</h3>
              {acceptance.issue?.project && (
                <Link to={'/app/projects/' + acceptance.issue.project.id}>
                  {acceptance.issue.project.name}
                </Link>
              )}
              <Facts
                facts={[
                  {
                    label: t('acceptanceDetail.props.cost'),
                    value: acceptance.totalCost != null ? '$' + acceptance.totalCost.toFixed(2) : '—',
                  },
                  { label: t('flat.runToken'), value: acceptance.totalTokens?.toLocaleString() ?? '—' },
                  {
                    label: t('acceptanceDetail.props.createdAt'),
                    value: acceptance.createdAt ? new Date(acceptance.createdAt).toLocaleString() : '—',
                  },
                  ...(['completedAt', 'rejectedAt', 'waivedAt'] as const).flatMap((k) =>
                    acceptance[k]
                      ? [
                          {
                            label: t('acceptanceDetail.props.' + k),
                            value: new Date(acceptance[k]!).toLocaleString(),
                          },
                        ]
                      : [],
                  ),
                  ...(['rejectionReason', 'waiverReason'] as const).flatMap((k) =>
                    acceptance[k] ? [{ label: t('acceptanceDetail.props.' + k), value: acceptance[k]! }] : [],
                  ),
                ]}
              />
            </section>
            <Button
              variant="ghost"
              size="sm"
              disabled={saving}
              onClick={handleDeleteAcceptance}
              icon={<Trash2 size={14} />}
              className="text-destructive hover:text-destructive"
            >
              {t('common.delete')}
            </Button>
          </aside>
        </div>
      </div>

      {/* 驳回弹窗 */}
      <Dialog
        open={showRejectDialog}
        onOpenChange={(o) => {
          if (busy) return;
          if (!o) {
            setShowRejectDialog(false);
            setRejectReason('');
          }
        }}
        title={t('acceptanceDetail.actions.rejectTitle')}
        description={t('acceptanceDetail.actions.rejectDesc')}
        footer={
          <>
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => {
                setShowRejectDialog(false);
                setRejectReason('');
              }}
            >
              {t('common.cancel')}
            </Button>
            <Button
              variant="destructive"
              disabled={!rejectReason.trim() || rejectCompletion.isPending}
              onClick={handleReject}
            >
              {t('acceptanceDetail.actions.rejectConfirm')}
            </Button>
          </>
        }
      >
        {actionError && (
          <p role="alert" className="mb-3 text-sm text-accent-red">
            {actionError}
          </p>
        )}
        <TextArea
          value={rejectReason}
          onChange={(e) => setRejectReason(e.target.value)}
          placeholder={t('acceptanceDetail.actions.rejectPlaceholder')}
          className="w-full"
          minRows={4}
        />
      </Dialog>

      {/* 豁免弹窗 */}
      <Dialog
        open={showWaiveDialog}
        onOpenChange={(o) => {
          if (busy) return;
          if (!o) {
            setShowWaiveDialog(false);
            setWaiveReason('');
          }
        }}
        title={t('acceptanceDetail.actions.waiveTitle')}
        description={t('acceptanceDetail.actions.waiveDesc')}
        footer={
          <>
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => {
                setShowWaiveDialog(false);
                setWaiveReason('');
              }}
            >
              {t('common.cancel')}
            </Button>
            <Button disabled={!waiveReason.trim() || waiveCompletion.isPending} onClick={handleWaive}>
              {t('acceptanceDetail.actions.waiveConfirm')}
            </Button>
          </>
        }
      >
        {actionError && (
          <p role="alert" className="mb-3 text-sm text-accent-red">
            {actionError}
          </p>
        )}
        <TextArea
          value={waiveReason}
          onChange={(e) => setWaiveReason(e.target.value)}
          placeholder={t('acceptanceDetail.actions.waivePlaceholder')}
          className="w-full"
          minRows={4}
        />
      </Dialog>
    </DetailGuard>
  );
}
