/**
 * 发版详情页（CAP-K-03 驱动型发版主链路；批 11 affectui screens 化重写）。
 * 状态机：draft（圈范围/AI 起草）→ gate → gated（审批卡/打回）→ approved
 * → publishing（轮询执行日志）→ released / failed（可重开）。
 * 门禁快照与发布执行日志来自服务端只读证据聚合，本页不做第二套判定。
 *
 * 版式参考：D:/workspace/affectui/screens/agent-releases.tsx（高贴合）——主区 =
 * 状态机步链（rollout 意象）+ 基础信息胶囊组 + 发版说明 + 交付成果 + 前因后果；
 * 右栏 360px = 操作台（门禁 / 审批与发布 / 执行日志时间线）。
 * 骨架清偿：PageShell / SubPageToolbar / SectionScrubber / ui-card / ui-stepper /
 * ConfidenceBar(semantic) 消费退役；布局 = screens 详情母版自绘（OSubPageToolbar +
 * 主区自滚动 max-w-4xl + 右栏 360px 发丝边框，批 9 artifact-detail-page 同款；
 * 双栏走白名单 grid-cols-[1fr_360px]）。卡壳 = clean 发丝描边卡（批 8 口径）。
 * data-ai 协议：aiPage/sub-page-toolbar/back-button/sidebar-toggle/meta-bar 值逐字保留。
 */
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  CalendarClock,
  Check,
  CheckCircle2,
  CircleDashed,
  FileText,
  Rocket,
  XCircle,
} from "lucide-react";
import {decisionApi} from '@/modules/decision/api/decision-api';
import { PromptEditor } from "@/shared/components/prompt-editor";
import { MarkdownView } from "@/shared/components/markdown-view";
import { Button } from '@/components/aui/button';
import { Badge } from '@/components/aui/badge';
import { Skeleton } from '@/components/aui/skeleton';
import { Dialog } from '@/components/aui/dialog';
import { IconButton } from '@/components/aui/icon-button';
import { ReleaseHeading } from '@/shared/layout/affectui/releases';
import { ArrowLeft,PanelRight } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { EmptyState } from '@/shared/components/empty-state';
import './release.css';
import { Alert, AlertDescription, AlertTitle } from "@/components/aui/o-alert";
import { Spinner } from '@/components/aui/spinner';
import { toast } from "@/components/aui/toaster";
import { TextArea as Textarea } from '@/components/aui/text-area';
import { ConfidenceBar } from "@/shared/components/confidence-bar";
import { PropsCard } from "@/shared/components/property-panel";
import {
  useApprovalRequest,
  useGateRelease,
  useMarkDeployed,
  usePublishRelease,
  useRejectRelease,
  useRelease,
  useReopenRelease,
  useUpdateRelease,
} from "../hooks/use-releases";
import { ReleaseTraceSection } from "../components/release-trace-section";
import { ReleaseDeliverablesCard } from "../components/release-deliverables-card";
import { ReleaseMetaBar } from "../components/release-meta-bar";
import { releaseApi } from "../api/release-api";
import { RELEASE_STATUS_TONE, statusLabelKey } from "../release-status-meta";
import type {
  ExecutionStep,
  GateCheck,
  ReleaseRecord,
  ReleaseStatus,
} from "../api/release-api";
import { cn } from "@/lib/utils";

const STATUS_FLOW: ReleaseStatus[] = [
  "draft",
  "gated",
  "approved",
  "publishing",
  "released",
];

/** clean 卡壳（批 8 口径：0.5px 发丝描边由 border 承载 + 柔和抬升 shadow-xs） */
const QUIET_CARD = "release-paper";

/**
 * 「范围为空跳过」检查项的 detail 文案（服务端固定输出，快照只读）。
 * 服务端 GateCheck.passed 仅二值——ci/audit 空范围置 false、acceptance 空真置 true，
 * 前端据此归类为跳过态统一中性渲染，避免同为跳过语义却红绿不一。
 */
const GATE_EMPTY_SCOPE_CHECK_DETAILS = new Set([
  "范围为空，跳过",
  "范围内 0 条工单验收全部通过或豁免",
]);

/** 非范围原因的跳过（无工作区）：服务端 detail 已自述原因，保留原文仅中和视觉 */
const GATE_OTHER_SKIP_CHECK_DETAILS = new Set([
  "项目无工作区，发布时将诚实跳过导出",
]);

