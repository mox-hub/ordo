import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { Button } from '@/components/aui/button';
import { Alert, AlertDescription } from '@/components/aui/o-alert';
import { StatusDefinitionList, type StatusDefinitionLike } from '@/shared/components/status-definition-list';
import {
  StatusDefinitionDialog,
  type StatusDefinitionDraft,
} from '@/shared/components/status-definition-dialog';
import { EmptyState } from '@/shared/components/empty-state';
import { Skeleton } from '@/components/aui/skeleton';

import { toast } from '@/components/aui/toaster';
import { useConfirm } from '@/shared/confirm/use-confirm';
import { useAuth } from '@/modules/auth/hooks/use-auth';
import {
  useStatuses,
  useCreateStatus,
  useUpdateStatus,
  useDeleteStatus,
} from '../hooks/use-metadata';
import { useStatusVisualMap } from '../hooks/use-status-visual-map';
import { useAllTasks } from '@/modules/issue/hooks/use-project-tasks';
import { useProjectList } from '@/modules/project/hooks/use-project-list';

/** key 计数（批 14 内联，原 semantic/filter-chips → @mox-hub/ui-next countBy 同口径） */
function countBy<T>(items: T[], keyOf: (item: T) => string | null | undefined): Map<string, number> {
  const counts = new Map<string, number>();
  for (const item of items) {
    const key = keyOf(item);
    if (!key) continue;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}
/** 旧复合骨架（@mox-hub/ui SkeletonTable）等价物：表头 + rows×columns 灰条（aui Skeleton 组合） */
function SkeletonTable({ rows, columns }: { rows: number; columns: number }) {
  return (
    <div className="space-y-3" role="status" aria-label="加载中">
      <div className="flex gap-3 px-1">
        {Array.from({ length: columns }).map((_, i) => (
          <Skeleton key={i} height={16} className="flex-1" />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 rounded-lg border border-border p-3">
          {Array.from({ length: columns }).map((_, j) => (
            <Skeleton key={j} height={16} className="flex-1" />
          ))}
        </div>
      ))}
    </div>
  );
}

/** 拉满一页等效全量（与任务页 PAGE_SIZE 同口径） */
const COUNT_PAGE_SIZE = 1000;

export type StatusFamily = 'task' | 'project';

export interface StatusFamilyPanelProps {
  /** 状态族类型（task / project） */
  family: StatusFamily;
  /** 行尾工单计数（默认开） */
  withCounts?: boolean;
  /** 任务族行 hover「查看任务」深链（默认关） */
  withViewTasks?: boolean;
  /** 空态标题 */
  emptyTitle?: string;
}

/**
 * 状态族管理面板（设置·状态 / 类型详情·状态 两处收编的唯一装配）：
 * 取数 + 工单计数 + 分组列表 + 新建/编辑/流转配置/删除 + 拖拽重排，全部走真实 metadata API。
 * 非管理员自动降级为只读浏览（服务端 RolesGuard 同口径）。
 */
export function StatusFamilyPanel({
  family,
  withCounts = true,
  withViewTasks = false,
  emptyTitle,
}: StatusFamilyPanelProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const confirmAction = useConfirm();
  const { isAdmin } = useAuth();
  const { data: statuses = [], isLoading, error, refetch } = useStatuses(undefined, family);
  // 动态视觉映射：行内 Frame 的 tone / 兜底 icon 来源（定义 color/icon 优先）
  const visualMap = useStatusVisualMap(family);
  const createStatus = useCreateStatus();
  const updateStatus = useUpdateStatus();
  const deleteStatus = useDeleteStatus();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<StatusDefinitionLike | null>(null);
  const [createGroup, setCreateGroup] = useState<string | undefined>(undefined);

  // 工单计数（行尾「N 个」）：任务族按 status、项目族按 workflowStatus，各拉满一页
  const { data: tasksData } = useAllTasks(
    { page: 1, pageSize: COUNT_PAGE_SIZE },
    { enabled: withCounts && family === 'task', placeholderData: (prev) => prev },
  );
  const { data: projectsResponse } = useProjectList();
  const counts = useMemo<Record<string, number> | undefined>(() => {
    if (!withCounts) return undefined;
    if (family === 'task') {
      return Object.fromEntries(
        countBy(tasksData?.data ?? [], (task) => task.status),
      ) as Record<string, number>;
    }
    return Object.fromEntries(
      countBy(projectsResponse?.items ?? [], (p) => p.workflowStatus),
    ) as Record<string, number>;
  }, [withCounts, family, tasksData, projectsResponse]);

  const openCreate = (group: string) => {
    setEditing(null);
    setCreateGroup(group);
    setDialogOpen(true);
  };

  const openEdit = (def: StatusDefinitionLike) => {
    if (!isAdmin) return;
    setEditing(def);
    setCreateGroup(undefined);
    setDialogOpen(true);
  };

  const handleSubmit = async (draft: StatusDefinitionDraft) => {
    try {
      if (editing) {
        await updateStatus.mutateAsync({ id: editing.id, data: draft });
        toast.success(t('settings.statusSaved', '状态已保存'));
      } else {
        await createStatus.mutateAsync(draft);
        toast.success(t('settings.statusCreated', '状态已创建'));
      }
      setDialogOpen(false);
      setEditing(null);
    } catch (e) {
      toast.error((e as Error).message || t('settings.saveFailed'));
    }
  };

  const handleDelete = async (def: StatusDefinitionLike) => {
    const ok = await confirmAction({
      title: t('settings.deleteStatusTitle', '删除状态'),
      description: t('settings.deleteStatusConfirm', {
        name: def.name,
        count: counts?.[def.key] ?? 0,
      }),
      confirmText: t('common.delete'),
      cancelText: t('common.cancel'),
      variant: 'destructive',
    });
    if (!ok) return;
    try {
      await deleteStatus.mutateAsync(def.id);
      toast.success(t('settings.statusDeleted', '状态已删除'));
      setDialogOpen(false);
      setEditing(null);
    } catch (e) {
      toast.error((e as Error).message || t('settings.deleteFailed'));
    }
  };

  // 组内落放重排：order 以 10 步长重排，仅提交位置变化的项；真实顺序由服务端回读生效
  const handleReorderCommit = async (groupDefs: StatusDefinitionLike[]) => {
    try {
      await Promise.all(
        groupDefs
          .map((def, index) => ({ id: def.id, currentOrder: def.order, order: (index + 1) * 10 }))
          .filter(({ currentOrder, order }) => currentOrder !== order)
          .map(({ id, order }) => updateStatus.mutateAsync({ id, data: { order } })),
      );
    } catch (e) {
      toast.error((e as Error).message || t('settings.updateFailed'));
    }
  };

  return (
    <>
      {isLoading ? (
        <div className="overflow-hidden rounded-lg border border-border bg-card">
          <SkeletonTable rows={6} columns={3} />
        </div>
      ) : error ? (
        <Alert variant="destructive">
          <AlertDescription className="flex items-center justify-between gap-3">
            <span>{t('settings.statusLoadFailed')}</span>
            <Button size="sm" variant="secondary" onClick={() => void refetch()}>
              {t('common.retry', '重试')}
            </Button>
          </AlertDescription>
        </Alert>
      ) : statuses.length === 0 ? (
        <EmptyState
          title={emptyTitle ?? t('settings.noStatuses')}
          action={
            isAdmin ? (
              <Button size="sm" className="gap-1" onClick={() => openCreate('backlog')}>
                <Plus className="size-4" />
                {t('settings.addStatus', '新建状态')}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <StatusDefinitionList
          definitions={statuses}
          visualMap={visualMap}
          counts={counts}
          onCreate={isAdmin ? openCreate : undefined}
          onEdit={openEdit}
          onReorderCommit={isAdmin ? (next) => void handleReorderCommit(next) : undefined}
          onViewTasks={
            withViewTasks && family === 'task'
              ? (def) => navigate(`/app/issues?f_status=${encodeURIComponent(def.key)}`)
              : undefined
          }
        />
      )}

      <StatusDefinitionDialog
        key={`${editing?.id ?? 'new'}-${String(dialogOpen)}`}
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) setEditing(null);
        }}
        type={family}
        editing={editing}
        defaultGroup={createGroup}
        definitions={statuses}
        onSubmit={handleSubmit}
        onDelete={isAdmin && editing ? handleDelete : undefined}
        saving={createStatus.isPending || updateStatus.isPending}
        deleting={deleteStatus.isPending}
      />
    </>
  );
}
