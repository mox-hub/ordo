/** 详情页复用本地 affectUI KanbanIssue 与 KanbanProperties。原有查询及写入契约不变。 */
import { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from '@/components/aui/toaster';
import { useConfirm } from '@/shared/confirm/confirm-provider';
import { Blocks, CheckCircle2, Flag, ListChecks, ListTree, Plus, Sparkles } from 'lucide-react';
import { Tick02Icon, Cancel01Icon, PencilEdit02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Spinner } from '@/components/aui/spinner';
import { ODetailSection } from '@/components/aui/o-detail-section';
import {
  IssueDetailBar,
  IssueDetailScreen,
  IssueField,
  IssueChecklist,
} from '../components/issue-detail-screen';
import { Button } from '@/components/aui/button';
import { Dialog } from '@/components/aui/dialog';
import {
  CapsuleSelect,
  DateCapsuleField,
  AutoSizeTextarea,
  MemberAvatar,
} from '@/shared/components/property-panel';
import { FavoriteToggle } from '@/shared/components/favorite-toggle';
import { SubscribeButton } from '@/shared/subscription/subscribe-button';
import { StatusIconFrame } from '@/shared/status/status-icon-frame';
import { MarkdownLiveEditor } from '@/shared/components/markdown-live-editor';
import { TONE_TEXT_CLASS, PRIORITY_VISUALS, TASK_STATUS_VISUALS } from '@/shared/status/status-visuals';
import {
  useTaskDetail,
  useUpdateTask,
  useDeleteTask,
  useProjectMilestones,
  useSubTasks,
  useCreateSubTask,
} from '../hooks/use-project-tasks';
import { useIssueTypes } from '../hooks/use-issue-types';
import { CustomFieldsSection, formatCustomFieldValue } from '../components/custom-field-input';
import { IssueTypeSwitcher } from '../components/issue-type-switcher';
import { useAssigneeSync } from '../hooks/use-assignee-sync';
import {
  type TaskPriority,
  type UpdateTaskRequest,
  getIssueSplitProposal,
  type IssueSplitProposal,
} from '../api/issue-api';
import { useProjectDetail } from '@/modules/project/hooks/use-project-detail';
import { useProjectList } from '@/modules/project/hooks/use-project-list';
import { useMembers } from '@/modules/team-member/hooks';
import { useTags } from '@/modules/core-config/hooks/use-metadata';
import { cn } from '@/lib/utils';
import { formatDate, formatDateShort } from '@/lib/format';
import { useTabs } from '@/shared/tabs/tabs-context';
import { useDebouncedCallback } from '@/shared/hooks/use-debounced-callback';
import { useEntityNavigation } from '@/shared/hooks/use-entity-navigation';
import { ExecutionItemsPanel } from '../components/execution-items-panel';
import { ArtifactSection } from '@/shared/components/artifact/artifact-section';
import { useIssueExecutions } from '@/modules/execution/hooks/use-execution';
import type { ExecutionStatus } from '@/modules/execution/api/execution-api';
import { CompletionReview } from '../components/completion-review';
import { AcceptanceCriteriaPreview } from '../components/acceptance-criteria-preview';
import { IssueDependenciesSection } from '../components/issue-dependencies-section';
import { useAcceptancesByTask } from '@/modules/acceptance/hooks/use-acceptance';
import { IssueDetailHeading } from '../components/issue-detail-heading';
import { GithubPanelEmbedded } from '@/modules/github/components/github-panel';
import { useIntegrations } from '@/modules/integration/hooks/use-integrations';
import { ActivityFeed } from '@/modules/activity';
import type { ActivityEntityType } from '@/modules/activity';
import { useSetViewingContext } from '@/shared/viewing-context';
import { useTranslation } from 'react-i18next';

const AI_PAGE = 'task.task-detail';

/** 4d: 未完成执行项状态集合（与后端关单软强制校验口径一致） */
const ACTIVE_EXECUTION_STATUSES: ExecutionStatus[] = [
  'planned',
  'in_progress',
  'pending_approval',
  'blocked',
];
/** 任务终态（isFinal 状态定义的常用映射） */
const TASK_TERMINAL_STATUSES = ['done', 'canceled'];

/** 任务五态 → CapsuleSelect 选项（label 走 i18n，图标带语义底框） */
function useTaskStatusOptions() {
  const { t } = useTranslation();
  return useMemo(
    () =>
      Object.entries(TASK_STATUS_VISUALS).map(([value, visual]) => ({
        value,
        label: t(visual.labelKey),
        icon: (
          <StatusIconFrame
            icon={visual.icon}
            tone={visual.tone}
            size="sm"
            spin={visual.icon === TASK_STATUS_VISUALS.in_progress.icon}
          />
        ),
      })),
    [t],
  );
}

function usePriorityOptions() {
  const { t } = useTranslation();
  return useMemo(
    () =>
      Object.entries(PRIORITY_VISUALS)
        .filter(([value]) => value !== 'urgent') // urgent 为项目侧叫法，任务用 critical
        .map(([value, visual]) => ({
          value,
          label: t(visual.labelKey),
          icon: <visual.icon className={cn('size-3.5', TONE_TEXT_CLASS[visual.tone])} />,
        })),
    [t],
  );
}

/** 右栏安静小卡（SidebarPanel 替代：发丝边框 + 小节标题行） */
function AsidePanel({
  title,
  icon,
  iconClassName,
  action,
  children,
}: {
  title: string;
  icon?: React.ReactNode;
  iconClassName?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-lg border border-border/60 bg-card">
      <div className="flex items-center gap-1.5 px-3 pt-2.5 text-xs font-medium text-muted-foreground">
        {icon ? <span className={cn('shrink-0', iconClassName)}>{icon}</span> : null}
        <span className="min-w-0 flex-1 truncate">{title}</span>
        {action}
      </div>
      <div className="px-1.5 pb-1.5">{children}</div>
    </section>
  );
}

/** 页面级居中提示（PageShell 守卫态替代：自管滚动骨架同构） */
function DetailGuard({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="ui-kbn ordo-detail"
      data-ai-page={AI_PAGE}
      data-ai-component={`${AI_PAGE}.shell`}
      data-ai-role="page"
    >
      <div className="flex min-h-0 flex-1 items-center justify-center text-sm text-muted-foreground">
        {children}
      </div>
    </div>
  );
}

export function TaskDetailPage() {
  const navigate = useNavigate();
  const { issueId } = useParams<{ issueId: string }>();
  const { updateTabByPath } = useTabs();
  const { t } = useTranslation();

  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [mutationError, setMutationError] = useState<string | null>(null);
  // 右栏隐藏态受控（Frame 双模）：验收契约「编辑」入口需要命令口展开右栏
  const [asideHidden, setAsideHidden] = useState(
    () => typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 900px)').matches,
  );
  // 4d 关单软强制：置终态被未完成执行项拦截时，记录待强制关闭的目标状态
  const [forceCloseStatus, setForceCloseStatus] = useState<string | null>(null);
  const confirmDialog = useConfirm();

  const { data: task, isLoading: taskLoading } = useTaskDetail(issueId);
  // 向 AI 助手侧边栏上报「正在查看」上下文（卸载自动清除）
  useSetViewingContext(task ? { type: 'task', id: task.id, title: task.title } : null);
  const queryClient = useQueryClient();
  const { data: acceptances = [] } = useAcceptancesByTask(task?.id);
  const { data: project } = useProjectDetail(task?.projectId);
  // 父任务（子任务详情页标题下方展示来源行，复用 query 缓存）
  const { data: parentTask } = useTaskDetail(task?.parentIssueId ?? undefined);
  const { data: integrations } = useIntegrations({ provider: 'github' });
  const githubIntegration = (integrations?.data ?? []).find(
    (i: { provider: string }) => i.provider === 'github',
  );
  const { data: projectListResp } = useProjectList();
  const projectList = useMemo(() => projectListResp?.items ?? [], [projectListResp]);
  const { data: milestones = [] } = useProjectMilestones(task?.projectId);
  // 负责人可选全仓注册成员（人 + AI），不要求项目绑定
  const { data: allMembers } = useMembers({ limit: 200 });
  const members = allMembers?.items ?? [];
  // V3 主负责人：真相源 TaskAssignee（Member 口径），经 useAssigneeSync 保存
  const assigneeSync = useAssigneeSync(task?.id);
  const { data: tags = [] } = useTags(task?.projectId, 'task');
  // 4d 关单联动：issue 执行项完成度
  const { data: issueExecutions = [] } = useIssueExecutions(task?.id);

  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();

  const statusOptions = useTaskStatusOptions();
  const priorityOptions = usePriorityOptions();

  // ── prev/next 导航 (项目内)
  const nav = useEntityNavigation(task?.projectId ?? null, issueId, 'task');

  // ── 同步 Tab 标题与状态图标
  useEffect(() => {
    if (!issueId || !task?.title) return;
    const statusIcon = TASK_STATUS_VISUALS[task.status]?.icon;
    updateTabByPath(`/app/issues/${issueId}`, {
      title: task.title,
      titleKey: undefined,
      statusIcon,
    });
  }, [task?.title, task?.status, issueId, updateTabByPath]);

  // ── Hot-edit: 标题 + 描述独立 debounce 保存（保存成功后局部刷新动态时间线）
  const invalidateActivities = () => {
    if (!issueId) return;
    queryClient.invalidateQueries({ queryKey: ['activities', issueId] });
  };

  const persistTitle = useDebouncedCallback(
    async (value: string) => {
      if (!issueId) return;
      const trimmed = value.trim();
      if (!trimmed || trimmed === task?.title) return;
      setMutationError(null);
      try {
        await updateTask.mutateAsync({ issueId, data: { title: trimmed } });
        invalidateActivities();
      } catch {
        setMutationError(t('taskDetail.titleSaveFailed'));
      }
    },
    1500,
    { flushOnUnmount: true },
  );

  // AI 改写描述期间抑制防抖保存，避免旧草稿竞态回写覆盖改写内容（用户再次输入即解除）
  const descSuppressRef = useRef(false);
  const persistDescription = useDebouncedCallback(
    async (value: string) => {
      if (!issueId) return;
      if (descSuppressRef.current) return;
      if ((value || '') === (task?.description || '')) return;
      setMutationError(null);
      try {
        await updateTask.mutateAsync({ issueId, data: { description: value } });
        invalidateActivities();
      } catch {
        setMutationError(t('taskDetail.descSaveFailed'));
      }
    },
    1500,
    { flushOnUnmount: true },
  );

  // ── 描述的本地受控草稿（块级所见即所得：输入与渲染同屏，无查看/编辑态切换）
  const [descriptionDraft, setDescriptionDraft] = useState<string | null>(null);
  // 仅在切换任务时重置，避免查询刷新打断输入（渲染期间调整，避免 effect 内同步 setState）
  const [prevTaskId, setPrevTaskId] = useState(task?.id);
  if (prevTaskId !== task?.id) {
    setPrevTaskId(task?.id);
    setDescriptionDraft(null);
  }

  // ── Loading / not-found guards
  if (!issueId) {
    return <DetailGuard>{t('taskDetail.notExists')}</DetailGuard>;
  }
  if (taskLoading) {
    return (
      <DetailGuard>
        <Spinner className="mr-2 size-4 text-inherit" />
        {t('common.loading')}
      </DetailGuard>
    );
  }
  if (!task) {
    return <DetailGuard>{t('taskDetail.notFound')}</DetailGuard>;
  }

  // ── 4d 关单联动信号（仅工单非终态时提示，不自动改状态）
  const taskIsTerminal = TASK_TERMINAL_STATUSES.includes(task.status);
  const activeExecutionCount = issueExecutions.filter((e) =>
    ACTIVE_EXECUTION_STATUSES.includes(e.status as ExecutionStatus),
  ).length;
  const allExecutionsCompleted =
    issueExecutions.length > 0 && issueExecutions.every((e) => e.status === 'completed');
  const showExecutionSignal =
    !taskIsTerminal && (activeExecutionCount > 0 || allExecutionsCompleted || !!forceCloseStatus);

  const shortId = task.shortId || task.id.slice(0, 8);
  const currentAssigneeId =
    assigneeSync.primary?.memberId ??
    (task.assignee?.id ? members.find((m) => m.userId === task.assignee?.id)?.id : undefined) ??
    task.assignee?.id ??
    '';
  const currentProjectId = task.projectId ?? '';
  const currentMilestoneId = task.milestoneId ?? '';
  const currentLabelIds = (task.issueTags ?? []).map((t) => t.tag.id);
  const currentTag = task.issueTags?.[0]?.tag;
  const currentTagId = currentTag?.id ?? '';
  const dueDate = task.dueDate ? task.dueDate.split('T')[0] : '';
  const activityEntityType: ActivityEntityType = task.type === 'bug' ? 'bug' : 'task';

  // ── Generic mutator (用于右侧栏属性直接更新；成功后局部刷新动态时间线)
  const updateField = async (patch: Partial<UpdateTaskRequest> & { projectId?: string | null }) => {
    setMutationError(null);
    try {
      await updateTask.mutateAsync({ issueId, data: patch });
      if (patch.status) setForceCloseStatus(null);
      invalidateActivities();
    } catch (err) {
      const serverMessage = err instanceof Error && err.message ? err.message : '';
      // 4d 关单软强制：存在未完成执行项 → toast 呈现后端文案，并提供「强制关闭」入口
      if (patch.status && serverMessage.includes('force=true')) {
        toast.error(serverMessage);
        setForceCloseStatus(patch.status);
        return;
      }
      // 展示服务端具体原因（如验收门禁 TASK_DONE_BLOCKED），无则回退通用文案
      setMutationError(serverMessage || t('taskDetail.updateFailed'));
    }
  };

  // 强制关闭：二次确认后携带 force=true 重试置终态
  const handleForceClose = async () => {
    if (!forceCloseStatus) return;
    const ok = await confirmDialog({
      title: t('taskDetail.execItemsForceCloseTitle'),
      description: t('taskDetail.execItemsForceCloseDesc'),
      confirmText: t('taskDetail.execItemsForceClose'),
      variant: 'destructive',
    });
    if (!ok) return;
    await updateField({ status: forceCloseStatus, force: true });
  };

  // ── Delete
  const handleDelete = async () => {
    setMutationError(null);
    try {
      await deleteTask.mutateAsync(issueId);
      setShowDeleteDialog(false);
      navigate('/app/issues');
    } catch {
      setMutationError(t('taskDetail.deleteFailed'));
    }
  };

  return (
    <>
      <div
        className="ui-kbn ordo-detail"
        data-ai-page={AI_PAGE}
        data-ai-component={`${AI_PAGE}.shell`}
        data-ai-role="page"
      >
        <IssueDetailBar
          onDelete={() => setShowDeleteDialog(true)}
          aiId={AI_PAGE}
          backLabel={t('common.back')}
          breadcrumbs={[
            { label: t('flat.issues'), to: '/app/issues' },
            ...(project ? [{ label: project.name, to: `/app/projects/${task.projectId}` }] : []),
            { label: shortId },
          ]}
          actions={
            <>
              <FavoriteToggle label={task?.title ?? ''} />
              <SubscribeButton />
            </>
          }
          pager={
            task.projectId
              ? {
                  hasPrev: nav.hasPrev && !nav.isLoading,
                  hasNext: nav.hasNext && !nav.isLoading,
                  onPrev: () => nav.prevId && navigate(`/app/issues/${nav.prevId}`),
                  onNext: () => nav.nextId && navigate(`/app/issues/${nav.nextId}`),
                  position: nav.currentPosition > 0 ? `${nav.currentPosition}/${nav.total}` : '—',
                }
              : undefined
          }
          sidebar={{ open: !asideHidden, onToggle: () => setAsideHidden((v) => !v) }}
        />

        <IssueDetailScreen
          shortId={shortId}
          hidden={asideHidden}
          label={t('taskDetail.propertiesLabel')}
          updated={formatDate(task.updatedAt)}
          fields={
            <>
              <IssueField label={t('common.status')}>
                <CapsuleSelect
                  kanban
                  value={task.status}
                  active
                  placeholder={t('flat.state_' + task.status, task.status)}
                  options={statusOptions}
                  onChange={(v) => updateField({ status: v || 'todo' })}
                />
                {showExecutionSignal && (
                  <div className="mt-1 flex flex-col items-end gap-1">
                    {activeExecutionCount > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-accent-orange/10 px-2 py-0.5 text-3xs text-accent-orange">
                        <ListChecks className="size-3 shrink-0" />
                        {t('taskDetail.execItemsActive', { count: activeExecutionCount })}
                      </span>
                    )}
                    {activeExecutionCount === 0 && allExecutionsCompleted && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-accent-green/10 px-2 py-0.5 text-3xs text-accent-green">
                        <CheckCircle2 className="size-3 shrink-0" />
                        {t('taskDetail.execItemsReadyToClose')}
                      </span>
                    )}
                    {forceCloseStatus && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-destructive/40 bg-destructive/10 px-2 py-0.5 text-3xs text-destructive">
                        <span className="max-w-40 truncate">{t('taskDetail.execItemsForceCloseHint')}</span>
                        <button
                          type="button"
                          onClick={() => void handleForceClose()}
                          className="shrink-0 font-semibold underline underline-offset-2 transition-opacity hover:opacity-80"
                        >
                          {t('taskDetail.execItemsForceClose')}
                        </button>
                      </span>
                    )}
                  </div>
                )}
              </IssueField>

              <IssueField label={t('taskDetail.priorityLabel')}>
                <CapsuleSelect
                  kanban
                  value={task.priority}
                  active
                  placeholder={t('common.none')}
                  options={priorityOptions}
                  onChange={(v) => updateField({ priority: (v || 'medium') as TaskPriority })}
                />
              </IssueField>

              <IssueField label={t('taskDetail.assigneeLabel')}>
                <CapsuleSelect
                  kanban
                  value={currentAssigneeId}
                  active={!!currentAssigneeId}
                  placeholder={t('taskDetail.unassigned')}
                  contentClassName="w-60"
                  options={members.map((m) => ({
                    value: m.id,
                    label:
                      m.type === 'ai_agent'
                        ? `${m.displayName || m.handle} (AI)`
                        : m.displayName || m.handle,
                    icon: <MemberAvatar name={m.displayName || m.handle} avatarUrl={m.avatarUrl} />,
                  }))}
                  onChange={(v) => void assigneeSync.assignTo(v || undefined)}
                />
              </IssueField>

              <IssueField label={t('taskDetail.projectLabel')}>
                <CapsuleSelect
                  kanban
                  value={currentProjectId}
                  active={!!currentProjectId}
                  placeholder={t('taskDetail.inbox')}
                  options={projectList.map((p) => ({
                    value: p.id,
                    label: p.name,
                    icon: <Flag className="size-3.5 text-accent-blue" />,
                  }))}
                  onChange={(v) => updateField({ projectId: v || null })}
                />
              </IssueField>

              <IssueField label={t('taskDetail.milestoneLabel')}>
                <CapsuleSelect
                  kanban
                  value={currentMilestoneId}
                  active={!!currentMilestoneId}
                  placeholder={t('common.none')}
                  options={milestones.map((m) => ({
                    value: m.id,
                    label: m.name,
                  }))}
                  onChange={(v) => updateField({ milestoneId: v || null })}
                />
              </IssueField>

              <IssueField label={t('taskDetail.labelsLabel')}>
                <CapsuleSelect
                  kanban
                  value={currentTagId}
                  active={currentLabelIds.length > 0}
                  placeholder={
                    currentLabelIds.length > 0
                      ? `${currentTag?.name}${currentLabelIds.length > 1 ? ` +${currentLabelIds.length - 1}` : ''}`
                      : t('common.none')
                  }
                  options={tags.map((tg) => ({
                    value: tg.id,
                    label: tg.name,
                    icon: tg.color ? (
                      <span
                        className="inline-block size-2.5 rounded-full"
                        style={{ backgroundColor: tg.color }}
                      />
                    ) : undefined,
                  }))}
                  onChange={(v) => updateField({ tags: v ? [v] : [] })}
                />
              </IssueField>

              <IssueField label={t('taskDetail.dueDateLabel')}>
                <DateCapsuleField
                  value={dueDate}
                  placeholder={t('common.none')}
                  clearLabel={t('taskDetail.clearDueDate')}
                  onChange={(v) => updateField({ dueDate: v || null })}
                />
              </IssueField>
            </>
          }
          secondary={
            <>
              {task.projectId && githubIntegration ? (
                <AsidePanel title={t('taskDetail.externalSection')} icon={<Blocks className="size-3" />}>
                  {/* GitHub PR 跟踪以嵌入子卡归入外部集成（配置存在时显示）；
                        Linear 面板/冲突解决已随 Linear 集成退役（2026-12） */}
                  {githubIntegration && (
                    <GithubPanelEmbedded
                      integrationId={githubIntegration.id}
                      repoFullName={
                        (project as unknown as { repositoryFullName?: string } | null)?.repositoryFullName
                      }
                    />
                  )}
                </AsidePanel>
              ) : null}

              {/* ─── 验收契约 ─── */}
              <AsidePanel
                title={t('taskDetail.acceptanceContract')}
                icon={<CheckCircle2 className="size-3" />}
                iconClassName="text-accent-purple"
                action={
                  acceptances.length > 0 ? (
                    <span className="text-3xs text-muted-foreground">({acceptances.length})</span>
                  ) : undefined
                }
              >
                <CompletionReview issueId={task.id} acceptances={acceptances} />
              </AsidePanel>
            </>
          }
        >
          {mutationError && (
            <div
              role="alert"
              className="mb-3 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {mutationError}
            </div>
          )}

          <IssueDetailHeading
            title={task.title}
            titleKey={`title-${task.id}`}
            placeholder={t('taskDetail.unnamedTitle')}
            onTitleChange={persistTitle}
            left={<IssueTypeSwitcher task={task} onChanged={invalidateActivities} />}
            parentIssue={
              task.parentIssueId ? { id: task.parentIssueId, title: parentTask?.title } : undefined
            }
            meta={
              <>
                <span>
                  {t('common.createdAt')} {formatDate(task.createdAt)}
                </span>
              </>
            }
          />

          <section className="ordo-detail-description" aria-label={t('taskDetail.description')}>
            <MarkdownLiveEditor
              value={descriptionDraft ?? task.description ?? ''}
              onChange={(v) => {
                descSuppressRef.current = false;
                setDescriptionDraft(v);
                persistDescription(v);
              }}
              placeholder={t('taskDetail.addDescription')}
              className="w-full"
              maxHeight={320}
            />
          </section>
          <IssueChecklist items={task.todoItems} />
          <CustomFieldsPanel
            key={task.id}
            issueId={task.id}
            typeId={task.typeId}
            customFields={task.customFields}
          />

          {/* 验收契约只读回显（P1-9）：标准条目提升到正文区，编辑仍走右栏
                  「验收契约」卡——「编辑」轻链接仅展开右栏；数据复用既有 acceptance 查询 */}
          <AcceptanceCriteriaPreview acceptances={acceptances} onOpenEditor={() => setAsideHidden(false)} />

          {/* 依赖关系（P1-17）：blocked by / blocks 双向只读列表，条目跳转对应工单；
                  数据由 useTaskDetail 响应直传（dependencies/blockedBy），双向皆空不渲染 */}
          <IssueDependenciesSection dependencies={task.dependencies} blockedBy={task.blockedBy} />

          <div className="ordo-detail-sub">
            <SubTaskSection
              parentIssueId={task.id}
              projectId={task.projectId}
              defaultStatus={task.status}
              defaultPriority={task.priority}
              defaultAssigneeId={task.assignee?.id}
              metadata={task.metadata}
            />
          </div>

          <div className="ordo-detail-related">
            <ExecutionItemsPanel issueId={task.id} projectId={task.projectId} />
            {task.projectId && <ArtifactSection projectId={task.projectId} issueId={task.id} />}
          </div>

          <div className="ordo-detail-feed">
            <ActivityFeed entityType={activityEntityType} entityId={issueId} />
          </div>
        </IssueDetailScreen>
      </div>

      {/* ─── Delete dialog ─── */}
      <Dialog
        open={showDeleteDialog}
        onOpenChange={setShowDeleteDialog}
        title={t('taskDetail.deleteTitle')}
        description={t('taskDetail.deleteConfirm', { title: task.title })}
        footer={
          <>
            <Button variant="secondary" onClick={() => setShowDeleteDialog(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="destructive"
              data-ai-action="task.task-detail.delete.confirm"
              onClick={handleDelete}
              disabled={deleteTask.isPending}
            >
              {deleteTask.isPending ? <Spinner className="size-3 text-inherit" /> : t('common.delete')}
            </Button>
          </>
        }
      ></Dialog>
    </>
  );
}

