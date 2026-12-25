// ordo-native 自建件（o- 前缀，D3 登记制）——affectui 无纯进度条件（方案 §5.1 C 档）
// API 对齐原 ui/progress：<Progress value={n} className/>（h-1.5=6px 为主流用法，默认高 6px）；
// 视觉走 affectui clean 语言：subtle 轨道 + primary 填充 + 宽度过渡；reduced-motion 降级。
import type { ComponentPropsWithRef } from 'react';

export type ProgressProps = ComponentPropsWithRef<'div'> & {
  /** 0~max 的当前值；缺省渲染为不确定态（缓慢往返扫动） */
  value?: number;
  max?: number;
};

export function Progress({ value, max = 100, className, ref, ...rest }: ProgressProps) {
  const finite = typeof value === 'number' && Number.isFinite(value);
  const pct = finite ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <>
      {/* React 19 hoists this into <head> once, no matter how many bars render */}
      <style href="o-progress" precedence="default">
        {css}
      </style>
      <div
        ref={ref}
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={finite ? Math.round(value!) : undefined}
        data-indeterminate={!finite || undefined}
        className={`o-prg ${className ?? ''}`}
        {...rest}
      >
        <div className="o-prg__fill" style={finite ? { width: `${pct}%` } : undefined} />
      </div>
    </>
  );
}

const css = /* css */ `
.o-prg {
  position: relative;
  height: 6px;
  overflow: hidden;
  border-radius: 999px;
  background: var(--aui-subtle, rgba(0, 0, 0, 0.06));
  box-shadow: 0 0 0 0.5px var(--aui-border, rgba(0, 0, 0, 0.1));
}
.o-prg__fill {
  height: 100%;
  border-radius: inherit;
  background: var(--aui-primary, #17171c);
  transition: width 240ms var(--aui-ease, cubic-bezier(0.2, 0, 0, 1));
}
/* 不确定态：缓慢往返扫动 */
.o-prg[data-indeterminate] .o-prg__fill {
  width: 40%;
  animation: o-prg-sweep 1.6s var(--aui-ease, cubic-bezier(0.2, 0, 0, 1)) infinite;
}
@keyframes o-prg-sweep {
  from { margin-left: -40%; }
  to { margin-left: 100%; }
}

:where(.dark, [data-theme='dark']) .o-prg {
  background: var(--aui-subtle, rgba(255, 255, 255, 0.08));
}
:where(.dark, [data-theme='dark']) .o-prg__fill {
  background: var(--aui-primary, #f0f0f2);
}

@media (prefers-reduced-motion: reduce) {
  .o-prg__fill { transition-duration: 1ms; }
  .o-prg[data-indeterminate] .o-prg__fill { animation: none; }
}
`;
