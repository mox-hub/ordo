/* affectUI screens/app-shell.tsx @32459ff · 由 scripts/sync-affectui-screens.mjs 生成 */
import { useRef, useState, type RefObject, type PointerEvent as ReactPointerEvent, type KeyboardEvent as ReactKeyboardEvent } from 'react';
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export function Resizer({
  edge,
  label,
  value,
  default: initial,
  min,
  max,
  onChange,
  onDrag,
  root,
}: {
  edge: "left" | "right";
  label: string;
  value: number;
  default: number;
  min: number;
  max: number;
  onChange: (width: number) => void;
  onDrag: (dragging: boolean) => void;
  root: RefObject<HTMLDivElement | null>;
}) {
  const start = useRef<{ x: number; width: number; scale: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const sign = edge === "left" ? 1 : -1;
  const down = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const el = root.current;
    const scale = el && el.offsetWidth ? el.getBoundingClientRect().width / el.offsetWidth : 1;
    start.current = { x: e.clientX, width: value, scale: scale || 1 };
    e.currentTarget.setPointerCapture(e.pointerId);
    e.preventDefault();
    setDragging(true);
    onDrag(true);
  };
  const move = (e: ReactPointerEvent<HTMLDivElement>) => {
    const s = start.current;
    if (!s) return;
    onChange(clamp(Math.round(s.width + ((e.clientX - s.x) / s.scale) * sign), min, max));
  };
  const up = () => {
    if (!start.current) return;
    start.current = null;
    setDragging(false);
    onDrag(false);
  };
  const key = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 48 : 16;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      onChange(clamp(value + (e.key === "ArrowRight" ? step : -step) * sign, min, max));
    }
    if (e.key === "Home") onChange(min);
    if (e.key === "End") onChange(max);
  };
  return (
    <div
      className="ui-as-resizer"
      data-edge={edge}
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={min}
      aria-valuemax={max}
      tabIndex={0}
      data-dragging={dragging || undefined}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onLostPointerCapture={up}
      onDoubleClick={() => onChange(initial)}
      onKeyDown={key}
    />
  );
}