// ===== SubTask Section（底框状态图标 + 标签 + 优先级 + 负责人） =====

function SubTaskSection({
  parentIssueId,
  projectId,
  defaultStatus,
  defaultPriority,
  defaultAssigneeId,
  metadata,
}: {
  parentIssueId: string;
  projectId: string | null | undefined;
  defaultStatus: string;
  defaultPriority: string;
  defaultAssigneeId?: string;
  metadata?: Record<string, unknown> | null;
}) {
  const { t } = useTranslation();
  const { data: subIssues = [], isLoading } = useSubTasks(parentIssueId);
  const createSubTask = useCreateSubTask({ silent: true });
  const updateParent = useUpdateTask();
  const proposal = getIssueSplitProposal(metadata);
  const [collapsed, setCollapsed] = useState(false);
  const [subOpen, setSubOpen] = useState(false);
  const [subTitle, setSubTitle] = useState('');
  const [subDesc, setSubDesc] = useState('');
  const [mutationError, setMutationError] = useState<string | null>(null);

  // 新拆分批到达自动展开分区（用户可能收着子任务区）
  const proposalBatchId = proposal?.batchId;
  useEffect(() => {
    if (proposalBatchId) setCollapsed(false);
  }, [proposalBatchId]);

  const doneCount = subIssues.filter((st) => st.status === 'done').length;

  const handleSave = async () => {
    if (!subTitle.trim()) return;
    setMutationError(null);
    try {
      await createSubTask.mutateAsync({
        title: subTitle.trim(),
        description: subDesc.trim() || undefined,
        parentIssueId,
        projectId: projectId ?? undefined,
        type: 'task',
        status: defaultStatus,
        priority: defaultPriority as TaskPriority,
        assigneeId: defaultAssigneeId,
      });
      setSubOpen(false);
      setSubTitle('');
      setSubDesc('');
    } catch {
      setMutationError(t('taskDetail.createSubtaskFailed'));
    }
  };

  // ── AI 拆分建议批：确认=走既有 createSubTask 落库后出批；忽略=直接出批；清空=撤批。
  //    批数据整体存父工单 metadata（不产生真实子任务行，不污染看板与进度统计）
  const persistProposal = async (next: IssueSplitProposal['subtasks'] | null) => {
    const nextMetadata = { ...(metadata ?? {}) };
    if (proposal && next && next.length > 0) {
      nextMetadata.splitProposal = { ...proposal, subtasks: next };
    } else {
      delete nextMetadata.splitProposal;
    }
    try {
      await updateParent.mutateAsync({
        issueId: parentIssueId,
        data: { metadata: nextMetadata },
      });
    } catch {
      setMutationError(t('taskDetail.splitUpdateFailed'));
    }
  };

  const createFromProposal = (item: IssueSplitProposal['subtasks'][number]) =>
    createSubTask.mutateAsync({
      title: item.title,
      description: item.description,
      parentIssueId,
      projectId: projectId ?? undefined,
      type: 'task',
      status: defaultStatus,
      priority: defaultPriority as TaskPriority,
      assigneeId: defaultAssigneeId,
    });

  const confirmProposalItem = async (index: number) => {
    if (!proposal) return;
    const remaining = proposal.subtasks.filter((_, i) => i !== index);
    try {
      await createFromProposal(proposal.subtasks[index]);
    } catch {
      setMutationError(t('taskDetail.splitCreateFailed'));
      return;
    }
    await persistProposal(remaining);
  };

  const confirmAllProposals = async () => {
    if (!proposal) return;
    const remaining = [...proposal.subtasks];
    while (remaining.length > 0) {
      try {
        await createFromProposal(remaining[0]);
      } catch {
        setMutationError(t('taskDetail.splitCreateFailed'));
        await persistProposal(remaining);
        return;
      }
      remaining.shift();
    }
    await persistProposal(null);
  };

  const dismissProposalItem = async (index: number) => {
    if (!proposal) return;
    await persistProposal(proposal.subtasks.filter((_, i) => i !== index));
  };

  const dismissAllProposals = async () => {
    await persistProposal(null);
  };

  return (
    <ODetailSection
      icon={<ListChecks className="size-3.5" />}
      title={t('taskDetail.subtasks')}
      count={subIssues.length > 0 ? `${doneCount}/${subIssues.length}` : undefined}
      action={
        <button
          type="button"
          onClick={() => {
            setCollapsed(false);
            setSubOpen((v) => !v);
          }}
          className="size-6 inline-flex items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
          title={subOpen ? t('taskDetail.collapse') : t('taskDetail.addSubtask')}
        >
          {subOpen ? <Plus className="size-3.5 rotate-45" /> : <Plus className="size-3.5" />}
        </button>
      }
      collapsed={collapsed}
      onToggle={() => setCollapsed((v) => !v)}
    >
      {/* AI 拆分待确认建议批：确认/忽略逐条处理，清空自动撤批（不产生真实工单行） */}
      {proposal && (
        <div className="px-6 pb-2">
          <div className="rounded-lg border border-border bg-muted/20 overflow-hidden">
            <div className="flex items-center justify-between gap-2 px-3 py-2">
              <span className="flex min-w-0 items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <Sparkles className="size-3.5 shrink-0 text-accent-purple" />
                {t('taskDetail.splitPendingTitle', { count: proposal.subtasks.length })}
              </span>
              <div className="flex shrink-0 items-center gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={createSubTask.isPending || updateParent.isPending}
                  onClick={() => void confirmAllProposals()}
                >
                  {t('taskDetail.splitAcceptAll')}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={updateParent.isPending}
                  onClick={() => void dismissAllProposals()}
                >
                  {t('taskDetail.splitDismissAll')}
                </Button>
              </div>
            </div>
            {proposal.subtasks.map((item, index) => (
              <div
                key={`${proposal.batchId}-${index}`}
                className="group flex items-start gap-2 border-t border-border/60 px-3 py-2"
              >
                <div className="min-w-0 flex-1">
                  <div className="break-words text-sm leading-relaxed">{item.title}</div>
                  {item.description && (
                    <div className="break-words text-xs text-muted-foreground">{item.description}</div>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={<HugeiconsIcon icon={Tick02Icon} size={14} />}
                    title={t('taskDetail.splitAccept')}
                    aria-label={t('taskDetail.splitAccept')}
                    disabled={createSubTask.isPending}
                    onClick={() => void confirmProposalItem(index)}
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={<HugeiconsIcon icon={Cancel01Icon} size={14} />}
                    title={t('taskDetail.splitDismiss')}
                    aria-label={t('taskDetail.splitDismiss')}
                    disabled={updateParent.isPending}
                    onClick={() => void dismissProposalItem(index)}
                  />
                </div>
              </div>
            ))}
            {mutationError && (
              <div className="border-t border-border/60 px-3 py-2 text-xs text-destructive">
                {mutationError}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Sub-task list */}
      {isLoading ? (
        <div className="flex items-center gap-2 px-6 pb-2 text-xs text-muted-foreground">
          <Spinner className="size-3 text-inherit" />
          {t('common.loading')}
        </div>
      ) : subIssues.length > 0 ? (
        <div className="px-6 pb-1 flex flex-col gap-0.5">
          {subIssues.map((st) => {
            const visual = TASK_STATUS_VISUALS[st.status] ?? TASK_STATUS_VISUALS.todo;
            const priorityVisual = PRIORITY_VISUALS[st.priority] ?? null;
            const firstTag = st.issueTags?.[0]?.tag;
            return (
              <Link
                key={st.id}
                to={`/app/issues/${st.id}`}
                className="flex items-center gap-2 px-2 py-1 rounded-lg hover:bg-muted/40 transition-colors group"
              >
                <StatusIconFrame
                  icon={visual.icon}
                  tone={visual.tone}
                  size="sm"
                  spin={visual.icon === TASK_STATUS_VISUALS.in_progress.icon}
                />
                <span className="flex-1 text-sm truncate group-hover:text-primary transition-colors">
                  {st.title}
                </span>
                {firstTag && (
                  <span className="hidden sm:inline-flex items-center gap-1 rounded-full border border-border bg-muted/40 px-2 py-0.5 text-2xs text-muted-foreground shrink-0">
                    {firstTag.color && (
                      <span className="size-1.5 rounded-full" style={{ backgroundColor: firstTag.color }} />
                    )}
                    {firstTag.name}
                  </span>
                )}
                {priorityVisual && (
                  <priorityVisual.icon
                    className={cn('size-3.5 shrink-0', TONE_TEXT_CLASS[priorityVisual.tone])}
                  />
                )}
                {st.dueDate && (
                  <span className="text-3xs text-muted-foreground shrink-0">
                    {formatDateShort(st.dueDate)}
                  </span>
                )}
                {st.assignee && (
                  <MemberAvatar
                    name={st.assignee.displayName || st.assignee.username}
                    avatarUrl={st.assignee.avatarUrl}
                  />
                )}
              </Link>
            );
          })}
        </div>
      ) : null}

      {/* Create sub-task form（创建卡形态） */}
      {subOpen && (
        <div className="px-6 pb-4">
          <div className="rounded-lg border border-border bg-muted/20 overflow-hidden">
            <div className="p-3 flex flex-col gap-2">
              <AutoSizeTextarea editor={false}
                autoFocus
                rows={1}
                placeholder={t('taskDetail.subtaskTitle')}
                value={subTitle}
                onChange={(e) => setSubTitle(e.target.value)}
                className="w-full text-sm font-semibold placeholder:text-muted-foreground/50 focus-visible:ring-0"
              />
              <AutoSizeTextarea editor={false}
                rows={1}
                placeholder={t('taskDetail.addDescription')}
                value={subDesc}
                onChange={(e) => setSubDesc(e.target.value)}
                className="w-full text-xs font-normal placeholder:text-muted-foreground/50 focus-visible:ring-0"
              />
            </div>
            {mutationError && <div className="mx-3 mb-2 text-xs text-destructive">{mutationError}</div>}
            <div className="px-3 pb-3 flex justify-end gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSubOpen(false);
                  setSubTitle('');
                  setSubDesc('');
                }}
              >
                {t('common.cancel')}
              </Button>
              <Button size="sm" onClick={handleSave} disabled={!subTitle.trim() || createSubTask.isPending}>
                {createSubTask.isPending ? (
                  <Spinner className="size-3 text-inherit" />
                ) : (
                  t('taskDetail.saveSubtask')
                )}
              </Button>
            </div>
          </div>
        </div>
      )}
    </ODetailSection>
  );
}

// ===== Custom Fields（正文分区：IssueType fieldSchema 驱动的自定义字段查看 / 编辑） =====

function CustomFieldsPanel({
  issueId,
  typeId,
  customFields,
}: {
  issueId: string;
  typeId?: string | null;
  customFields?: Record<string, unknown> | null;
}) {
  const { t } = useTranslation();
  // 类型 fieldSchema 定义（byId 取自 issue-types 查询缓存）
  const { byId } = useIssueTypes();
  const updateTask = useUpdateTask();
  const [collapsed, setCollapsed] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Record<string, unknown>>({});
  const schema = useMemo(
    () =>
      ((typeId ? byId.get(typeId)?.fieldSchema : null) ?? [])
        .map((field) => ({ ...field }))
        .sort((a, b) => (a.order ?? 100) - (b.order ?? 100)),
    [typeId, byId],
  );

  // 类型未定义 fieldSchema 时整块不渲染
  if (schema.length === 0) return null;

  // 编辑草稿只含 schema 键：保存提交完整键集（服务端顶层键合并、null 删除语义）
  const startEdit = () => {
    setDraft(Object.fromEntries(schema.map((field) => [field.key, customFields?.[field.key] ?? null])));
    setEditing(true);
    setCollapsed(false);
  };

  const handleSave = async () => {
    try {
      await updateTask.mutateAsync({ issueId, data: { customFields: draft } });
      setEditing(false);
    } catch {
      // 失败提示由 useUpdateTask 的 onError toast 呈现，保持编辑态便于修正
    }
  };

  return (
    <ODetailSection
      icon={<ListTree className="size-3.5" />}
      title={t('taskDetail.customFields')}
      count={`(${schema.length})`}
      action={
        !editing && (
          <Button
            variant="ghost"
            size="sm"
            icon={<HugeiconsIcon icon={PencilEdit02Icon} size={14} />}
            title={t('common.edit')}
            aria-label={t('common.edit')}
            onClick={startEdit}
          />
        )
      }
      collapsed={collapsed}
      onToggle={() => setCollapsed((v) => !v)}
      contentClassName="px-6 pb-2 flex flex-col"
    >
      {schema.map((field) => {
        const text = formatCustomFieldValue(customFields?.[field.key]);
        return (
          <div key={field.key} className="flex items-start justify-between gap-3 px-2 py-1.5 text-xs">
            <span className="shrink-0 text-muted-foreground">{field.label}</span>
            <span className="min-w-0 flex-1 break-words text-right text-foreground">{text || '-'}</span>
          </div>
        );
      })}

      {/* 批量编辑弹窗（F3.6 表单容器铁律：多字段实体修改走模态 Dialog） */}
      <Dialog
        open={editing}
        onOpenChange={(open) => {
          if (!open) setEditing(false);
        }}
        width={512}
        title={t('taskDetail.customFields')}
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setEditing(false)}>
              {t('common.cancel')}
            </Button>
            <Button size="sm" onClick={() => void handleSave()} disabled={updateTask.isPending}>
              {updateTask.isPending ? <Spinner className="size-3 text-inherit" /> : t('common.save')}
            </Button>
          </>
        }
      >
        <CustomFieldsSection
          fields={schema}
          values={draft}
          onChange={(key, value) => setDraft((prev) => ({ ...prev, [key]: value }))}
        />
      </Dialog>
    </ODetailSection>
  );
}
