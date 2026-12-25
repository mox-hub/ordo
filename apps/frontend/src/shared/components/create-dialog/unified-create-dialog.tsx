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
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/aui/button';
import { PropsCard, SubTaskCard } from '@/shared/components/property-panel';
import { Switch } from '@/components/ui/switch';
import { Alert, AlertDescription } from '@/components/aui/o-alert';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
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
  ChevronRight,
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

  // 🎯 验收标准列表状态（CAP-B-01/B-02 治理闭环；task/bug 共用）
  const [criteria, setCriteria] = useState<{ id: string; text: string; completed: boolean }[]>([]);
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
    setCriteria([]);
    setDescPreview(false);

  }, [forms]);

  const handleClose = () => {
    onOpenChange(false);
    setTimeout(reset, 150);
  };

  /** 是否有未提交输入（Esc/关闭守卫用；事件回调内调用，非渲染期） */
  const hasUnsavedInput = () => {
    return Boolean(
      ENTITY_ADAPTERS.some((a) => a.hasInput(forms[a.type]))
      || (subOpen && subTitle.trim())
      || criteria.some((c) => c.text.trim().length > 0),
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
    maximized, criteria, subOpen, subTitle, subDesc, createTask, createProject,
    createMilestone, createMore, onSuccess, navigate]);

  const handleSubmit = () => {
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

  // ── Keyboard shortcuts
  useEffect(() => {
    if (!open) return;
    const TYPE_ORDER = ENTITY_ADAPTERS.map((a) => a.type);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); requestClose(); return; }
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); handleSubmit(); return; }
      if ((e.ctrlKey || e.metaKey) && /^[1-9]$/.test(e.key)) {
        e.preventDefault();
        const idx = Number(e.key) - 1;
        if (idx < TYPE_ORDER.length) setActiveType(TYPE_ORDER[idx]);
        return;
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, activeType, createMore]);

  // ── Sizing classes: 普通态 720px，放大态适度 1040px × 760px（§20.9 窗口二态制）
  const dialogSizeClass = maximized
    ? 'w-[min(96vw,1040px)] h-[min(84vh,760px)]'
    : 'w-[min(96vw,720px)]';

  // ── Render ─────────────────────────────────────────────

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        // base-ui 自身 Esc/遮罩关闭也走脏检查守卫
        if (!o) requestClose();
      }}
    >
      <DialogContent
        className={cn(
          'overflow-hidden p-0 gap-0 border border-border/70 bg-card/95 backdrop-blur-xl shadow-xs transition-all duration-slow',
          dialogSizeClass,
        )}
        keepDefaultWidth={false}
        showCloseButton={false}
        style={maximized ? undefined : { maxHeight: 'calc(100vh - 48px)' }}
      >
        <DialogTitle className="sr-only">
          {t(`unifiedCreate.title.${activeType}`)}
        </DialogTitle>
        <DialogDescription className="sr-only">
          {t(`unifiedCreate.descHint.${activeType}`)}
        </DialogDescription>

        {/* ──────────── Header ──────────── */}
        <div className="flex items-center justify-between px-4 h-11 shrink-0 border-b border-border/50 bg-muted/20">
          <div className="flex items-center gap-1 text-xs text-muted-foreground min-w-0">
            <span className="px-1 rounded-sm hover:bg-accent hover:text-foreground transition-colors cursor-pointer shrink-0">
              Ordo
            </span>
            <ChevronRight className="size-3 opacity-40 shrink-0" />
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
        <div className="flex overflow-hidden flex-1 min-h-0" style={{ minHeight: 320 }}>
          {/* ── Main ── */}
          <div ref={mainColRef} className="flex-1 min-w-0 overflow-y-auto flex flex-col">
            <div className="p-5 pb-3 flex flex-col gap-3.5 flex-1 min-h-0 w-full transition-all">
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
        <div className="flex items-center justify-between gap-3 px-5 h-13 shrink-0 border-t border-border/50 bg-muted/15">
          {/* 左侧：连续创建 */}
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 cursor-pointer select-none text-xs text-muted-foreground hover:text-foreground transition-colors">
              <span>{t('unifiedCreate.createMore')}</span>
              <Switch checked={createMore} onCheckedChange={setCreateMore} />
            </label>
          </div>

          {/* 右侧：取消与提交主按钮 */}
          <div className="flex items-center gap-2.5">
            <Button variant="ghost" size="sm" onClick={requestClose} disabled={isSubmitting}>
              {t('unifiedCreate.cancel')}
            </Button>

            <Button
              size="sm"
              onClick={handleSubmit}
              disabled={isSubmitting || !currentTitle.trim()}
              aria-label={t(`unifiedCreate.title.${activeType}`)}
              data-ai-action={`create-${activeType}`}
              className="gap-1.5 font-medium"
            >
              {isSubmitting ? (
                <>
                  <Spinner className="size-3 text-inherit" />
                  {t('unifiedCreate.creating')}
                </>
              ) : (
                <>
                  <Plus className="size-3" />
                  <span>{t(`unifiedCreate.title.${activeType}`)}</span>
                  <kbd
                    aria-hidden="true"
                    className="inline-flex items-center px-1 py-0.5 rounded-sm bg-primary-foreground/20 text-3xs font-mono opacity-80 ml-0.5"
                  >
                    Ctrl ↵
                  </kbd>
                </>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>

      {/* 脏表单退出确认（批4：防 Esc/遮罩误触丢草稿；§20.1 浮层串行——AlertDialog 同层叠加） */}
      <AlertDialog open={confirmDiscard} onOpenChange={setConfirmDiscard}>
        <AlertDialogContent>
          <AlertDialogTitle>{t('unifiedCreate.discard.title')}</AlertDialogTitle>
          <AlertDialogDescription>
            {t('unifiedCreate.discard.desc')}
          </AlertDialogDescription>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('unifiedCreate.discard.keep')}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setConfirmDiscard(false);
                handleClose();
              }}
            >
              {t('unifiedCreate.discard.discard')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Dialog>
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