export function ReleaseDetailPage(){
  const {id}=useParams<{id:string}>();
  return <ReleaseReader key={id}/>;
}
function ReleaseReader() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const releaseQuery = useRelease(id);
  const release = releaseQuery.data;
  // 生成/编辑/确认都在对话框内，页面 notes 只在确认写回后经 query 失效刷新
  // CHANGELOG 再生文本预览（批四）：只读不写文件，任意状态可看
  const [changelogOpen, setChangelogOpen] = useState(false);
  const route=useLocation();
  const goBack=()=>navigate(typeof route.state?.returnTo==='string'&&route.state.returnTo.startsWith('/app/releases?')?route.state.returnTo:'/app/releases');
  const [intent,setIntent]=useState<'reject'|'publish'|null>(null);
  const [reason,setReason]=useState('');
  const [proposal,setProposal]=useState('');
  const pending=useQuery({
    queryKey:['decisions','release-approval',release?.projectId],
    queryFn:()=>decisionApi.listPending({projectId:release?.projectId,kind:'release'}),
    enabled:release?.status==='gated' && !!release.projectId,
    retry:false,
  });
  const proposalKey=pending.data?.items?.find(item=>item.payload?.releaseId===release?.id)?.sourceId || proposal;

  const [asideHidden, setAsideHidden] = useState(false);

  const gate = useGateRelease(release?.id ?? "");
  const approval = useApprovalRequest(release?.id ?? "");
  const publish = usePublishRelease(release?.id ?? "");
  const reject = useRejectRelease(release?.id ?? "");
  const reopen = useReopenRelease(release?.id ?? "");

  const busy=gate.isPending||approval.isPending||publish.isPending||reject.isPending||reopen.isPending;
  const confirmAction=async()=>{
    if(!release||busy||!intent) return;
    try{
      if(intent==='publish'){
        if(release.status!=='approved') return;
        const result=await publish.mutateAsync();
        if(result.status==='released')toast.success(t('release.detail.publishDone'));
        else if(result.status==='failed')toast.error(result.failureReason||t('flat.publishFailed'));
        else toast.info(t('release.action.publishingHint'));
      }else{
        if(!reason.trim())return;
        await reject.mutateAsync(reason.trim());setReason('');setProposal('');toast.success(t('release.detail.rejected'));
      }
      setIntent(null);
    }catch(e){toast.error(e instanceof Error ? e.message : t('flat.accFailed'));void releaseQuery.refetch();}
  };

  // 右栏操作台：执行日志无内容时不注册该节（卡片一一对应）
  const hasExecutionLog = !!release?.executionLog?.length;

  return (
    <div
      className="release-reader"
      data-ai-page="releases.detail"
      data-ai-component="releases.detail.shell"
      data-ai-role="page"
    >
      <header className="release-toolbar" data-ai-component="releases.detail.sub-page-toolbar">
        <Button variant="ghost" size="sm" data-ai-component="releases.detail.back-button" icon={<ArrowLeft size={15}/>} onClick={goBack}>{t('nav.releases')}</Button>
        <IconButton label={t(asideHidden?'shell.showSidebar':'shell.hideSidebar')} data-ai-component="releases.detail.sidebar-toggle" pressed={!asideHidden} icon={<PanelRight size={16}/>} onClick={()=>setAsideHidden(!asideHidden)}/>
      </header>
      <div className="release-work" data-full={asideHidden||undefined}>
        <div className="release-copy">
          <div className="release-body">
            {releaseQuery.isError || (!releaseQuery.isLoading&&!release) ? <EmptyState title={t('common.loadFailed')} action={<Button size="sm" variant="secondary" onClick={()=>releaseQuery.refetch()}>{t('common.retry')}</Button>}/> :
             releaseQuery.isLoading || !release ? (
              <div className={cn(QUIET_CARD, "space-y-3 p-4")}>
                <div className="flex items-center gap-3">
                  <div className="flex-1 space-y-2">
                    <Skeleton height={16} width="33.333%" />
                    <Skeleton height={12} width="50%" />
                  </div>
                </div>
                <div className="space-y-1.5 pt-1">
                  <Skeleton height={12} />
                  <Skeleton height={12} width="66.666%" />
                </div>
              </div>
            ) : (
              <>
                {/* 状态机进度链（自绘步链，agent-releases rollout 意象；failed 不在链上另挂徽章） */}
                <ReleaseHeading title={'v'+release.version+' · '+(release.name||t('flat.releaseDetail'))}>
                  <Badge tone="neutral" className={RELEASE_STATUS_TONE[release.status]}>{t(statusLabelKey(release.status))}</Badge>
                  {release.gateResult?.ranAt && <span>{t("release.gate.ranAt")} {new Date(release.gateResult.ranAt).toLocaleDateString()}</span>}
                </ReleaseHeading>
                <StatusChain release={release} />
                {release.status==='approved' && <p className="release-hint">{t('flat.awaitPublish')}</p>}
                {release.deployedAt && <div className="release-hint">{t('flat.releaseResult')} · {new Date(release.deployedAt).toLocaleString()} {release.deployNote}</div>}

                {release.failureReason ? (
                  <Alert variant="destructive">
                    <XCircle className="size-4" />
                    <AlertTitle>{t("release.detail.failureTitle")}</AlertTitle>
                    <AlertDescription className="text-xs">
                      {release.failureReason}
                    </AlertDescription>
                  </Alert>
                ) : null}

                {/* 基础信息胶囊组：draft 态可就地编辑版本/名称/计划/平台/里程碑/热修 */}
                <ReleaseMetaBar release={release} />
                {release.status === "released" && !release.deployedAt ? (
                  <MarkDeployedRow releaseId={release.id} />
                ) : null}

                {/* 发版说明：PromptEditor 块级所见即所得——draft 可编辑，
                  其他状态只读渲染；ADR-023：AI 起草入口已随内置 AI 族退役 */}
                <section className={cn(QUIET_CARD, "p-4")} aria-label={t("release.detail.notesTitle")}>
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <h2 className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                      <Rocket className="size-4 text-accent-green" />
                      {t("release.detail.notesTitle")}
                    </h2>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        icon={<FileText size={14}/>} onClick={() => setChangelogOpen(true)}
                      >

                        {t("release.detail.changelogPreview")}
                      </Button>
                    </div>
                  </div>
                  <div className="space-y-3">
                    <NotesEditor release={release} />
                    <UpgradeNotesBlock release={release} />
                  </div>
                </section>

                {/* CHANGELOG 再生预览（批四：只读不写文件） */}
                <ChangelogPreviewDialog
                  releaseId={release.id}
                  open={changelogOpen}
                  onOpenChange={setChangelogOpen}
                />

                {/* 交付成果清单（CAP-K-03 批二）：交付了什么/在哪拿/怎么验证/限制/接收人 */}
                <ReleaseDeliverablesCard release={release} />

                {/* 前因后果：圈定任务 → 实时验收 + 执行运行记录（draft 态可编辑范围） */}
                <ReleaseTraceSection release={release} />
              </>
            )}
          </div>
        </div>

        {/* 右栏 360px 操作台：门禁 / 审批与发布 / 发布执行日志 */}
        {!asideHidden && (
          <aside className="ui-arl-panel release-actions">
            <div className="release-body">
              {release ? (
                <>
                  <GateCard
                    releaseId={release.id}
                    status={release.status}
                    checks={release.gateResult?.checks ?? []}
                    ranAt={release.gateResult?.ranAt}
                    aiReadiness={
                      (
                        release.gateResult as unknown as
                          | { aiReadiness?: { probability: number; confidence: number | null } }
                          | null
                      )?.aiReadiness ?? null
                    }
                    gatePending={busy}
                    onGate={() =>
                      gate.mutate(undefined, {
                        onSuccess:result=>{if(!result.passed)toast.error(t("flat.releaseCheckFailed"))},
                        onError: (err) => toast.error((err as Error).message),
                      })
                    }
                  />
                  <ActionCard
                    releaseId={release.id}
                    status={release.status}
                    approvalPending={busy||!!proposalKey}
                    publishPending={busy}
                    rejectPending={busy||!!proposalKey}
                    reopenPending={busy}
                    onApproval={()=>approval.mutate(undefined,{onSuccess:p=>{setProposal(p.id);toast.success(t('release.detail.approvalSent'));},onError:e=>toast.error(e.message)})}
                    onPublish={()=>setIntent('publish')}
                    onReject={()=>setIntent('reject')}
                    onReopen={() =>
                      reopen.mutate(undefined, {
                        onSuccess: () =>
                          toast.success(t("release.detail.reopened")),
                        onError: (err) => toast.error((err as Error).message),
                      })
                    }
                  />
                  {release.status==='gated'&& <div className="release-review">
                    <p>{t('flat.releaseReview')}</p>
                    {proposalKey&&<Button size="sm" variant="secondary" onClick={()=>navigate('/app/notifications?decision=release:'+proposalKey)}>{t('flat.releasePending')}</Button>}
                  </div>}
                  {hasExecutionLog ? (
                    <ExecutionLogCard
                      steps={release.executionLog ?? []}
                      title={t("release.detail.logTitle")}
                    />
                  ) : null}
                </>
              ) : null}
            </div>
          </aside>
        )}
      </div>
      {release && intent && <Dialog open closeLabel={t('common.close')} onOpenChange={open=>{if(!open&&!busy)setIntent(null)}} title={intent==='publish'?t('flat.publishConfirm',{version:release.version}):t('release.action.reject')}
        description={intent==='publish'?t('flat.publishRisk'):release.name || 'v'+release.version}
        footer={<><Button variant="ghost" disabled={busy} onClick={()=>setIntent(null)}>{t('common.cancel')}</Button>
        <Button variant={intent==='publish'?'primary':'destructive'} data-ai-action={'release.confirm.'+intent} loading={busy} disabled={busy || (intent==='reject'&&!reason.trim()) || (intent==='publish'&&release.status!=='approved')} onClick={confirmAction}>{t(intent==='publish'?'flat.publishExplicit':'release.action.reject')}</Button></>}>
        {intent==='reject'&&<Textarea label={t('flat.releaseReject')} disabled={busy} value={reason} onChange={e=>setReason(e.target.value)}/>}
      </Dialog>}
    </div>
  );
}

