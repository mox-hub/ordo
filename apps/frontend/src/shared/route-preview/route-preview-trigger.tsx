/**
 * RoutePreviewTrigger - 路由预览卡片触发器
 *
 * 把任意元素（tab 胶囊 / 侧栏收藏项）挂上 hover 预览卡。
 * children 是触发元素，作为 aui HoverCard 的单子元素被克隆（事件处理器链式合并、
 * ref 组合），因此要求它能透传 props 到最终 DOM（div / NavLink / a 等）。
 *
 * 外层还能再嵌其它 cloneElement 型包装（如 tab-bar 的 ContextMenu 兼容层）：
 * 本组件透传 rest props 给触发子元素，避免两层 clone 因 ref 覆盖互相打架。
 */

import type { ReactElement } from 'react';
import type { StatusIconComponent } from '@/shared/status/status-visuals';
import { HoverCard } from '@/components/aui/hover-card';
import { RoutePreviewCard } from './route-preview-card';
import { resolveRoutePreview } from './route-preview-registry';

/** 旧 hover-card size 四档（w-56/64/72/80）→ aui HoverCard width 档 */
const SIZE_WIDTH = { sm: 224, md: 256, lg: 288, xl: 320 } as const;

export interface RoutePreviewTriggerProps {
  path: string;
  title?: string;
  icon?: StatusIconComponent;
  side?: 'top' | 'bottom' | 'left' | 'right';
  align?: 'start' | 'center' | 'end';
  /** 卡片宽度档位（默认根据路由类型智能分发：acceptance/execution 为 xl，其余为 lg） */
  size?: keyof typeof SIZE_WIDTH;
  /** hover 打开延迟（ms），避免鼠标快速划过时误弹；默认 300 */
  delay?: number;
  /** hover 离开后关闭延迟（ms）；默认 150 */
  closeDelay?: number;
  /** 触发元素（被 aui HoverCard 克隆并挂 hover 处理器） */
  children: ReactElement;
  className?: string;
}

export function RoutePreviewTrigger({
  path,
  title,
  icon,
  side = 'bottom',
  align = 'start',
  size,
  delay = 300,
  closeDelay = 150,
  children,
  className,
}: RoutePreviewTriggerProps) {
  const match = resolveRoutePreview(path);
  const resolvedSize =
    size ?? (match.type === 'acceptance' || match.type === 'execution' ? 'xl' : 'lg');

  return (
    <HoverCard
      content={<RoutePreviewCard path={path} fallbackTitle={title} fallbackIcon={icon} />}
      side={side}
      align={align}
      width={SIZE_WIDTH[resolvedSize]}
      openDelay={delay}
      closeDelay={closeDelay}
      className={className}
    >
      {children}
    </HoverCard>
  );
}
