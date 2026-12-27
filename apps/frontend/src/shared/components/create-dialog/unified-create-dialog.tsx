import { TagField } from '@/shared/components/tag-field';
import './quick-create.css';
import { isMacPlatform } from '@/shared/hotkeys/hotkey-utils';
/**
 * UnifiedCreateDialog - 统一创建对话框主壳（CAP-A-18 / 批二拆分）
 *
 * 位置演进：原 components/ui/unified-create-dialog（2026-09-15 迁出 ui 原子层——
 * 本组件是跨模块业务复合件，反向依赖 issue/project 等模块 hooks，
 * 违反「components/ui 只放 UI 原子」的放置规范）。
 *
 * 批二拆分（方案 docs/roadmap/统一创建面板优化方案-2026-10-27.md §四）：
 * 主壳只保留 Dialog 骨架/Header/Footer、快捷键、脏确认与实体分发；
 * 每实体的表单值/提交/属性栏/主栏特有段聚合进
 * entity-templates/*-template.tsx（EntityAdapter 注册表），主壳零 switch 分发。
 * 死件清偿：Paperclip 假按钮与 dispatchStrategy/AgentPresenceBanner（纯 UI 摆设，
 * 用户裁决移除，随执行审批链支持后回归）已删。
 * ADR-023 定位重审：内置 AI 族退役——AI 双界面（自然语言草稿）、静默建议卡、
 * 模式穿梭钮与项目 grill 接管分支已一并摘除，仅保留手动表单流。
 *
 * 结构:
 * ┌─────────────────────────────────────────────────────────┐
 * │  Ordo  ›  [Task ▾]                    [panel][max][×]│  Header
 * ├──────────────────────────────────────────┬──────────────┤
 * │  Title (大字号)                          │ Properties   │
 * │  Description (无边框)                    │ ┌──────────┐ │
 * │  Extra fields (验收标准)                 │ │ 模板属性  │ │
 * ├──────────────────────────────────────────┴──────────────┤
 * │  [Create more ⬜]                      [Cancel][Create] │  Footer
 * └─────────────────────────────────────────────────────────┘
 *
 * 胶囊 (Capsule) 等原子一律取自 shared/components/property-panel（单一来源，
 * 与详情页属性面板共版，禁止在本文件重写原子）。
 */
import * as React from 'react';
import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useForm, useWatch, type UseFormReturn } from 'react-hook-form';
import { useQuery } from '@tanstack/react-query';
import {
  Dialog,
} from '@/components/aui/dialog';
import { Button } from '@/components/aui/button';
import { PropsCard, SubTaskCard } from '@/shared/components/property-panel';
import { Switch } from '@/components/aui/switch';
import { Alert, AlertDescription } from '@/components/aui/o-alert';
import {
  AlertDialog,
} from '@/components/aui/dialog';
import { useProjectList } from '@/modules/project/hooks/use-project-list';
import { useCreateProject } from '@/modules/project/hooks/use-project-mutations';
import { useCreateTask } from '@/modules/issue/hooks/use-project-tasks';
import { useCreateProjectMilestone } from '@/modules/project/hooks/use-project-dashboard-summary';
import { listProjectMembers } from '@/modules/team-member/api/team-member-api';
import { cn } from '@/lib/utils';
import { toast } from '@/components/aui/toaster';
import { type EntityKind } from '@/shared/entity-icons/entity-icons';
import {
  TASK_STATUS_VISUALS,
  PRIORITY_VISUALS,
  TONE_TEXT_CLASS,
} from '@/shared/status/status-visuals';
import type { TaskPriority } from '@/modules/issue/api/issue-api';
import {
  X,
  PanelRightClose,
  PanelRight,
  Maximize2,
  Minimize2,
  AlertCircle,
  Plus,
} from 'lucide-react';
import { Spinner } from '@/components/aui/spinner';
import { PropertyPillsBar } from './property-pills-bar';
import {
  DescriptionField,
  IconBtn,
  ProjectBreadcrumbSelector,
  TitleField,
  TypeSelector,
} from './panel-widgets';
import { ENTITY_ADAPTERS, ADAPTER_BY_TYPE, type CreateType, type TemplateCtx } from './entity-templates';

export type { CreateType } from './entity-templates';

export interface UnifiedCreateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultType?: CreateType;
  projectId?: string;
  /** 打开时预置的任务负责人（成员 id，用于成员卡「派发任务」等入口） */
  defaultAssigneeId?: string;
  onSuccess?: (type: CreateType, id: string) => void;
}