/**
 * 状态机步链（ui/stepper 退役后的自绘等价物）：五态横排，圆点 + 连线，
 * 已过步绿点对勾、publishing 步加载转圈、未来步空心灰点。纯展示指示器。
 */
function StatusChain({ release }: { release: ReleaseRecord }) {
  const { t } = useTranslation();
  const currentIndex = STATUS_FLOW.indexOf(release.status);
  return (
    <section
      className={cn(QUIET_CARD, "flex items-center gap-2 p-4")}
      aria-label={t("release.detail.secStatus")}
      data-testid="release-status-chain"
    >
      <ol className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1 gap-y-2">
        {STATUS_FLOW.map((s, i) => {
          const done = currentIndex > i && release.status !== "failed";
          const active = currentIndex === i;
          const loading = active && release.status === "publishing";
          return (
            <li key={s} className="flex items-center gap-1.5">
              {i > 0 ? <span className="mx-1 h-px w-5 bg-border" aria-hidden="true" /> : null}
              <span
                className={cn(
                  'flex size-5 shrink-0 items-center justify-center rounded-full text-3xs font-medium',
                  done && 'bg-accent-green text-primary-foreground',
                  loading && 'bg-accent-yellow text-primary-foreground',
                  active && !loading && 'bg-accent-blue text-primary-foreground',
                  !done && !active && 'border border-border bg-muted text-muted-foreground',
                )}
                title={t(statusLabelKey(s))}
              >
                {loading ? <Spinner className="size-3 text-primary-foreground" /> : done ? <Check className="size-3" /> : i + 1}
              </span>
              <span
                className={cn(
                  'whitespace-nowrap text-xs',
                  active ? 'font-medium text-foreground' : 'text-muted-foreground',
                )}
              >
                {t(statusLabelKey(s))}
              </span>
            </li>
          );
        })}
      </ol>
      {release.status === "failed" ? (
        <Badge
          tone="neutral"
          className={cn(
            "shrink-0 text-3xs",
            RELEASE_STATUS_TONE.failed,
          )}
        >
          {t(statusLabelKey("failed"))}
        </Badge>
      ) : null}
    </section>
  );
}

