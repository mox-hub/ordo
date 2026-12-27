import { DayField } from '@/shared/components/day-field';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { CalendarRange } from 'lucide-react';
import { TextField } from '@/components/aui/text-field';
import { OFormDialog } from '@/components/aui/o-form-dialog';
import { useCreateIteration, useUpdateIteration } from '../hooks/use-project-tasks';
import type { IterationRef } from '../api/issue-api';

interface IterationFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  /** 有值 = 编辑模式（PATCH /iterations/:id）；空 = 创建模式（POST /projects/:id/iterations） */
  iteration?: IterationRef | null;
  onSuccess?: (iteration: IterationRef) => void;
}

const iterationSchema = z
  .object({
    name: z.string().trim().min(1, '迭代名称必填'),
    startDate: z.string().min(1, '开始日期必填'),
    endDate: z.string().min(1, '结束日期必填'),
  })
  .superRefine((values, ctx) => {
    if (values.endDate && values.startDate && values.endDate < values.startDate) {
      ctx.addIssue({ code: 'custom', path: ['endDate'], message: '结束日期不能早于开始日期' });
    }
  });

type IterationFormValues = z.infer<typeof iterationSchema>;

/** date-only 输入值：取服务端 YYYY-MM-DD 日历日，不进行 UTC 位移。 */
function toInputDate(value?: string | null): string {
  return value ? value.slice(0, 10) : '';
}

/**
 * 迭代创建/编辑对话框（P1-19；批 7 aui 化：FormDialog → OFormDialog，
 * RHF + Zod 契约保持，字段区改 RHF 原生 label/error 直绘）。
 * 缓存失效与错误 toast 仍收敛在 hooks（use-project-tasks.ts）。父组件以
 * `key={iteration?.id ?? 'new'}` 挂载保证创建/编辑切换时表单重置兜底。
 */
export function IterationFormDialog({
  open,
  onOpenChange,
  projectId,
  iteration,
  onSuccess,
}: IterationFormDialogProps) {
  const { t } = useTranslation();
  const isEdit = !!iteration;
  // 缓存失效与错误 toast 收敛在 hooks（use-project-tasks.ts），成功后的关单/重置在组件内
  const createIteration = useCreateIteration(projectId);
  const updateIteration = useUpdateIteration(projectId);
  const isPending = createIteration.isPending || updateIteration.isPending;

  return (
    <OFormDialog<IterationFormValues>
      open={open}
      onOpenChange={onOpenChange}
      title={
        <span className="flex items-center gap-2">
          <CalendarRange className="h-5 w-5 text-accent-purple" />
          {isEdit
            ? t('project.milestonesPage.editIteration', '编辑迭代')
            : t('project.milestonesPage.newIteration', '新建迭代')}
        </span>
      }
      description={t(
        'project.milestonesPage.iterationFormDesc',
        '按日期区间划分时间段，工单可归属到迭代跟进。',
      )}
      schema={iterationSchema}
      defaultValues={{
        name: iteration?.name ?? '',
        startDate: toInputDate(iteration?.startDate),
        endDate: toInputDate(iteration?.endDate),
      }}
      submitLabel={isEdit ? t('common.save', '保存') : t('common.create', '创建')}
      submitting={isPending}
      onSubmit={async (values) => {
        const request = isEdit
          ? updateIteration.mutateAsync({
              iterationId: iteration.id,
              data: values,
            })
          : createIteration.mutateAsync(values);
        try {
          const saved = await request;
          onSuccess?.(saved);
        } catch {
          // 错误已由 hooks toast；抛出阻断 OFormDialog 关窗
          throw new Error('iteration-submit-failed');
        }
      }}
      fields={(form) => (
        <>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="iteration-name" className="text-xs font-medium text-muted-foreground">
              {t('project.milestonesPage.iterationName', '迭代名称')}
            </label>
            <TextField
              id="iteration-name"
              placeholder={t('project.milestonesPage.iterationNamePlaceholder', '例如：Sprint 1')}
              error={form.formState.errors.name?.message}
              {...form.register('name')}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {(['startDate', 'endDate'] as const).map((key) => {
              const id = key === 'startDate' ? 'iteration-start' : 'iteration-end';
              const label =
                key === 'startDate'
                  ? t('project.milestonesPage.iterationStartDate', '开始日期')
                  : t('project.milestonesPage.iterationEndDate', '结束日期');
              return (
                <div key={key} className="flex min-w-0 flex-col gap-1.5">
                  <label htmlFor={id} className="text-xs font-medium text-muted-foreground">
                    {label}
                  </label>
                  <DayField
                    id={id}
                    required
                    label={label}
                    value={form.watch(key)}
                    onChange={(value) => {
                      form.setValue(key, value, { shouldDirty: true, shouldTouch: true });
                      if (form.formState.isSubmitted || form.getValues('endDate'))
                        void form.trigger(['startDate', 'endDate']);
                    }}
                    error={form.formState.errors[key]?.message}
                  />
                </div>
              );
            })}
          </div>
        </>
      )}
    />
  );
}