type AnyForm = UseFormReturn<Record<string, unknown>>;

// ============================================================================
// Main component
// ============================================================================

export function UnifiedCreateDialog({
  open, onOpenChange, defaultType = 'task', projectId, defaultAssigneeId, onSuccess,
}: UnifiedCreateDialogProps) {
  const [activeType, setActiveType] = useState<CreateType>(defaultType);
  const [error, setError] = useState<string | null>(null);

  // layout state
  const [showProps, setShowProps] = useState(false);
  const [propsCollapsed, setPropsCollapsed] = useState(false);
  const [maximized, setMaximized] = useState(false);
  const [createMore, setCreateMore] = useState(false);

  // subtask state（task 折叠子任务卡，提交时并入 todoItems）
  const [subOpen, setSubOpen] = useState(false);
  const [subTitle, setSubTitle] = useState('');
  const [subDesc, setSubDesc] = useState('');

  // 任务和缺陷分别保留要点，切换类型时不把草稿带进另一种工单。
  const [taskCriteria, setTaskCriteria] = useState<TemplateCtx['criteria']>([]);
  const [bugCriteria, setBugCriteria] = useState<TemplateCtx['criteria']>([]);
  const criteria = activeType === 'bug' ? bugCriteria : taskCriteria;
  const setCriteria = activeType === 'bug' ? setBugCriteria : setTaskCriteria;
  const labelInput = useRef<HTMLInputElement>(null);
  // 放大态：描述 Markdown 预览模式切换
  const [descPreview, setDescPreview] = useState(false);

  // Esc/关闭时的脏表单保护
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  // 连续创建：重置后焦点回归标题输入框
  const mainColRef = useRef<HTMLDivElement>(null);

  // forms（实例由壳创建——reset/预置/连续创建需要跨实体操作；模板经 adapter 读写）
  const taskForm = useForm<Record<string, unknown>>({ defaultValues: ADAPTER_BY_TYPE.task.defaults as Record<string, unknown> });
  const bugForm = useForm<Record<string, unknown>>({ defaultValues: ADAPTER_BY_TYPE.bug.defaults as Record<string, unknown> });
  const projectForm = useForm<Record<string, unknown>>({ defaultValues: ADAPTER_BY_TYPE.project.defaults as Record<string, unknown> });
  const milestoneForm = useForm<Record<string, unknown>>({ defaultValues: ADAPTER_BY_TYPE.milestone.defaults as Record<string, unknown> });
  const forms = useMemo<Record<CreateType, AnyForm>>(() => ({
    task: taskForm, bug: bugForm, project: projectForm, milestone: milestoneForm,
  }), [taskForm, bugForm, projectForm, milestoneForm]);

  const adapter = ADAPTER_BY_TYPE[activeType];
  const activeForm = forms[activeType];

  // data hooks
  const { data: projectListResp } = useProjectList();
  const projectList = useMemo(() => projectListResp?.items ?? [], [projectListResp]);
  const createTask = useCreateTask();
  const createProject = useCreateProject();

  // 里程碑创建绑定表单所选项目（原绑死 projectId prop——Dock 全局入口无 prop 时提交必炸）
  const milestoneProjectId = String(milestoneForm.watch('projectId') || '') || projectId || '';
  const createMilestone = useCreateProjectMilestone(milestoneProjectId || undefined);

  const { t } = useTranslation();
  // 状态/优先级选项派生自 status-visuals 注册表（批2：禁本地枚举与原始色，label 走 i18n）
  const statusOptions = useMemo(() => Object.entries(TASK_STATUS_VISUALS).map(([value, v]) => ({
    value,
    label: t(v.labelKey),
    icon: v.icon,
    toneClass: TONE_TEXT_CLASS[v.tone],
    spin: value === 'in_progress',
  })), [t]);
  const priorityOptions = useMemo(() => PRIORITY_ORDER.map((value) => {
    const v = PRIORITY_VISUALS[value];
    return { value, label: t(v.labelKey), icon: v.icon, toneClass: TONE_TEXT_CLASS[v.tone] };
  }), [t]);

  const navigate = useNavigate();

  const activeProjectId = (() => {
    const fromForm = forms.task.watch('projectId')
      || forms.bug.watch('projectId')
      || forms.milestone.watch('projectId')
      || '';
    return String(fromForm || projectId || '');
  })();

  // members（批二：裸 Promise + 死 loading 态收敛为 useQuery）
  const { data: members = [] } = useQuery({
    queryKey: ['create-dialog-members', activeProjectId],
    queryFn: () => listProjectMembers(activeProjectId),
    enabled: !!activeProjectId,
    staleTime: 30_000,
  });

  useEffect(() => { setActiveType(defaultType); }, [defaultType]);
  // 成员卡「派发任务」等入口：打开时预置负责人
  useEffect(() => {
    if (open && defaultAssigneeId) {
      forms.task.setValue('assigneeId', defaultAssigneeId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, defaultAssigneeId]);
  useEffect(() => {
    if (!projectId) return;
    forms.task.setValue('projectId', projectId);
    forms.bug.setValue('projectId', projectId);
    forms.milestone.setValue('projectId', projectId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  const reset = useCallback(() => {
    for (const a of ENTITY_ADAPTERS) forms[a.type].reset(a.defaults as never);
    setSubOpen(false);
    setSubTitle('');
    setSubDesc('');
    setError(null);
    setTaskCriteria([]);
    setBugCriteria([]);
    setDescPreview(false);

  }, [forms]);

  useEffect(() => {
    if (open) {
      const frame = requestAnimationFrame(() => mainColRef.current?.querySelector('textarea')?.focus());
      return () => cancelAnimationFrame(frame);
    }
    const timer = window.setTimeout(reset, 150);
    return () => window.clearTimeout(timer);
  }, [open, activeType, reset]);

  const handleClose = () => onOpenChange(false);

  /** 是否有未提交输入（Esc/关闭守卫用；事件回调内调用，非渲染期） */
  const hasUnsavedInput = () => {
    return Boolean(
      ENTITY_ADAPTERS.some((a) => a.hasInput(forms[a.type]))
      || (subOpen && subTitle.trim())
      || [...taskCriteria, ...bugCriteria].some(c => c.text.trim().length > 0)
      || [forms.task, forms.bug].some(form => (form.getValues('labels') as string[] | undefined)?.length)
      || labelInput.current?.value.trim(),
    );
  };

  /** 关闭请求：有未提交输入先弹确认，防误触丢草稿 */
  const requestClose = () => {
    if (hasUnsavedInput()) {
      setConfirmDiscard(true);
      return;
    }
    handleClose();
  };

  const handleSuccess = (type: CreateType, id: string) => {
    onSuccess?.(type, id);
    toast.success(t('unifiedCreate.success', { type: t(`unifiedCreate.labels.${type}`) }));
    if (createMore) {
      reset();
      // 连续创建补完（CAP-A-18 批4）：重置后重套唤起预置、焦点回归标题
      if (projectId) {
        forms.task.setValue('projectId', projectId);
        forms.bug.setValue('projectId', projectId);
        forms.milestone.setValue('projectId', projectId);
      }
      if (defaultAssigneeId) forms.task.setValue('assigneeId', defaultAssigneeId);
      setCriteria([]);
      setDescPreview(false);
      requestAnimationFrame(() => {
        mainColRef.current?.querySelector('textarea')?.focus();
      });
    } else {
      handleClose();
    }
  };

  // ADR-023：项目模块档案（use-project-modules）已随重审退役，模块码无独立数据源，
  // 沿用原「无模块数据时回落默认码」语义（TASK / BUG）。
  const resolveModuleCode = (pid: string | undefined, fallback = 'TASK'): string | undefined => {
    if (!pid) return undefined;
    return fallback;
  };

  // 模板运行时上下文（壳持有的共享依赖，渲染期现算）
  const ctx: TemplateCtx = useMemo(() => ({
    t,
    projectId,
    activeProjectId,
    projectList,
    members,
    statusOptions,
    priorityOptions,
    maximized,
    criteria,
    setCriteria,
    onOpenAcceptance: () => {
      if (criteria.length === 0) {
        setCriteria([{ id: `crit-${Date.now()}`, text: '', completed: false }]);
      }
    },
    subtask: { open: subOpen, title: subTitle, desc: subDesc },
    mutations: { createTask, createProject, createMilestone },
    resolveModuleCode,
    handleSuccess,
    setError,
    navigate,
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [t, projectId, activeProjectId, projectList, members, statusOptions, priorityOptions,
    maximized, criteria, setCriteria, subOpen, subTitle, subDesc, createTask, createProject,
    createMilestone, createMore, onSuccess, navigate]);

  const handleSubmit = () => {
    labelInput.current?.blur();
    void adapter.submit(activeForm, ctx);
  };

  const isSubmitting =
    createTask.isPending || createProject.isPending || createMilestone.isPending;

  // ── Form state helpers（footer 提交钮 disabled 面）
  const taskTitle = useWatch({ control: taskForm.control, name: 'title' }) ?? '';
  const bugTitle = useWatch({ control: bugForm.control, name: 'title' }) ?? '';
  const projectName = useWatch({ control: projectForm.control, name: 'name' }) ?? '';
  const milestoneName = useWatch({ control: milestoneForm.control, name: 'name' }) ?? '';
  const titleWatches: Record<CreateType, string> = {
    task: String(taskTitle), bug: String(bugTitle),
    project: String(projectName), milestone: String(milestoneName),
  };
  const currentTitle = titleWatches[activeType];

  // 仅活动弹窗处理组合键，输入法选字时不提交。
  const handleKey = (e: React.KeyboardEvent<HTMLDialogElement>) => {
    if (e.defaultPrevented || e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229 || e.repeat ||
        confirmDiscard || isSubmitting || !(e.ctrlKey || e.metaKey)) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      if (currentTitle.trim()) handleSubmit();
    } else if (/^[1-9]$/.test(e.key)) {
      const next = ENTITY_ADAPTERS[Number(e.key) - 1];
      if (next) {
        e.preventDefault();
        labelInput.current?.blur();
        setActiveType(next.type);
      }
    }
  };

  // ── Render ─────────────────────────────────────────────

  return (
    <>
    <Dialog
      className="quick-create"
      onKeyDown={handleKey}
      open={open}
      onOpenChange={(o) => {
        // aui 受控浮层：Esc/背板关闭也走脏检查守卫——requestClose 拒绝时 open 不变，壳保持展开
        if (!o) requestClose();
      }}
      // 普通态 720px，放大态适度 1040px（§20.9 窗口二态制；aui 无 full 形态用 width 近似）
      width={maximized ? 1040 : 720}
      closeButton={false}
      title={t(`unifiedCreate.title.${activeType}`)}
    >

        {/* ──────────── Header ──────────── */}
        <div className="quick-header">
          <div className="quick-path">
            <ProjectBreadcrumbSelector
              projectId={activeProjectId}
              projectList={projectList}
              onSelect={(pid) => {
                forms.task.setValue('projectId', pid);
                forms.bug.setValue('projectId', pid);
                forms.milestone.setValue('projectId', pid);
              }}
            />
            <TypeSelector
              typeOrder={ENTITY_ADAPTERS.map((a) => a.type)}
              typeKinds={TYPE_META}
              activeType={activeType}
              onChange={setActiveType}
            />
          </div>
          <div className="flex items-center gap-0.5 shrink-0">
            <IconBtn
              active={showProps}
              onClick={() => setShowProps((v) => !v)}
              title={showProps ? t('unifiedCreate.iconTips.hideProps') : t('unifiedCreate.iconTips.showProps')}
            >
              {showProps ? <PanelRightClose className="size-3.5" /> : <PanelRight className="size-3.5" />}
            </IconBtn>
            <IconBtn
              active={maximized}
              onClick={() => setMaximized((v) => !v)}
              title={maximized ? t('unifiedCreate.iconTips.restore') : t('unifiedCreate.iconTips.maximize')}
            >
              {maximized ? <Minimize2 className="size-3.5" /> : <Maximize2 className="size-3.5" />}
            </IconBtn>
            <IconBtn onClick={requestClose} title={t('unifiedCreate.iconTips.close')}>
              <X className="size-3.5" />
            </IconBtn>
          </div>
        </div>

        {/* ──────────── Body ──────────── */}
        <div className="quick-body">
          {/* ── Main ── */}
          <div ref={mainColRef} className="flex-1 min-w-0 overflow-y-auto flex flex-col">
            <div key={activeType} className="quick-fields">
              {error && (
                <Alert variant="destructive" className="py-2 text-xs">
                  <AlertCircle className="size-3.5 shrink-0" />
                  <AlertDescription className="text-xs">{error}</AlertDescription>
                </Alert>
              )}

              {/* Title / Description（adapter 驱动字段名） */}
              <TitleField adapter={adapter} form={activeForm} />
              <DescriptionField
                form={activeForm}
                type={activeType}
                maximized={maximized}
                descPreview={descPreview}
                onTogglePreview={() => setDescPreview((v) => !v)}
              />

              {/* 实体特有主栏段（task/bug 验收标准等） */}
              {adapter.ExtraMain && <adapter.ExtraMain form={activeForm} ctx={ctx} />}

              {(activeType === 'task' || activeType === 'bug') && (
                <TagField
                  ref={labelInput}
                  label={t('tablePilot.labels')}
                  placeholder={t('tablePilot.tagsPrompt')}
                  value={(activeForm.watch('labels') as string[] | undefined) ?? []}
                  onChange={tags => activeForm.setValue('labels', tags, { shouldDirty: true })}
                  disabled={isSubmitting}
                />
              )}

              {/* 横向属性胶囊栏（下沉单行极简药丸，随实体动态组合） */}
              <PropertyPillsBar
                activeType={activeType}
                projectId={activeProjectId}
                projectList={projectList}
                onProjectChange={(pid) => {
                  forms.task.setValue('projectId', pid);
                  forms.bug.setValue('projectId', pid);
                  forms.milestone.setValue('projectId', pid);
                }}
                {...(adapter.pillsProps(activeForm, ctx) as Record<string, never>)}
              />
            </div>

            {/* Sub-task block (matches reference: collapsible card at bottom of main) */}
            {activeType === 'task' && (
              <div className="mt-auto">
                <SubTaskCard
                  open={subOpen}
                  onOpen={() => setSubOpen(true)}
                  onClose={() => { setSubOpen(false); setSubTitle(''); setSubDesc(''); }}
                  title={subTitle}
                  desc={subDesc}
                  onTitleChange={setSubTitle}
                  onDescChange={setSubDesc}
                />
              </div>
            )}
          </div>

          {/* ── Properties panel ── */}
          {showProps && (
            <aside className={cn(
              "shrink-0 px-3 pb-3 pt-1 overflow-y-auto border-l border-border/30 transition-all",
              maximized ? "w-72 bg-muted/10 px-4" : "w-52.5 bg-transparent"
            )}>
              <PropsCard
                title={t('unifiedCreate.properties')}
                collapsed={propsCollapsed}
                onToggleCollapse={() => setPropsCollapsed((v) => !v)}
              >
                <adapter.Properties form={activeForm} ctx={ctx} />
              </PropsCard>
            </aside>
          )}
        </div>

        {/* ──────────── Footer ──────────── */}
        <div className="quick-footer">
          {/* 左侧：连续创建 */}
          <div className="flex items-center gap-3">
            <Switch
              checked={createMore}
              onChange={(e) => setCreateMore(e.target.checked)}
              label={t('unifiedCreate.createMore')}
            />
          </div>

          {/* 右侧：取消与提交主按钮 */}
          <div className="flex items-center gap-2.5">
            <Button variant="ghost" size="sm" onClick={requestClose} disabled={isSubmitting}>
              {t('unifiedCreate.cancel')}
            </Button>

            <Button onClick={handleSubmit} disabled={isSubmitting || !currentTitle.trim()}
              icon={isSubmitting ? <Spinner className="size-3 text-inherit"/> : <Plus size={14}/>}
              iconRight={<kbd aria-hidden="true">{isMacPlatform() ? '⌘' : 'Ctrl'} ↵</kbd>}
              aria-label={t(`unifiedCreate.title.${activeType}`)}
              data-ai-action={`create-${activeType}`}>
              {isSubmitting ? t('unifiedCreate.creating') : t(`unifiedCreate.title.${activeType}`)}
            </Button>
          </div>
        </div>
    </Dialog>

    {/* 脏表单退出确认（批4：防 Esc/遮罩误触丢草稿；aui 原生 <dialog> 顶层天然串行叠加） */}
    <AlertDialog
      open={confirmDiscard}
      onOpenChange={setConfirmDiscard}
      title={t('unifiedCreate.discard.title')}
      description={t('unifiedCreate.discard.desc')}
      confirmLabel={t('unifiedCreate.discard.discard')}
      cancelLabel={t('unifiedCreate.discard.keep')}
      danger
      onConfirm={() => {
        setConfirmDiscard(false);
        handleClose();
      }}
      onCancel={() => setConfirmDiscard(false)}
    />
    </>
  );
}

// ============================================================================
// Sub-components
// ============================================================================

/** 类型切换器元数据（实体图标注册表映射；文案一律 unifiedCreate.* i18n） */
const TYPE_META: Record<CreateType, { kind: EntityKind | null }> = {
  task: { kind: 'issue' },
  bug: { kind: 'bug' },
  project: { kind: 'project' },
  milestone: { kind: 'milestone' },
};

/** 优先级选项展示序（取 PRIORITY_VISUALS 四档；urgent 为项目侧叫法不入创建面板） */
const PRIORITY_ORDER: TaskPriority[] = ['critical', 'high', 'medium', 'low'];