/**
 * 发版说明编辑器：draft 态 PromptEditor 块级所见即所得
 * （固定高度 240 + 拖拽手柄），保存走 updateDraft {notes}；其他状态只读
 * MarkdownView 渲染。外部写回（AI 起草对话框确认）经 query 刷新后同步进编辑器。
 */
function NotesEditor({ release }: { release: ReleaseRecord }) {
  const { t } = useTranslation();
  const update = useUpdateRelease(release.id);
  const isDraft = release.status === "draft";
  const [value, setValue] = useState(release.notes ?? "");

  // AI 起草对话框确认写回后 release.notes 更新，同步进编辑态草稿
  useEffect(() => {
    setValue(release.notes ?? "");
  }, [release.notes]);

  if (!isDraft) {
    return (
      <PromptEditor
        value={release.notes ?? ""}
        readOnly
        maxHeight={480}
        placeholder={t("release.detail.noNotes")}
      />
    );
  }

  const dirty = value.trim() !== (release.notes ?? "");
  return (
    <PromptEditor
      value={value}
      onChange={setValue}
      height={240}
      placeholder={t("release.detail.notesPlaceholder")}
      actions={
        <Button
          size="sm"
          disabled={!dirty || update.isPending}
          onClick={() =>
            update.mutate(
              { notes: value.trim() },
              {
                onSuccess: () => toast.success(t("release.detail.notesSaved")),
                onError: (err) => toast.error((err as Error).message),
              },
            )
          }
          data-testid="release-notes-save"
        >
          {update.isPending ? <Spinner className="size-3" /> : null}
          {t("common.save")}
        </Button>
      }
    />
  );
}

