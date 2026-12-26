/**
 * BugDetailPage - Bug 详情页（与 TaskDetailPage 同一套改版；批 7 affectui screens 化重写）
 *
 * - Header: OSubPageToolbar（面包屑 + prev/next 导航 + 收藏 + 侧栏开关；screens 安静语言）
 * - Main: 底框状态图标 + 标题(热编辑) + 元信息 + 描述(markdown 查看/热编辑)
 *         + Bug 专属信息 + 关联文档 + Activity 动态(评论/表情)
 * - Right (360px): 操作条(删除) + Properties(含 Severity) + 关联文档
 * 骨架清偿：DetailPageFrame / SubPageToolbar / SidebarButton* / PageShell 全部退役——
 * 双栏框架以 screens 版式 flex 内联重建（主区自滚动 + max-w-4xl 居中 + 右栏 360px
 * 发丝边框，滚动行为零回退）；分区改 hairline + 安静小节标题。
 */
import { useState, useEffect, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  AlignLeft,
  CalendarIcon,
  Diamond as DiamondIcon,
  FileText,
  Flag,
  SlidersHorizontal,
  Tag,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { Spinner } from '@/components/aui/spinner';
import { OSubPageToolbar } from '@/components/aui/o-subpage-toolbar';
import { EntityIcon } from '@/shared/entity-icons/entity-icons';
import { FavoriteToggle } from '@/shared/components/favorite-toggle';
import { SubscribeButton } from '@/shared/subscription/subscribe-button';
import { MarkdownView } from '@/shared/components/markdown-view';
import { Button } from '@/components/aui/button';
import {
  Dialog,
} from '@/components/aui/dialog';
import {
  CapsuleSelect, DateCapsuleField,
  PropertyRow, PropsCard, MemberAvatar,
} from '@/shared/components/property-panel';
import { StatusIconFrame } from '@/shared/status/status-icon-frame';
import { MarkdownLiveEditor } from '@/shared/components/markdown-live-editor';
import {
  TONE_TEXT_CLASS,
  PRIORITY_VISUALS,
  TASK_STATUS_VISUALS,
} from '@/shared/status/status-visuals';
import {
  useTaskDetail, useUpdateTask, useDeleteTask,
  useProjectMilestones,
} from '../hooks/use-project-tasks';
import { useAssigneeSync } from '../hooks/use-assignee-sync';
import { type UpdateTaskRequest, type TaskPriority, type BugSeverity } from '../api/issue-api';
import { useProjectDetail } from '@/modules/project/hooks/use-project-detail';
import { useProjectList } from '@/modules/project/hooks/use-project-list';
import { useMembers } from '@/modules/team-member/hooks';
import { useTags } from '@/modules/core-config/hooks/use-metadata';
import { cn } from '@/lib/utils';
import { formatDate } from '@/lib/format';
import { useTabs } from '@/shared/tabs/tabs-context';
import { useDebouncedCallback } from '@/shared/hooks/use-debounced-callback';
import { useEntityNavigation } from '@/shared/hooks/use-entity-navigation';
import { ArtifactSection } from '@/shared/components/artifact/artifact-section';
import { IssueDetailHeading } from '../components/issue-detail-heading';
import { ActivityFeed } from '@/modules/activity';
import { useSetViewingContext } from '@/shared/viewing-context';
import { useTranslation } from 'react-i18next';

const AI_PAGE = 'bugs.bug-detail';

const SEVERITY_LABEL_KEYS = {
  critical: 'bugDetail.severityS0',
  high: 'bugDetail.severityS1',
  medium: 'bugDetail.severityS2',
  low: 'bugDetail.severityS3',
} as const;

const SEVERITY_TONES: Record<BugSeverity, string> = {
  critical: 'text-accent-red',
  high: 'text-accent-orange',
  medium: 'text-accent-yellow',
  low: 'text-accent-green',
};

/** 页面级居中提示（PageShell 守卫态替代：自管滚动骨架同构） */
function DetailGuard({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="flex min-h-0 flex-1 flex-col overflow-hidden bg-content-bg text-content-text"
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

export function BugDetailPage() {
  const navigate = useNavigate();
  const { bugId } = useParams<{ bugId: string }>();
  const { updateTabByPath } = useTabs();
  const { t } = useTranslation();

  const [propsCollapsed, setPropsCollapsed] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [mutationError, setMutationError] = useState<string | null>(null);
  // 右栏隐藏态受控（Frame 双模）
  const [asideHidden, setAsideHidden] = useState(false);

  const { data: bug, isLoading: bugLoading } = useTaskDetail(bugId);
  // 向 AI 助手侧边栏上报「正在查看」上下文（卸载自动清除）
  useSetViewingContext(bug ? { type: 'bug', id: bug.id, title: bug.title } : null);
  const queryClient = useQueryClient();
  const { data: project } = useProjectDetail(bug?.projectId);
  // 父任务（标题下方来源行，复用 query 缓存）
  const { data: parentTask } = useTaskDetail(bug?.parentIssueId ?? undefined);
  const { data: projectListResp } = useProjectList();
  const projectList = useMemo(() => projectListResp?.items ?? [], [projectListResp]);
  const { data: milestones = [] } = useProjectMilestones(bug?.projectId);
  // 负责人可选全仓注册成员（人 + AI），不要求项目绑定
  const { data: allMembers } = useMembers({ limit: 200 });
  const members = allMembers?.items ?? [];
  // V3 主负责人：真相源 TaskAssignee（Member 口径），经 useAssigneeSync 保存
  const assigneeSync = useAssigneeSync(bug?.id);
  const { data: tags = [] } = useTags(bug?.projectId, 'bug');

  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();

  const nav = useEntityNavigation(bug?.projectId ?? null, bugId, 'bug');

  // 同步 Tab 标题与状态图标
  useEffect(() => {
    if (!bugId || !bug?.title) return;
    const statusIcon = TASK_STATUS_VISUALS[bug.status]?.icon;
    updateTabByPath(`/app/bugs/${bugId}`, {
      title: bug.title,
      titleKey: undefined,
      statusIcon,
    });
  }, [bug?.title, bug?.status, bugId, updateTabByPath]);

  // Hot-edit（保存成功后局部刷新动态时间线）
  const invalidateActivities = () => {
    if (!bugId) return;
    queryClient.invalidateQueries({ queryKey: ['activities', bugId] });
  };

  const persistTitle = useDebouncedCallback(async (value: string) => {
    if (!bugId) return;
    const trimmed = value.trim();
    if (!trimmed || trimmed === bug?.title) return;
    setMutationError(null);
    try {
      await updateTask.mutateAsync({ issueId: bugId, data: { title: trimmed } });
      invalidateActivities();
    } catch {
      setMutationError(t('bugDetail.titleSaveFailed'));
    }
  }, 1500);

  const persistDescription = useDebouncedCallback(async (value: string) => {
    if (!bugId) return;
    if ((value || '') === (bug?.description || '')) return;
    setMutationError(null);
    try {
      await updateTask.mutateAsync({ issueId: bugId, data: { description: value } });
      invalidateActivities();
    } catch {
      setMutationError(t('bugDetail.descSaveFailed'));
    }
  }, 1500);

  // 描述本地草稿（块级所见即所得，切 bug 时重置）
  const [descriptionDraft, setDescriptionDraft] = useState<string | null>(null);
  const [prevBugId, setPrevBugId] = useState(bug?.id);
  if (prevBugId !== bug?.id) {
    setPrevBugId(bug?.id);
    setDescriptionDraft(null);
  }

  if (!bugId) {
    return <DetailGuard>{t('bugDetail.notExists')}</DetailGuard>;
  }
  if (bugLoading) {
    return (
      <DetailGuard>
        <Spinner className="mr-2 size-4 text-inherit" />
        {t('common.loading')}
      </DetailGuard>
    );
  }
  if (!bug) {
    return <DetailGuard>{t('bugDetail.notFound')}</DetailGuard>;
  }

  const statusVisual = TASK_STATUS_VISUALS[bug.status] ?? TASK_STATUS_VISUALS.todo;
  const severity = (bug.severity || 'medium') as BugSeverity;
  const priorityVisual = PRIORITY_VISUALS[bug.priority] ?? PRIORITY_VISUALS.medium;

  const shortId = bug.shortId || bug.id.slice(0, 8);
  const currentAssigneeId = assigneeSync.primary?.memberId ?? bug.assignee?.id ?? '';
  const currentProjectId = bug.projectId ?? '';
  const currentMilestoneId = bug.milestoneId ?? '';
  const currentLabelIds = (bug.issueTags ?? []).map((t) => t.tag.id);
  const currentTag = bug.issueTags?.[0]?.tag;
  const currentTagId = currentTag?.id ?? '';
  const dueDate = bug.dueDate ? bug.dueDate.split('T')[0] : '';

  const statusOptions = Object.entries(TASK_STATUS_VISUALS).map(([value, visual]) => ({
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
  }));

  const priorityOptions = Object.entries(PRIORITY_VISUALS)
    .filter(([value]) => value !== 'urgent')
    .map(([value, visual]) => ({
      value,
      label: t(visual.labelKey),
      icon: <visual.icon className={cn('size-3.5', TONE_TEXT_CLASS[visual.tone])} />,
    }));

  const severityOptions = (Object.keys(SEVERITY_LABEL_KEYS) as BugSeverity[]).map((value) => ({
    value,
    label: t(SEVERITY_LABEL_KEYS[value]),
    icon: <span className={cn('inline-block size-2.5 rounded-full bg-current', SEVERITY_TONES[value])} />,
  }));

  const updateField = async (patch: Partial<UpdateTaskRequest> & { projectId?: string | null }) => {
    setMutationError(null);
    try {
      await updateTask.mutateAsync({ issueId: bugId, data: patch });
      invalidateActivities();
    } catch {
      setMutationError(t('bugDetail.updateFailed'));
    }
  };

  const handleDelete = async () => {
    setMutationError(null);
    try {
      await deleteTask.mutateAsync(bugId);
      setShowDeleteDialog(false);
      navigate('/app/bugs');
    } catch {
      setMutationError(t('bugDetail.deleteFailed'));
    }
  };

  return (
    <>
      <div
        className="flex min-h-0 flex-1 flex-col overflow-hidden bg-content-bg text-content-text"
        data-ai-page={AI_PAGE}
        data-ai-component={`${AI_PAGE}.shell`}
        data-ai-role="page"
      >
        <OSubPageToolbar
          aiId={AI_PAGE}
          backLabel={t('common.back')}
          breadcrumbs={[
            { label: t('task.bug.title'), to: '/app/bugs' },
            ...(project ? [{ label: project.name, to: `/app/projects/${bug.projectId}` }] : []),
            { label: shortId },
          ]}
          titleIcon={<EntityIcon entity="bug" />}
          actions={<>
            <FavoriteToggle label={bug?.title ?? ''} />
            <SubscribeButton />
          </>}
          pager={
            bug.projectId
              ? {
                  hasPrev: nav.hasPrev && !nav.isLoading,
                  hasNext: nav.hasNext && !nav.isLoading,
                  onPrev: () => nav.prevId && navigate(`/app/bugs/${nav.prevId}`),
                  onNext: () => nav.nextId && navigate(`/app/bugs/${nav.nextId}`),
                  position: nav.currentPosition > 0 ? `${nav.currentPosition}/${nav.total}` : '—',
                }
              : undefined
          }
          sidebar={{ open: !asideHidden, onToggle: () => setAsideHidden((v) => !v) }}
        />

        {/* 双栏：主区自滚动 + 居中宽档；右栏 360px 发丝边框（screens 详情母版） */}
        <div className="flex min-h-0 flex-1 overflow-hidden">
          <div className="flex min-w-0 flex-1 flex-col overflow-y-auto">
            <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col">
              {mutationError && (
                <div className="mx-6 mt-3 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                  {mutationError}
                </div>
              )}

              {/* Title：状态框 + 热编辑标题 + 来源行 + 元信息行（Heading 件收编） */}
              <IssueDetailHeading
                title={bug.title}
                titleKey={`bug-title-${bug.id}`}
                placeholder={t('bugDetail.unnamedTitle')}
                onTitleChange={persistTitle}
                statusVisual={statusVisual}
                parentIssue={
                  bug.parentIssueId
                    ? { id: bug.parentIssueId, title: parentTask?.title }
                    : undefined
                }
                meta={
                  <>
                    <span className="font-mono">{shortId}</span>
                    <span className="opacity-50">•</span>
                    <span>{t('common.createdAt')} {formatDate(bug.createdAt)}</span>
                  </>
                }
              />

              {/* Description: 块级所见即所得（点哪编哪、输入与渲染同屏，与任务详情页一致） */}
              <section className="shrink-0 border-t border-border/60 px-6 pb-4 pt-3">
                <div className="mb-2 flex items-center gap-2 text-xs font-medium text-muted-foreground">
                  <AlignLeft className="size-3.5" />
                  <span>{t('bugDetail.description')}</span>
                </div>
                <MarkdownLiveEditor
                  value={descriptionDraft ?? bug.description ?? ''}
                  onChange={(v) => {
                    setDescriptionDraft(v);
                    persistDescription(v);
                  }}
                  placeholder={t('bugDetail.addDescription')}
                  className="w-full"
                  maxHeight={320}
                />
              </section>

              {/* Bug specific info（hairline 分区 + 安静小节标题） */}
              <section className="shrink-0 border-t border-border/60 px-6 py-4">
                <h3 className="mb-3 flex items-center gap-2 text-xs font-medium text-muted-foreground">
                  <FileText className="size-3.5" />
                  {t('bugDetail.infoTitle')}
                </h3>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted-foreground">{t('bugDetail.expectedResult')}</label>
                    <MarkdownView
                      content={bug.bugExpectedResult || `*${t('bugDetail.emptyValue')}*`}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted-foreground">{t('bugDetail.actualResult')}</label>
                    <MarkdownView
                      content={bug.bugActualResult || `*${t('bugDetail.emptyValue')}*`}
                    />
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-4">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted-foreground">{t('bugDetail.environment')}</label>
                    <p className="text-sm">{bug.bugEnvironment || '-'}</p>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted-foreground">{t('bugDetail.reproducibility')}</label>
                    <p className="text-sm">{bug.bugReproducibility || '-'}</p>
                  </div>
                </div>
              </section>

              {/* 产物区块（CAP-A-32）：上传附件 + AI 执行产出自动纳管，标准嵌入件 */}
              {bug.projectId && <ArtifactSection projectId={bug.projectId} issueId={bug.id} />}

              {/* Linked documents 已移至右侧栏 */}
              <div className="flex min-h-0 flex-1 flex-col px-6 py-4">
                <ActivityFeed entityType="bug" entityId={bugId} />
              </div>
            </div>
          </div>

          {!asideHidden && (
            <aside className="w-[360px] shrink-0 overflow-y-auto border-l border-border/60 bg-background/50 backdrop-blur-md">
              <div className="flex flex-col gap-3 px-3 py-3">
                {/* Top action bar — 靠右对齐 */}
                <div className="flex justify-end">
                  <Button
                    variant="ghost"
                    size="sm"
                    data-ai-action="bug.bug-detail.delete.click"
                    onClick={() => setShowDeleteDialog(true)}
                    className="text-destructive hover:text-destructive"
                  >
                    <Trash2 className="size-3.5" />
                    {t('common.delete')}
                  </Button>
                </div>

                <PropsCard
                  title={t('bugDetail.propertiesLabel')}
                  icon={<SlidersHorizontal className="size-3" />}
                  collapsed={propsCollapsed}
                  onToggleCollapse={() => setPropsCollapsed((v) => !v)}
                >
                  <PropertyRow
                    icon={<StatusIconFrame icon={statusVisual.icon} tone={statusVisual.tone} size="xs" spin={statusVisual.icon === TASK_STATUS_VISUALS.in_progress.icon} />}
                    label={t('common.status')}
                  >
                    <CapsuleSelect
                      value={bug.status}
                      active
                      placeholder={t('common.none')}
                      options={statusOptions}
                      onChange={(v) => updateField({ status: v || 'todo' })}
                    />
                  </PropertyRow>

                  <PropertyRow
                    icon={<span className={cn('inline-block size-2.5 rounded-full bg-current', SEVERITY_TONES[severity])} />}
                    label={t('bugDetail.severityLabel')}
                  >
                    <CapsuleSelect
                      value={severity}
                      active
                      options={severityOptions}
                      onChange={(v) => updateField({ severity: (v || 'medium') as BugSeverity })}
                    />
                  </PropertyRow>

                  <PropertyRow
                    icon={<priorityVisual.icon className={cn('size-3.5', TONE_TEXT_CLASS[priorityVisual.tone])} />}
                    label={t('bugDetail.priorityLabel')}
                  >
                    <CapsuleSelect
                      value={bug.priority}
                      active
                      placeholder={t('common.none')}
                      options={priorityOptions}
                      onChange={(v) => updateField({ priority: (v || 'medium') as TaskPriority })}
                    />
                  </PropertyRow>

                  <PropertyRow icon={<UserIcon className="size-3.5" />} label={t('bugDetail.assigneeLabel')}>
                    <CapsuleSelect
                      value={currentAssigneeId}
                      active={!!assigneeSync.primary}
                      placeholder={t('bugDetail.unassigned')}
                      contentClassName="w-60"
                      options={members.map((m) => ({
                        value: m.id,
                        label: m.type === 'ai_agent' ? `${m.displayName || m.handle} (AI)` : m.displayName || m.handle,
                        icon: <MemberAvatar name={m.displayName || m.handle} avatarUrl={m.avatarUrl} />,
                      }))}
                      onChange={(v) => void assigneeSync.assignTo(v || undefined)}
                    />
                  </PropertyRow>

                  <PropertyRow icon={<DiamondIcon className="size-3.5 text-accent-yellow" />} label={t('bugDetail.milestoneLabel')}>
                    <CapsuleSelect
                      value={currentMilestoneId}
                      active={!!currentMilestoneId}
                      placeholder={t('common.none')}
                      options={milestones.map((m) => ({
                        value: m.id,
                        label: m.name,
                      }))}
                      onChange={(v) => updateField({ milestoneId: v || null })}
                    />
                  </PropertyRow>

                  <PropertyRow icon={<Flag className="size-3.5" />} label={t('bugDetail.projectLabel')}>
                    <CapsuleSelect
                      value={currentProjectId}
                      active={!!currentProjectId}
                      placeholder={t('bugDetail.inbox')}
                      options={projectList.map((p) => ({
                        value: p.id,
                        label: p.name,
                        icon: <Flag className="size-3.5 text-accent-blue" />,
                      }))}
                      onChange={(v) => updateField({ projectId: v || null })}
                    />
                  </PropertyRow>

                  <PropertyRow icon={<Tag className="size-3.5" />} label={t('bugDetail.labelsLabel')}>
                    <CapsuleSelect
                      value={currentTagId}
                      active={currentLabelIds.length > 0}
                      placeholder={currentLabelIds.length > 0 ? `${currentTag?.name}${currentLabelIds.length > 1 ? ` +${currentLabelIds.length - 1}` : ''}` : t('common.none')}
                      options={tags.map((tg) => ({
                        value: tg.id,
                        label: tg.name,
                        icon: tg.color ? <span className="inline-block size-2.5 rounded-full" style={{ backgroundColor: tg.color }} /> : undefined,
                      }))}
                      onChange={(v) => updateField({ tags: v ? [v] : [] })}
                    />
                  </PropertyRow>

                  <PropertyRow icon={<CalendarIcon className="size-3.5" />} label={t('bugDetail.dueDateLabel')}>
                    <DateCapsuleField
                      value={dueDate}
                      placeholder={t('common.none')}
                      clearLabel={t('bugDetail.clearDueDate')}
                      onChange={(v) => updateField({ dueDate: v || null })}
                    />
                  </PropertyRow>
                </PropsCard>
              </div>
            </aside>
          )}
        </div>
      </div>

      {/* Delete dialog */}
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}
        title={t('bugDetail.deleteTitle')}
        description={t('bugDetail.deleteConfirm', { title: bug.title })}
        footer={
          <>
            <Button variant="secondary" onClick={() => setShowDeleteDialog(false)}>{t('common.cancel')}</Button>
            <Button variant="destructive" onClick={handleDelete} disabled={deleteTask.isPending}>
              {deleteTask.isPending ? <Spinner className="size-3 text-inherit" /> : t('common.delete')}
            </Button>
          </>
        }>
      </Dialog>
    </>
  );
}
