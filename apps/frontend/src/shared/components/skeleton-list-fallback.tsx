/**
 * 列表加载骨架（affectui 批 2 收编）：aui skeleton 组合件。
 * 收编三处局部 SkeletonListFallback（project-team-settings-panel / project-milestones-page /
 * project-team-page，批 1 遗留登记），签名与旧局部函数一致（count + avatar）。
 * 升级点：aui Loading 包裹 = role="status" + aria-busy + 150ms 延迟淡入（快加载不闪骨架）。
 */
import { Loading, Skeleton } from '@/components/aui/skeleton';

export function SkeletonListFallback({ count, avatar = false }: { count: number; avatar?: boolean }) {
  return (
    <Loading label="加载中" className="space-y-3">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="flex items-center gap-3">
          {avatar && <Skeleton width={40} height={40} radius="50%" className="shrink-0" />}
          <div className="flex-1 space-y-2">
            <Skeleton height={16} width="33.333%" />
            <Skeleton height={12} width="50%" />
            <Skeleton height={12} />
            <Skeleton height={12} width="66.666%" />
          </div>
        </div>
      ))}
    </Loading>
  );
}