function GateCard({
  status,
  checks,
  ranAt,
  aiReadiness,
  gatePending,
  onGate,
}: {
  releaseId: string;
  status: ReleaseStatus;
  checks: GateCheck[];
  ranAt?: string;
  /** AI 发布就绪度（CAP-A-27 扩展批，advisory）——gateResult.aiReadiness 投影 */
  aiReadiness?: { probability: number; confidence: number | null } | null;
  gatePending: boolean;
  onGate: () => void;
}) {
  const { t } = useTranslation();
  const [collapsed, setCollapsed] = useState(false);
  return (
    <PropsCard
      title={t("release.gate.title")}
      collapsed={collapsed}
      onToggleCollapse={() => setCollapsed((v) => !v)}
    >
      <div className="space-y-2">
        {status === "draft" ? (
          <Button
            variant="secondary"
            size="sm"
            disabled={gatePending}
            icon={<Check size={14}/>} onClick={onGate}
          >

            {t("release.gate.submit")}
          </Button>
        ) : null}
        {ranAt ? (
          <p className="flex flex-wrap items-center gap-2 text-2xs text-content-text-muted">
            <span>
              {t("release.gate.ranAt")} {new Date(ranAt).toLocaleString()}
            </span>
            {/* AI 就绪度（advisory）：确定性门禁之外的综合倾向参考，低置信转黄 */}
            {aiReadiness && (
              <ConfidenceBar
                value={aiReadiness.probability / 100}
                label={t("release.gate.aiReadiness")}
              />
            )}
          </p>
        ) : (
          <p className="text-xs text-content-text-muted">
            {t("release.gate.notRun")}
          </p>
        )}
        {checks.length > 0 ? (
          <ul className="space-y-1.5">
            {checks.map((c) => (
              <GateCheckRow key={c.key} check={c} />
            ))}
          </ul>
        ) : null}
      </div>
    </PropsCard>
  );
}

function GateCheckRow({ check }: { check: GateCheck }) {
  const { t } = useTranslation();
  const skippedEmptyScope = GATE_EMPTY_SCOPE_CHECK_DETAILS.has(check.detail);
  const skipped =
    skippedEmptyScope || GATE_OTHER_SKIP_CHECK_DETAILS.has(check.detail);
  return (
    <li
      className={cn(
        "flex items-start gap-2 text-xs",
        skipped && "text-content-text-muted",
      )}
    >
      {skipped ? (
        // 跳过态：中性灰 + 虚线圈（与执行日志 skipped 步骤同视觉语言）
        <CircleDashed className="mt-0.5 size-3.5 shrink-0 text-content-text-muted" />
      ) : check.passed ? (
        <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-accent-green" />
      ) : (
        <XCircle className="mt-0.5 size-3.5 shrink-0 text-accent-red" />
      )}
      <span>
        <span className="font-medium">{check.label}</span>
        <span className="ml-2 text-content-text-muted">
          {skippedEmptyScope
            ? t("release.gate.skippedEmptyScope")
            : check.detail}
        </span>
      </span>
    </li>
  );
}

