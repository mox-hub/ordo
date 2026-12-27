/**
 * AcceptanceFormDialog — 新建验收契约弹窗（批 7 aui 化：FormDialog → OFormDialog，
 * ui/form 复合件退役，RHF + Zod 契约保持）。
 * 选择任务 + 完成契约类型（可自动推断）+ 描述；提交 POST /acceptance。
 */
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { Controller } from 'react-hook-form';
import { Select } from '@/components/aui/select';
import { TextField } from '@/components/aui/text-field';
import { TextArea } from '@/components/aui/text-area';
import { OFormDialog } from '@/components/aui/o-form-dialog';
import { toast } from '@/components/aui/toaster';
import { useAllTasks } from '@/modules/issue/hooks/use-project-tasks';
import { useCreateAcceptance } from '../hooks/use-acceptance';
import type { CompletionType } from '../api/acceptance-api';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** 预选任务（任务页"生成验收契约"入口使用） */
  defaultTaskId?: string;
  onSuccess?: (acceptanceId: string) => void;
}

const COMPLETION_TYPES: Array<CompletionType | 'auto'> = [
  'auto',
  'artifact',
  'pr',
  'test_report',
  'document',
];

const acceptanceSchema = z.object({
  issueId: z.string().min(1, '请选择任务'),
  completionType: z.string(),
  title: z.string(),
  description: z.string(),
});

type AcceptanceValues = z.infer<typeof acceptanceSchema>;

function FieldLabel({ htmlFor, children }: { htmlFor: string; children: React.ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="text-xs font-medium text-muted-foreground">
      {children}
    </label>
  );
}

export function AcceptanceFormDialog({
  open,
  onOpenChange,
  defaultTaskId,
  onSuccess,
}: Props) {
  const { t } = useTranslation();
  const { data: tasksData } = useAllTasks({ pageSize: 1000 });
  const createAcceptance = useCreateAcceptance();
  // aui Dialog 常驻渲染、children 急切求值：数据空自守卫（closed 态不取任务清单也能安全渲染）
  const availableTasks = (tasksData?.data ?? []).filter((task) => !!task.projectId);

  return (
    <OFormDialog<AcceptanceValues>
      open={open}
      onOpenChange={onOpenChange}
      title={t('acceptance.form.title')}
      description={t('acceptance.emptyHint')}
      schema={acceptanceSchema}
      defaultValues={{ issueId: defaultTaskId ?? '', completionType: 'auto', title: '', description: '' }}
      submitLabel={t('common.create')}
      submitting={createAcceptance.isPending}
      onSubmit={async (values) => {
        try {
          const created = await createAcceptance.mutateAsync({
            issueId: values.issueId,
            title: values.title.trim() || undefined,
            description: values.description.trim() || undefined,
            completionType: values.completionType === 'auto' ? undefined : (values.completionType as CompletionType),
          });
          toast.success(t('common.success'));
          onSuccess?.(created.id);
        } catch (err) {
          toast.error(err instanceof Error ? err.message : String(err));
          throw err; // 失败不关窗
        }
      }}
      fields={(form) => (
        <>
          <div className="flex flex-col gap-1.5">
            <FieldLabel htmlFor="acceptance-issue">{t('acceptance.form.task')}</FieldLabel>
            <Controller
              control={form.control}
              name="issueId"
              render={({ field, fieldState }) => (
                <>
                  <Select
                    id="acceptance-issue"
                    required
                    aria-label={t('acceptance.form.task')}
                    error={fieldState.error?.message}
                    value={field.value || null}
                    onChange={field.onChange}
                    className="w-full"
                    placeholder={t('acceptance.form.taskPlaceholder')}
                    options={availableTasks.map((task) => ({ value: task.id, label: task.title }))}
                  />
                </>
              )}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <FieldLabel htmlFor="acceptance-type">{t('acceptance.form.completionType')}</FieldLabel>
            <Controller
              control={form.control}
              name="completionType"
              render={({ field }) => (
                <Select
                  id="acceptance-type"
                  aria-label={t('acceptance.form.completionType')}
                  value={field.value}
                  onChange={field.onChange}
                  className="w-full"
                  options={COMPLETION_TYPES.map((ty) => ({
                    value: ty,
                    label: ty === 'auto'
                      ? t('acceptance.form.completionTypeHint')
                      : t(`acceptance.completionType.${ty}`),
                  }))}
                />
              )}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <FieldLabel htmlFor="acceptance-title">{t('acceptance.form.name')}</FieldLabel>
            <TextField
              id="acceptance-title"
              error={form.formState.errors.title?.message}
              {...form.register('title')}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <FieldLabel htmlFor="acceptance-desc">{t('acceptance.form.description')}</FieldLabel>
            <TextArea
              id="acceptance-desc"
              inputClassName="min-h-20"
              {...form.register('description')}
            />
          </div>
        </>
      )}
    />
  );
}
