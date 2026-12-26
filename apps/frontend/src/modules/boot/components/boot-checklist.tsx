import { Check, CircleAlert, SkipForward } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Spinner } from '@/components/aui/spinner';
import type { BootRuntimeState } from '../types';

export interface BootChecklistProps {
  steps: BootRuntimeState[];
  className?: string;
}

/**
 * 启动自检清单（纵向步骤条，纯展示不导航；批 13 aui 化）：
 * ui/stepper（旧复合件）退役 → 自绘纵向步链（批 11 release-detail 步链同语言：
 * 圆点 + 连接线；success/skipped→绿点（skipped 用 muted 底+跳过图标）、
 * running→Spinner 旋转、error→红点、pending→序号；连接线随步状态点亮）。
 */
export function BootChecklist({ steps, className }: BootChecklistProps) {
  const passed = (s: BootRuntimeState) => s.status === 'success' || s.status === 'skipped';
  const currentIdx = steps.findIndex((s) => !passed(s));

  return (
    <ol className={cn('flex flex-col', className)} aria-label="启动自检清单">
      {steps.map((step, i) => {
        const isError = step.status === 'error';
        const isSkipped = step.status === 'skipped';
        const isRunning = step.status === 'running';
        const isLast = i === steps.length - 1;
        const active = i === currentIdx;
        return (
          <li key={step.id} className="flex w-full items-start gap-3">
            {/* 圆点 + 连接线列 */}
            <div className="flex flex-col items-center self-stretch">
              <span
                className={cn(
                  'flex size-6 shrink-0 items-center justify-center rounded-full border text-3xs font-medium',
                  passed(step) && !isSkipped && 'border-transparent bg-accent-green text-primary-foreground',
                  isSkipped && 'border-border bg-muted text-muted-foreground',
                  isRunning && 'border-primary/50 bg-background text-primary',
                  isError && 'border-transparent bg-destructive text-destructive-foreground',
                  !passed(step) && !isRunning && !isError && 'border-border bg-background text-muted-foreground',
                  !isRunning && active && 'border-primary',
                )}
                aria-current={isRunning ? 'step' : undefined}
              >
                {step.status === 'success' ? (
                  <Check className="size-3.5" />
                ) : step.status === 'skipped' ? (
                  <SkipForward className="size-3.5" />
                ) : isRunning ? (
                  <Spinner className="size-3.5 text-primary" />
                ) : isError ? (
                  <CircleAlert className="size-3.5" />
                ) : (
                  i + 1
                )}
              </span>
              {!isLast && (
                <span
                  className={cn(
                    'my-1 w-0.5 flex-1 rounded-full',
                    passed(step) && !isSkipped ? 'bg-accent-green/50' : 'bg-border',
                  )}
                  aria-hidden="true"
                />
              )}
            </div>
            {/* 标题 + 描述 */}
            <div className={cn('min-w-0 flex-1', !isLast && 'pb-5')}>
              <p
                className={cn(
                  'text-sm font-medium',
                  isError ? 'text-destructive' : passed(step) ? 'text-muted-foreground' : 'text-foreground',
                )}
              >
                {step.title}
              </p>
              <p className="mt-1 text-xs leading-snug text-muted-foreground">
                {step.detail ?? step.description}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export default BootChecklist;