function ActionCard({
  status,
  approvalPending,
  publishPending,
  rejectPending,
  reopenPending,
  onApproval,
  onPublish,
  onReject,
  onReopen,
}: {
  releaseId: string;
  status: ReleaseStatus;
  approvalPending: boolean;
  publishPending: boolean;
  rejectPending: boolean;
  reopenPending: boolean;
  onApproval: () => void;
  onPublish: () => void;
  onReject: () => void;
  onReopen: () => void;
}) {
  const { t } = useTranslation();
  const [collapsed, setCollapsed] = useState(false);
  return (
    <PropsCard
      title={t("release.action.title")}
      collapsed={collapsed}
      onToggleCollapse={() => setCollapsed((v) => !v)}
    >
      <div className="flex flex-wrap items-center gap-2">
        {status === "draft" ? (
          <p className="text-xs text-content-text-muted">
            {t("release.action.draftHint")}
          </p>
        ) : null}
        {status === "gated" ? (
          <>
            <Button
              size="sm"
              disabled={approvalPending}
              onClick={onApproval}
            >
              {t("release.action.requestApproval")}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={rejectPending}
              onClick={onReject}
            >
              {t("release.action.reject")}
            </Button>
          </>
        ) : null}
        {status === "approved" ? (
          <>
            <Button
              size="sm"
              disabled={publishPending}
              onClick={onPublish}
            >
              {t("release.action.publish")}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={rejectPending}
              onClick={onReject}
            >
              {t("release.action.reject")}
            </Button>
          </>
        ) : null}
        {status === "failed" ? (
          <Button
            size="sm"
            disabled={reopenPending}
            onClick={onReopen}
          >
            {t("release.action.reopen")}
          </Button>
        ) : null}
        {status === "publishing" ? (
          <p className="text-xs text-content-text-muted">
            {t("release.action.publishingHint")}
          </p>
        ) : null}
        {status === "released" ? (
          <p className="flex items-center gap-1 text-xs text-accent-green">
            <CheckCircle2 className="size-3.5" />
            {t("release.action.releasedHint")}
          </p>
        ) : null}
      </div>
    </PropsCard>
  );
}

/**
 * 发布执行日志（commit-trail 时间线语义的 aui 拼装）：步骤竖排点线时间线，
 * ok 绿点对勾 / failed 红点叉 / skipped 虚线灰点——与门禁检查行同视觉语言。
 */
function ExecutionLogCard({ steps, title }: { steps: ExecutionStep[]; title: string }) {
  const [collapsed, setCollapsed] = useState(false);
  return (
    <PropsCard
      title={title}
      collapsed={collapsed}
      onToggleCollapse={() => setCollapsed((v) => !v)}
    >
      <ol className="space-y-2">
        {steps.map((step, i) => (
          <ExecutionStepRow key={`${step.step}-${i}`} step={step} />
        ))}
      </ol>
    </PropsCard>
  );
}

function ExecutionStepRow({ step }: { step: ExecutionStep }) {
  const tone =
    step.status === "ok"
      ? "text-accent-green"
      : step.status === "failed"
        ? "text-accent-red"
        : "text-content-text-muted";
  return (
    <li className="relative flex items-start gap-2 pl-5 text-xs">
      {/* 时间线竖线（连接上下点） */}
      <span
        className="absolute top-3 bottom-0 left-2 w-px bg-border last:hidden"
        aria-hidden="true"
      />
      {step.status === "ok" ? (
        <CheckCircle2 className={cn("absolute top-0.5 left-0.5 size-3.5 shrink-0 bg-card", tone)} />
      ) : step.status === "failed" ? (
        <XCircle className={cn("absolute top-0.5 left-0.5 size-3.5 shrink-0 bg-card", tone)} />
      ) : (
        <CircleDashed className={cn("absolute top-0.5 left-0.5 size-3.5 shrink-0 bg-card", tone)} />
      )}
      <span className="pb-1">
        <span className="font-mono font-medium">{step.step}</span>
        <span className="ml-2 text-content-text-muted">{step.detail}</span>
      </span>
    </li>
  );
}

/**
 * 升级/迁移注意事项（CAP-K-03 批三）：有内容即渲染；草案态可补充编辑
 * （major 版本门禁 upgrade-notes 检查会注记缺失）——编辑走 updateDraft
 * 只改 upgradeNotes 字段，保存后 query 失效刷新。
 */
