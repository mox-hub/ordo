import { useState } from 'react';
import { EmptyState } from '@/shared/components/empty-state';
import { useForm } from 'react-hook-form';
import { useProjectTemplates, useCreateProjectTemplate, useUpdateProjectTemplate, useTaskTemplates, useCreateTaskTemplate, useUpdateTaskTemplate, useDeleteTaskTemplate, type ProjectTemplate, type TaskTemplate } from '../hooks/use-metadata';
import { Button } from '@/components/aui/button';
import { TextField } from '@/components/aui/text-field';
import { Select } from '@/components/aui/select';
import { SegmentedControl } from '@/components/aui/segmented-control';
import {
 Dialog,
} from '@/components/aui/dialog';
import { FavoriteToggle } from '@/shared/components/favorite-toggle';
import { useConfirm } from '@/shared/confirm/use-confirm';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { CheckSquare, Clock, FolderKanban, LayoutTemplate, ListTodo, Pencil, Plus, Trash2 } from 'lucide-react';

/**
 * 批 14 affectui 化：ui/card（发丝卡自绘）/ ui/form（原生 label + watch/setValue 直绘）/
 * PageShell/PageBody/SettingsHeader（屏版页头 + 批 12 max-w-3xl 容器）退役。
 */

const PROJECT_TYPES = ['personal', 'team', 'experiment', 'enterprise'] as const;
const TASK_CATEGORIES = ['feature', 'bug-fix', 'release', 'documentation', 'infrastructure'] as const;

const CARD_ACCENTS = [
  'bg-accent-blue-light text-accent-blue',
  'bg-accent-green-light text-accent-green',
  'bg-accent-yellow-light text-accent-yellow',
  'bg-accent-purple-light text-accent-purple',
] as const;

function projectTypeKey(type: string): string {
  switch (type) {
    case 'personal':
      return 'settings.templateManagerTypePersonal';
    case 'team':
      return 'settings.templateManagerTypeTeam';
    case 'experiment':
      return 'settings.templateManagerTypeExperiment';
    case 'enterprise':
      return 'settings.templateManagerTypeEnterprise';
    default:
      return type;
  }
}

function taskCategoryKey(category: string): string {
  switch (category) {
    case 'feature':
      return 'settings.templateManagerCategoryFeature';
    case 'bug-fix':
      return 'settings.templateManagerCategoryBugFix';
    case 'release':
      return 'settings.templateManagerCategoryRelease';
    case 'documentation':
      return 'settings.templateManagerCategoryDocumentation';
    case 'infrastructure':
      return 'settings.templateManagerCategoryInfrastructure';
    default:
      return category;
  }
}

function relativeTimeLabel(iso: string | undefined, t: TFunction): string {
  if (!iso) return '—';
  const d = new Date(iso);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const days = Math.floor(diffMs / (24 * 60 * 60 * 1000));
  if (days < 1) return t('settings.templateManagerUpdatedToday');
  if (days === 1) return t('settings.templateManagerUpdatedDaysAgo', { n: 1 });
  if (days < 7) return t('settings.templateManagerUpdatedDaysAgo', { n: days });
  const weeks = Math.floor(days / 7);
  if (weeks < 4) return t('settings.templateManagerUpdatedWeeksAgo', { n: weeks });
  const months = Math.floor(days / 30);
  return t('settings.templateManagerUpdatedMonthsAgo', { n: months });
}

type TemplateFilter = 'all' | 'project' | 'task';

interface ProjectTemplateFormData {
  name: string;
  description: string;
  baseProjectType: string;
}

interface TaskTemplateFormData {
  name: string;
  description: string;
  category: string;
}

const initialProjectFormData: ProjectTemplateFormData = {
  name: '',
  description: '',
  baseProjectType: 'team',
};

const initialTaskFormData: TaskTemplateFormData = {
  name: '',
  description: '',
  category: 'feature',
};

