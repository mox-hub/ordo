/**
 * o-form-dialog —— 表单对话框（aui 自建件，D3 登记制）。
 *
 * 来源：affectui screens 视觉语言重排（批 7）——替代 semantic/form-dialog
 * （@mox-hub/patterns FormDialog）在工单/验收域的消费。合同保持：
 * - RHF + zodResolver（schema 唯一校验真相源，§13.1）；
 * - open 时 reset(defaultValues)；提交成功（onSubmit 不抛错）自动关窗；
 * - onSubmit 抛错 = 保存失败，保持打开（调用方自行 toast）；
 * - 提交中禁用按钮（外部 submitting 与内部 isSubmitting 取或）。
 * 弹层容器换 aui Dialog（常驻原生 <dialog>，children 急切求值——调用方注意
 * fields 内数据自守卫）；动作行置于 form 内部（aui Dialog footer 槽在
 * form 外，submit 语义需按钮随表单渲染）。
 */
import { useEffect, useRef, useId } from 'react';
import { useForm, type DefaultValues, type UseFormReturn } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { ZodType } from 'zod';
import { useTranslation } from 'react-i18next';
import { Dialog } from '@/components/aui/dialog';
import { Button } from '@/components/aui/button';
import { Spinner } from '@/components/aui/spinner';

export interface OFormDialogProps<T extends Record<string, unknown>> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: React.ReactNode;
  description?: React.ReactNode;
  /** Zod schema：唯一校验真相源，错误文案由 schema 提供 */
  schema: ZodType<T>;
  defaultValues: DefaultValues<T>;
  /** 提交回调：抛错由消费方自行 toast；返回即视为成功关窗 */
  onSubmit: (values: T) => Promise<void> | void;
  submitLabel: string;
  /** 外部提交中态（mutation isPending）；与内部 submitting 取或 */
  submitting?: boolean;
  /** 字段段：消费方经 render prop 持 RHF 实例渲染 */
  fields: (form: UseFormReturn<T>) => React.ReactNode;
  /** 内容区宽度（透传 aui Dialog width） */
  width?: number;
  cancelLabel?: string;
}

export function OFormDialog<T extends Record<string, unknown>>({
  open,
  onOpenChange,
  title,
  description,
  schema,
  defaultValues,
  onSubmit,
  submitLabel,
  submitting: externalSubmitting = false,
  fields,
  width,
  cancelLabel,
}: OFormDialogProps<T>) {
  const { t } = useTranslation();
  const formId = useId();
  const locked = useRef(false);
  const form = useForm<T>({
    // zod v4 + resolvers v6：ZodType<T> 输入侧推为 unknown，单点断言对齐（契约由消费方保证）
    resolver: zodResolver(schema as never),
    defaultValues,
    mode: 'onBlur',
  });
  useEffect(() => {
    if (open) form.reset(defaultValues);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const internalSubmitting = form.formState.isSubmitting;
  const submitting = externalSubmitting || internalSubmitting;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && (submitting || locked.current)) return;
        onOpenChange(next);
      }}
      title={title}
      description={description}
      width={width}
    >
      <form
        id={formId}
        aria-busy={submitting}
        onSubmit={(event) => {
          event.preventDefault();
          if (submitting || locked.current) return;
          locked.current = true;
          // 先锁住校验窗口。失败时保留原值，接口详情由业务层展示。
          void form
            .handleSubmit(
              async (values) => {
                form.clearErrors('root');
                await onSubmit(values);
                onOpenChange(false);
              },
              () => {
                requestAnimationFrame(() =>
                  document
                    .getElementById(formId)
                    ?.querySelector<HTMLElement>('[aria-invalid=true]')
                    ?.focus(),
                );
              },
            )(event)
            .catch(() => {
              form.setError('root.server', { message: t('tablePilot.saveError') });
            })
            .finally(() => {
              locked.current = false;
            });
        }}
        className="flex flex-col gap-4"
        noValidate
      >
        <div className="flex flex-col gap-4">{fields(form)}</div>
        {form.formState.errors.root?.server?.message && (
          <p className="text-xs text-destructive" role="alert">
            {form.formState.errors.root.server.message}
          </p>
        )}
        <div className="flex justify-end gap-2 border-t border-border/60 pt-3">
          <Button
            type="button"
            variant="secondary"
            onClick={() => onOpenChange(false)}
            disabled={submitting}
          >
            {cancelLabel ?? t('common.cancel', '取消')}
          </Button>
          <Button type="submit" disabled={submitting} data-ai-action="form-dialog-submit">
            {submitting && <Spinner className="size-3 text-inherit" />}
            {submitting ? `${submitLabel}…` : submitLabel}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