function UpgradeNotesBlock({ release }: { release: ReleaseRecord }) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const update = useUpdateRelease(release.id);
  const isDraft = release.status === "draft";

  const startEdit = () => {
    setDraft(release.upgradeNotes ?? "");
    setEditing(true);
  };

  const save = () => {
    update.mutate(
      { upgradeNotes: draft.trim() || undefined },
      {
        onSuccess: () => {
          setEditing(false);
          toast.success(t("release.detail.upgradeNotesSaved"));
        },
        onError: (err) => toast.error((err as Error).message),
      },
    );
  };

  return (
    <div
      className="border-t border-border pt-3"
      data-testid="release-upgrade-notes"
    >
      <div className="flex items-center justify-between">
        <p className="flex items-center gap-1.5 text-2xs font-medium text-content-text-muted">
          <CalendarClock className="size-3" />
          {t("release.detail.upgradeNotes")}
        </p>
        {isDraft ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={startEdit}
          >
            {release.upgradeNotes
              ? t("release.detail.upgradeNotesEdit")
              : t("release.detail.upgradeNotesAdd")}
          </Button>
        ) : null}
      </div>
      {editing ? (
        <div className="mt-1.5 space-y-2">
          <PromptEditor
            value={draft}
            onChange={setDraft}
            height={160}
            placeholder={t("release.detail.upgradeNotesPlaceholder")}
          />
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setEditing(false)}
            >
              {t("common.cancel")}
            </Button>
            <Button
              size="sm"
              disabled={update.isPending}
              onClick={save}
            >
              {t("common.save")}
            </Button>
          </div>
        </div>
      ) : release.upgradeNotes ? (
        <div className="mt-1.5 text-xs leading-relaxed text-content-text">
          <MarkdownView content={release.upgradeNotes} />
        </div>
      ) : (
        <p className="mt-1 text-2xs text-content-text-muted">
          {t("release.detail.upgradeNotesEmpty")}
        </p>
      )}
    </div>
  );
}

/**
 * CHANGELOG 再生文本预览（CAP-K-03 批四）：GET /releases/:id/changelog-preview
 * 只读拉取项目级再生文本，不写工作区文件——「Release 实体 = CHANGELOG 唯一真相、
 * 单向再生」卖点的可见面。打开时才请求。
 */
function ChangelogPreviewDialog({
  releaseId,
  open,
  onOpenChange,
}: {
  releaseId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useTranslation();
  const preview = useQuery({
    queryKey: ["release-changelog-preview", releaseId],
    enabled: open && !!releaseId,
    queryFn: () => releaseApi.changelogPreview(releaseId!),
  });

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      width={672}
      title={t("release.detail.changelogTitle")}
      description={t("release.detail.changelogHint")}
    >
      {preview.isLoading ? (
        <p className="py-6 text-center text-xs text-content-text-muted">
          {t("release.detail.loading")}
        </p>
      ) : preview.isError ? (
        <p className="py-6 text-center text-xs text-accent-red">
          {t("release.detail.changelogLoadFailed")}
        </p>
      ) : (
        <pre className="max-h-96 overflow-auto whitespace-pre-wrap rounded-md border border-border bg-muted/30 p-3 font-mono text-2xs leading-relaxed text-content-text">
          {preview.data?.content}
        </pre>
      )}
    </Dialog>
  );
}

/**
 * 部署信号标记行（交付出口切片 2026-10-11）：发布≠部署——released 后由人
 * 手动标记「这个版本真的上去了」，交付链条自此有终点信号。仅 released 且
 * 未标记时出现；重复部署（回滚重发）走 release 重开链路不在本行语义内。
 */
function MarkDeployedRow({ releaseId }: { releaseId: string }) {
  const { t } = useTranslation();
  const markDeployed = useMarkDeployed(releaseId);
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");

  const submit = async () => {
    try {
      await markDeployed.mutateAsync(note.trim() || undefined);
      toast.success(t("release.detail.deployMarked"));
      setOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("release.detail.deployMarkFailed"));
    }
  };

  return (
    <>
      <div className="flex justify-end">
        <Button size="sm" variant="secondary" icon={<Rocket size={14}/>} onClick={()=>setOpen(true)}
          data-testid="release-mark-deployed"
        >
          {t("release.detail.markDeployed")}
        </Button>
      </div>
      <Dialog
        open={open}
        onOpenChange={setOpen}
        width={448}
        title={t("release.detail.markDeployedTitle")}
        description={t("release.detail.markDeployedDesc")}
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button size="sm" disabled={markDeployed.isPending} onClick={() => void submit()}>
              {markDeployed.isPending ? t("common.saving") : t("release.detail.markDeployedConfirm")}
            </Button>
          </>
        }
      >
        <Textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={t("release.detail.deployNotePlaceholder")}
          minRows={3}
        />
      </Dialog>
    </>
  );
}
