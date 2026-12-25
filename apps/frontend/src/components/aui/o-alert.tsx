// ordo-native 自建件（o- 前缀，D3 登记制）——affectui 无对应件（方案 §5.1 C 档）
// API 对齐原 ui/alert（shadcn 复合式：Alert/AlertTitle/AlertDescription）以最小化消费方改动；
// 视觉走 affectui clean 语言：--aui- token、发丝边、白卡面、语义色仅用于 variant 标注。
import type { ComponentPropsWithRef } from 'react';

export type AlertVariant = 'default' | 'destructive' | 'warning' | 'success' | 'info';

export type AlertProps = ComponentPropsWithRef<'div'> & { variant?: AlertVariant };

export function Alert({ variant = 'default', className, children, ref, ...rest }: AlertProps) {
  const tone = ['default', 'destructive', 'warning', 'success', 'info'].includes(variant)
    ? variant
    : 'default';
  return (
    <>
      {/* React 19 hoists this into <head> once, no matter how many alerts render */}
      <style href="o-alert" precedence="default">
        {css}
      </style>
      <div ref={ref} role="alert" data-variant={tone} className={`o-alc ${className ?? ''}`} {...rest}>
        {children}
      </div>
    </>
  );
}

export function AlertTitle({ className, children, ref, ...rest }: ComponentPropsWithRef<'div'>) {
  return (
    <div ref={ref} className={`o-alc__title ${className ?? ''}`} {...rest}>
      {children}
    </div>
  );
}

export function AlertDescription({
  className,
  children,
  ref,
  ...rest
}: ComponentPropsWithRef<'div'>) {
  return (
    <div ref={ref} className={`o-alc__desc ${className ?? ''}`} {...rest}>
      {children}
    </div>
  );
}

const css = /* css */ `
.o-alc {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 12px;
  border-radius: var(--aui-radius-lg, 8px);
  background: var(--aui-surface, #fff);
  box-shadow:
    0 0 0 0.5px var(--aui-border, rgba(0, 0, 0, 0.12)),
    0 1px 2px rgba(0, 0, 0, 0.04);
  color: var(--aui-ink, #17171c);
  container-type: inline-size;
}
.o-alc__title {
  font-size: 13px;
  font-weight: 600;
  line-height: 1.4;
}
.o-alc__desc {
  font-size: 12.5px;
  line-height: 1.5;
  color: var(--aui-muted, #6c6c75);
}
/* 语义 variant：图标槽由消费方自带；只做低调的语义标注（文字与发丝边着色），不加彩底彩点（affectui 安静色规则） */
.o-alc[data-variant='destructive'] { box-shadow: 0 0 0 0.5px color-mix(in srgb, var(--aui-danger, #d5455c) 45%, transparent), 0 1px 2px rgba(0, 0, 0, 0.04); }
.o-alc[data-variant='destructive'] .o-alc__title { color: var(--aui-danger, #d5455c); }
.o-alc[data-variant='warning'] { box-shadow: 0 0 0 0.5px color-mix(in srgb, var(--aui-warning, #b8860b) 45%, transparent), 0 1px 2px rgba(0, 0, 0, 0.04); }
.o-alc[data-variant='warning'] .o-alc__title { color: var(--aui-warning, #b8860b); }
.o-alc[data-variant='success'] { box-shadow: 0 0 0 0.5px color-mix(in srgb, var(--aui-success, #3d9a6e) 45%, transparent), 0 1px 2px rgba(0, 0, 0, 0.04); }
.o-alc[data-variant='success'] .o-alc__title { color: var(--aui-success, #3d9a6e); }
.o-alc[data-variant='info'] { box-shadow: 0 0 0 0.5px color-mix(in srgb, var(--aui-info, #4a90d9) 45%, transparent), 0 1px 2px rgba(0, 0, 0, 0.04); }
.o-alc[data-variant='info'] .o-alc__title { color: var(--aui-info, #4a90d9); }

@supports not (color-mix(in srgb, red 10%, transparent)) {
  .o-alc[data-variant='destructive'] { box-shadow: 0 0 0 1px var(--aui-danger, #d5455c); }
}

:where(.dark, [data-theme='dark']) .o-alc {
  background: var(--aui-surface, #1c1c22);
  color: var(--aui-ink, #f0f0f2);
}
:where(.dark, [data-theme='dark']) .o-alc__desc { color: var(--aui-muted, #9a9aa4); }
`;
