/**
 * 项目实体模板——表单值/提交/属性栏
 * （逻辑自 unified-create-dialog.tsx 原地迁移；ADR-023 定位重审：
 * grill 访谈接管与 AI 草稿/建议回填分支已随内置 AI 族退役删除）。
 */
import { useTranslation } from 'react-i18next';
import { AlertCircle } from 'lucide-react';
import type { UseFormReturn } from 'react-hook-form';
import { CapsuleSelect, PropertyRow } from '@/shared/components/property-panel';
import type {
  CreateProjectRequest,
  ProjectPriority,
  ProjectType,
  ProjectVisibility,
} from '@/modules/project/api/project-api';
import type { EntityAdapter, TemplateCtx } from './types';

export interface ProjectFormValues {
  name: string;
  description: string;
  visibility: ProjectVisibility;
  priority: ProjectPriority;
}

export const DEFAULT_PROJECT: ProjectFormValues = {
  name: '', description: '', visibility: 'internal', priority: 'medium',
};

type ProjectForm = UseFormReturn<ProjectFormValues>;
const asForm = (f: UseFormReturn<Record<string, unknown>>) => f as unknown as ProjectForm;

const submitProject = async (formRef: ProjectForm, ctx: TemplateCtx) => {
  const values = formRef.getValues();
  if (!values.name.trim()) { ctx.setError(ctx.t('unifiedCreate.error.projectName')); return; }
  ctx.setError(null);
  try {
    const payload: CreateProjectRequest = {
      name: values.name,
      description: values.description || undefined,
      type: 'team' as ProjectType,
      visibility: values.visibility,
      priority: values.priority,
    };
    const resp = await ctx.mutations.createProject.mutateAsync(payload);
    if (resp?.id) {
      ctx.handleSuccess('project', resp.id);
      // 统一进项目初始化页：绑定工作区目录 + 种生契约三件套 + 下一步引导
      // （导入已有项目的接入向导入口保留在 init 页引导卡）
      ctx.navigate(`/app/projects/${resp.id}/init`);
    }
  } catch (err) {
    ctx.setError(err instanceof Error ? err.message : ctx.t('unifiedCreate.error.createFailed'));
  }
};

export const projectTemplate: EntityAdapter = {
  type: 'project',
  titleField: 'name',
  defaults: DEFAULT_PROJECT,
  hasInput: (f) => {
    const v = asForm(f).getValues();
    return Boolean(v.name.trim() || v.description.trim());
  },
  submit: (f, ctx) => submitProject(asForm(f), ctx),
  Properties: ({ form, ctx }) => {
    const { t } = useTranslation();
    const f = asForm(form);
    const priorityVal = f.watch('priority') ?? 'medium';
    return (
      <PropertyRow icon={<AlertCircle className="size-3.5" />} label={t('unifiedCreate.field.priority')}>
        <CapsuleSelect
          value={priorityVal}
          options={ctx.priorityOptions.map((p) => ({
            value: p.value,
            label: p.label,
            icon: <p.icon className="size-3.5" />,
          }))}
          onChange={(v) => f.setValue('priority', (v || 'medium') as ProjectPriority)}
          active
        />
      </PropertyRow>
    );
  },
  pillsProps: (f) => {
    const form = asForm(f);
    return {
      projectPriority: form.watch('priority'),
      onProjectPriorityChange: (pp: string) => form.setValue('priority', pp as ProjectPriority),
    };
  },
};