export function TemplateManager() {
  const { t } = useTranslation();
  const confirmAction = useConfirm();
  const { data: projectTemplates = [], isLoading: loadingProjectTemplates } = useProjectTemplates();
  const createProjectTemplate = useCreateProjectTemplate();
  const updateProjectTemplate = useUpdateProjectTemplate();

  const projectForm = useForm<ProjectTemplateFormData>({
    defaultValues: initialProjectFormData,
  });
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [isProjectFormOpen, setIsProjectFormOpen] = useState(false);

  const { data: taskTemplates = [], isLoading: loadingTaskTemplates } = useTaskTemplates();
  const createTaskTemplate = useCreateTaskTemplate();
  const updateTaskTemplate = useUpdateTaskTemplate();
  const deleteTaskTemplate = useDeleteTaskTemplate();

  const taskForm = useForm<TaskTemplateFormData>({
    defaultValues: initialTaskFormData,
  });
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [isTaskFormOpen, setIsTaskFormOpen] = useState(false);
  const [filter, setFilter] = useState<TemplateFilter>('all');

  // Filter templates based on selected view
  const showProjects = filter === 'all' || filter === 'project';
  const showTasks = filter === 'all' || filter === 'task';

  const handleProjectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const projectFormData = projectForm.getValues();
      if (editingProjectId) {
        await updateProjectTemplate.mutateAsync({ id: editingProjectId, data: projectFormData });
      } else {
        await createProjectTemplate.mutateAsync(projectFormData);
      }
      projectForm.reset(initialProjectFormData);
      setEditingProjectId(null);
      setIsProjectFormOpen(false);
    } catch (err) {
      console.error('Failed to save project template:', err);
    }
  };

  const handleProjectEdit = (template: ProjectTemplate) => {
    projectForm.reset({
      name: template.name,
      description: template.description || '',
      baseProjectType: template.baseProjectType || 'team',
    });
    setEditingProjectId(template.id);
    setIsProjectFormOpen(true);
  };

  const handleProjectCancel = () => {
    projectForm.reset(initialProjectFormData);
    setEditingProjectId(null);
    setIsProjectFormOpen(false);
  };

  const handleTaskSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const taskFormData = taskForm.getValues();
      if (editingTaskId) {
        await updateTaskTemplate.mutateAsync({ id: editingTaskId, data: taskFormData });
      } else {
        await createTaskTemplate.mutateAsync(taskFormData);
      }
      taskForm.reset(initialTaskFormData);
      setEditingTaskId(null);
      setIsTaskFormOpen(false);
    } catch (err) {
      console.error('Failed to save task template:', err);
    }
  };

  const handleTaskEdit = (template: TaskTemplate) => {
    taskForm.reset({
      name: template.name,
      description: template.description || '',
      category: template.category || 'feature',
    });
    setEditingTaskId(template.id);
    setIsTaskFormOpen(true);
  };

  const handleTaskDelete = async (id: string) => {
    const ok = await confirmAction({
      title: t('settings.templateManagerDeleteTaskTitle'),
      description: t('settings.templateManagerDeleteTaskDesc'),
      confirmText: t('common.delete'),
      cancelText: t('common.cancel'),
      variant: 'destructive',
    });
    if (ok) {
      try {
        await deleteTaskTemplate.mutateAsync(id);
      } catch (err) {
        console.error('Failed to delete task template:', err);
      }
    }
  };

  const handleTaskCancel = () => {
    taskForm.reset(initialTaskFormData);
    setEditingTaskId(null);
    setIsTaskFormOpen(false);
  };

  return (
    <div
      className="mx-auto w-full max-w-3xl space-y-6 px-6 py-8 bg-background text-foreground"
      data-ai-page="settings.templates"
      data-ai-component="settings.templates.shell"
      data-ai-role="page"
    >
      {/* 页头（screens 安静形态，批 12 版式自绘，替代 SettingsHeader 吸顶头） */}
      <header className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-1 flex size-6 shrink-0 items-center justify-center rounded-md bg-accent-blue/10 text-accent-blue">
            <LayoutTemplate className="size-4" />
          </span>
          <div className="min-w-0">
            <h1 className="text-2xl font-medium leading-normal text-foreground">
              {t('settings.templates')}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">{t('settings.templatesDesc')}</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <FavoriteToggle label={String(t('settings.templates')).trim()} aiId="settings.templates" />
        </div>
      </header>

      {/* 工具栏：全部 / 项目 / 任务 居中页签 */}
      <div className="flex justify-center">
        <SegmentedControl
          variant="tray"
          value={filter}
          onChange={(value) => setFilter(value as TemplateFilter)}
          options={[
            { value: 'all', label: t('settings.templateFilterAll') },
            { value: 'project', label: t('settings.templateFilterProject') },
            { value: 'task', label: t('settings.templateFilterTask') },
          ]}
        />
      </div>

      <div className="space-y-6">
        {showProjects && (
            <section aria-label={t('settings.templateManagerProjectTemplates')} className="rounded-xl border border-border bg-card">
              <div className="border-b border-border/60 px-5 py-4">
                <div className="flex items-center gap-2">
                  <FolderKanban size={16} className="text-accent-blue" />
                  <h2 className="text-sm font-medium text-foreground">
                    {t('settings.templateManagerProjectTemplates')}
                  </h2>
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">{t('settings.templateManagerProjectDesc')}</p>
              </div>
              <div className="space-y-4 px-5 py-4">
                <div>
                  <Button onClick={() => setIsProjectFormOpen(true)} className="gap-1.5">
                    <Plus size={15} />
                    {t('settings.templateManagerAddProject')}
                  </Button>
                </div>

                {/* 项目模板新建/编辑两用弹窗（F3.6 表单容器铁律：实体表单走模态 Dialog） */}
                <Dialog open={isProjectFormOpen} onOpenChange={(open) => { if (!open) handleProjectCancel(); }}
                  width={512}
                  title={editingProjectId ? t('common.edit') : t('settings.templateManagerAddProject')}
                  footer={
                    <>
                      <Button type="button" variant="ghost" onClick={handleProjectCancel}>
                        {t('common.cancel')}
                      </Button>
                      {/* form 属性关联表单：aui footer 位于 form 外，靠原生 form 关联保持 submit 语义 */}
                      <Button
                        type="submit"
                        form="template-project-form"
                        disabled={createProjectTemplate.isPending || updateProjectTemplate.isPending}
                      >
                        {editingProjectId
                          ? t('settings.templateManagerSubmitUpdate')
                          : t('settings.templateManagerSubmitCreate')}
                      </Button>
                    </>
                  }>
    <form id="template-project-form" onSubmit={handleProjectSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="template-project-name"
              className="text-xs text-content-text-secondary"
            >
              {t('settings.templateManagerFormNameLabel')}
            </label>
            <TextField
              value={projectForm.watch('name')}
              onChange={(e) => projectForm.setValue('name', e.target.value)}
              placeholder={t('settings.templateManagerFormNameProjectPlaceholder')}
              required
              id="template-project-name"
            />
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor="template-project-type"
              className="text-xs text-content-text-secondary"
            >
              {t('settings.templateManagerFormTypeLabel')}
            </label>
            <Select
              value={projectForm.watch('baseProjectType')}
              onChange={(v) => projectForm.setValue('baseProjectType', v)}
              className="w-full"
              options={PROJECT_TYPES.map((type) => ({
                value: type,
                label: t(projectTypeKey(type)),
              }))}
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <label
            htmlFor="template-project-description"
            className="text-xs text-content-text-secondary"
          >
            {t('settings.templateManagerFormDescriptionLabel')}
          </label>
          <TextField
            value={projectForm.watch('description')}
            onChange={(e) => projectForm.setValue('description', e.target.value)}
            placeholder={t('settings.templateManagerFormDescriptionPlaceholder')}
            id="template-project-description"
          />
        </div>
      </form>
                </Dialog>

                {loadingProjectTemplates ? (
                  <p className="text-sm text-muted-foreground">{t('common.loading')}</p>
                ) : projectTemplates.length > 0 ? (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {projectTemplates.map((template, i) => (
                      <div
                        key={template.id}
                        className="overflow-hidden rounded-lg border border-border bg-card shadow-xs transition-colors hover:border-border/80"
                      >
                        <div className={`flex h-20 items-center justify-center ${CARD_ACCENTS[i % CARD_ACCENTS.length]}`}>
                          <FolderKanban size={32} strokeWidth={1.5} />
                        </div>
                        <div className="p-4">
                          <div className="mb-2 flex items-start justify-between gap-2">
                            <h4 className="flex-1 truncate font-semibold text-foreground">{template.name}</h4>
                            <span className="shrink-0 rounded-md bg-muted/50 px-2 py-0.5 text-xs font-medium text-muted-foreground">
                              {t(projectTypeKey(template.baseProjectType || 'team'))}
                            </span>
                          </div>
                          <p className="mb-4 line-clamp-2 min-h-10 text-sm text-muted-foreground">
                            {template.description || t('settings.templateManagerNoDescription')}
                          </p>
                          <div className="flex items-center justify-between text-xs text-muted-foreground">
                            <span className="flex items-center gap-1">
                              <Clock size={12} />
                              {relativeTimeLabel(template.updatedAt || template.createdAt, t)}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleProjectEdit(template)}
                              className="rounded-md p-1.5 text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                              title={t('common.edit')}
                            >
                              <Pencil size={14} />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState title={t('settings.templateManagerEmptyProjects')} />
                )}
              </div>
            </section>
          )}

          {showTasks && (
            <section aria-label={t('settings.templateManagerTaskTemplates')} className="rounded-xl border border-border bg-card">
              <div className="border-b border-border/60 px-5 py-4">
                <div className="flex items-center gap-2">
                  <ListTodo size={16} className="text-accent-purple" />
                  <h2 className="text-sm font-medium text-foreground">
                    {t('settings.templateManagerTaskTemplates')}
                  </h2>
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">{t('settings.templateManagerTaskDesc')}</p>
              </div>
              <div className="space-y-4 px-5 py-4">
                {loadingTaskTemplates ? (
                  <p className="text-sm text-muted-foreground">{t('common.loading')}</p>
                ) : (
                  <div>
                    <Button onClick={() => setIsTaskFormOpen(true)} className="gap-1.5">
                      <Plus size={15} />
                      {t('settings.templateManagerAddTask')}
                    </Button>
                  </div>
                )}

                {/* 任务模板新建/编辑两用弹窗（F3.6 表单容器铁律） */}
                <Dialog open={isTaskFormOpen} onOpenChange={(open) => { if (!open) handleTaskCancel(); }}
                  width={512}
                  title={editingTaskId ? t('common.edit') : t('settings.templateManagerAddTask')}
                  footer={
                    <>
                      <Button type="button" variant="ghost" onClick={handleTaskCancel}>
                        {t('common.cancel')}
                      </Button>
                      {/* form 属性关联表单：aui footer 位于 form 外，靠原生 form 关联保持 submit 语义 */}
                      <Button
                        type="submit"
                        form="template-task-form"
                        disabled={createTaskTemplate.isPending || updateTaskTemplate.isPending}
                      >
                        {editingTaskId
                          ? t('settings.templateManagerSubmitUpdate')
                          : t('settings.templateManagerSubmitCreate')}
                      </Button>
                    </>
                  }>
                    <form id="template-task-form" onSubmit={handleTaskSubmit} className="space-y-4">
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                          <div className="space-y-1.5">
                            <label
                              htmlFor="template-task-name"
                              className="text-xs text-content-text-secondary"
                            >
                              {t('settings.templateManagerFormNameLabel')}
                            </label>
                            <TextField
                              value={taskForm.watch('name')}
                              onChange={(e) => taskForm.setValue('name', e.target.value)}
                              placeholder={t('settings.templateManagerFormNameTaskPlaceholder')}
                              required
                              id="template-task-name"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label
                              htmlFor="template-task-category"
                              className="text-xs text-content-text-secondary"
                            >
                              {t('settings.templateManagerFormCategoryLabel')}
                            </label>
                            <Select
                              value={taskForm.watch('category')}
                              onChange={(v) => taskForm.setValue('category', v)}
                              className="w-full"
                              options={TASK_CATEGORIES.map((category) => ({
                                value: category,
                                label: t(taskCategoryKey(category)),
                              }))}
                            />
                          </div>
                        </div>
                        <div className="space-y-1.5">
                          <label
                            htmlFor="template-task-description"
                            className="text-xs text-content-text-secondary"
                          >
                            {t('settings.templateManagerFormDescriptionLabel')}
                          </label>
                          <TextField
                            value={taskForm.watch('description')}
                            onChange={(e) => taskForm.setValue('description', e.target.value)}
                            placeholder={t('settings.templateManagerFormDescriptionPlaceholder')}
                            id="template-task-description"
                          />
                        </div>
                      </form>
                </Dialog>

                {!loadingTaskTemplates && taskTemplates.length > 0 && (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {taskTemplates.map((template, i) => {
                      const taskCount = template.items?.length ?? 0;
                      return (
                        <div
                          key={template.id}
                          className="overflow-hidden rounded-lg border border-border bg-card shadow-xs transition-colors hover:border-border/80"
                        >
                          <div className={`flex h-20 items-center justify-center ${CARD_ACCENTS[i % CARD_ACCENTS.length]}`}>
                            <ListTodo size={32} strokeWidth={1.5} />
                          </div>
                          <div className="p-4">
                            <div className="mb-2 flex items-start justify-between gap-2">
                              <h4 className="flex-1 truncate font-semibold text-foreground">{template.name}</h4>
                              <span className="shrink-0 rounded-md bg-muted/50 px-2 py-0.5 text-xs font-medium text-muted-foreground">
                                {t(taskCategoryKey(template.category || 'feature'))}
                              </span>
                            </div>
                            <p className="mb-4 line-clamp-2 min-h-10 text-sm text-muted-foreground">
                              {template.description || t('settings.templateManagerNoDescription')}
                            </p>
                            <div className="flex items-center justify-between text-xs text-muted-foreground">
                              <span className="flex items-center gap-2">
                                <span className="flex items-center gap-1">
                                  <CheckSquare size={12} />
                                  {t('settings.templateManagerTaskCount', { count: taskCount })}
                                </span>
                                <span className="flex items-center gap-1">
                                  <Clock size={12} />
                                  {relativeTimeLabel(template.updatedAt || template.createdAt, t)}
                                </span>
                              </span>
                              <div className="flex items-center gap-0.5">
                                <button
                                  type="button"
                                  onClick={() => handleTaskEdit(template)}
                                  className="rounded-md p-1.5 text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                                  title={t('common.edit')}
                                >
                                  <Pencil size={14} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleTaskDelete(template.id)}
                                  disabled={deleteTaskTemplate.isPending}
                                  className="rounded-md p-1.5 text-accent-red hover:bg-accent-red-light"
                                  title={t('common.delete')}
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {!loadingTaskTemplates && taskTemplates.length === 0 && !isTaskFormOpen && (
                  <EmptyState title={t('settings.templateManagerEmptyTasks')} />
                )}
              </div>
            </section>
          )}
      </div>
    </div>
  );
}
