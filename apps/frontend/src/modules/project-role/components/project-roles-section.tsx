import { useState } from 'react';
import { Plus, RefreshCw } from 'lucide-react';
import { PencilEdit02Icon, Delete02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { SectionCard } from '@/components/semantic/section-card';
import { Spinner } from '@/components/aui/spinner';
import { Button } from '@/components/aui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/aui/badge';
import { Separator } from '@/components/aui/separator';
import { Skeleton } from '@/components/aui/skeleton';

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useConfirm } from '@/shared/confirm/confirm-provider';
import { PromptEditor } from '@/shared/components/prompt-editor';
import {
  useCreateProjectRole,
  useProjectRoles,
  useRemoveProjectRole,
  useSeedProjectRoles,
  useUpdateProjectRole,
} from '../hooks/use-project-roles';
import type { ExecutionRole, ProjectRole } from '../api/project-roles-api';
/** 旧复合骨架（@mox-hub/ui SkeletonList）等价物：count 张卡片的列表灰架 */
function SkeletonList({ count }: { count: number }) {
  return (
    <div className="space-y-3" role="status" aria-label="加载中">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="space-y-3 rounded-xl border border-border bg-card p-4">
          <div className="space-y-2">
            <Skeleton width="33%" height={16} />
            <Skeleton width="50%" height={12} />
          </div>
          <div className="space-y-1.5 pt-1">
            <Skeleton height={12} />
            <Skeleton width="66%" height={12} />
          </div>
        </div>
      ))}
    </div>
  );
}

const EXECUTION_ROLES: { value: ExecutionRole; label: string }[] = [
  { value: 'coder', label: 'Coder (编码)' },
  { value: 'reviewer', label: 'Reviewer (评审)' },
  { value: 'pm', label: 'PM (项目经理)' },
  { value: 'qa', label: 'QA (测试)' },
  { value: 'general', label: 'General (通用)' },
];

// 「默认 CLI Provider」选择项已随派发链退役（ADR-023）：CLI 服务商实体已删，选项不再有意义。

export function ProjectRolesSection({ projectId }: { projectId: string }) {
  const confirmDialog = useConfirm();
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<ProjectRole | null>(null);

  const { data, isLoading } = useProjectRoles(projectId);
  const seed = useSeedProjectRoles(projectId);
  const create = useCreateProjectRole(projectId);
  const update = useUpdateProjectRole(projectId);
  const remove = useRemoveProjectRole(projectId);

  const projectRoles = data?.projectRoles ?? [];
  const globalRoles = data?.globalRoles ?? [];

  const handleSeed = async () => {
    await seed.mutateAsync();
  };

  return (
    <>
      <SectionCard
        title="执行角色"
        description="项目级角色覆盖全局模板，AI 员工派发任务时优先使用本项目的定义。"
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              className="gap-1.5"
              onClick={handleSeed}
              disabled={seed.isPending}
            >
              {seed.isPending ? (
                <Spinner className="size-3.5 text-inherit" />
              ) : (
                <RefreshCw size={13} />
              )}
              从全局模板同步
            </Button>
            <Button
              size="sm"
              className="gap-1.5"
              onClick={() => setShowCreate(true)}
            >
              <Plus size={13} />
              新建角色
            </Button>
          </div>
        }
      >
        {isLoading ? (
          <SkeletonList count={3} />
        ) : (
          <div className="space-y-2">
            <div className="text-sm font-medium text-foreground">
              项目级角色 ({projectRoles.length})
            </div>
            {projectRoles.length === 0 ? (
              <div className="space-y-2 text-sm text-muted-foreground">
                <div>项目还没有执行角色。</div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleSeed}
                  disabled={seed.isPending}
                  className="h-auto p-0"
                >
                  从全局模板同步 {globalRoles.length} 个默认角色 →
                </Button>
              </div>
            ) : (
              projectRoles.map((r) => (
                <RoleRow
                  key={r.id}
                  role={r}
                  onEdit={() => setEditing(r)}
                  onDelete={async () => {
                    const ok = await confirmDialog({
                      title: '删除角色',
                      description: `确认删除角色 ${r.name}？`,
                      variant: 'destructive',
                    });
                    if (ok) remove.mutate(r.id);
                  }}
                />
              ))
            )}
          </div>
        )}

        {!isLoading && globalRoles.length > 0 ? (
          <>
            <Separator />
            <div className="space-y-2">
              <div className="text-sm font-medium text-foreground">
                全局默认模板 ({globalRoles.length})
              </div>
              <p className="text-xs text-muted-foreground">
                项目级角色未定义时，会用这里的全局模板兜底。
              </p>
              <div className="space-y-2">
                {globalRoles.map((r) => (
                  <RoleRow key={r.id} role={r} readonly />
                ))}
              </div>
            </div>
          </>
        ) : null}
      </SectionCard>

      {showCreate && (
        <RoleEditDialog
          mode="create"
          onClose={() => setShowCreate(false)}
          onSubmit={async (input) => {
            await create.mutateAsync(input);
            setShowCreate(false);
          }}
        />
      )}

      {editing && (
        <RoleEditDialog
          mode="edit"
          role={editing}
          onClose={() => setEditing(null)}
          onSubmit={async (input) => {
            await update.mutateAsync({ id: editing.id, data: input });
            setEditing(null);
          }}
        />
      )}
    </>
  );
}

function RoleRow({
  role,
  onEdit,
  onDelete,
  readonly,
}: {
  role: ProjectRole;
  onEdit?: () => void;
  onDelete?: () => void;
  readonly?: boolean;
}) {
  return (
    <div className="flex items-center justify-between rounded-md border border-border p-3 hover:bg-accent/30 transition">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="font-medium">{role.name}</span>
          <Badge tone="neutral" className="font-mono text-xs">
            {role.key}
          </Badge>
          <Badge tone="neutral" className="text-xs">
            {role.executionRole}
          </Badge>
        </div>
        {role.description && (
          <div className="text-xs text-muted-foreground mt-1">
            {role.description}
          </div>
        )}
      </div>
      {!readonly && (
        <div className="flex gap-1">
          <Button
            variant="ghost"
            size="sm"
            icon={<HugeiconsIcon icon={PencilEdit02Icon} size={14} />}
            aria-label="编辑角色"
            onClick={onEdit}
          />
          <Button
            variant="ghost"
            size="sm"
            icon={<HugeiconsIcon icon={Delete02Icon} size={14} />}
            className="text-destructive hover:text-destructive"
            aria-label="删除角色"
            onClick={onDelete}
          />
        </div>
      )}
    </div>
  );
}

function RoleEditDialog({
  mode,
  role,
  onClose,
  onSubmit,
}: {
  mode: 'create' | 'edit';
  role?: ProjectRole;
  onClose: () => void;
  onSubmit: (input: {
    key?: string;
    name: string;
    description?: string;
    executionRole: ExecutionRole;
    promptHint?: string;
  }) => Promise<void>;
}) {
  const [key, setKey] = useState(role?.key ?? '');
  const [name, setName] = useState(role?.name ?? '');
  const [description, setDescription] = useState(role?.description ?? '');
  const [executionRole, setExecutionRole] = useState<ExecutionRole>(
    role?.executionRole ?? 'general',
  );
  const [promptHint, setPromptHint] = useState(role?.promptHint ?? '');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onSubmit({
        key: mode === 'create' ? key : undefined,
        name,
        description: description || undefined,
        executionRole,
        promptHint: promptHint || undefined,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{mode === 'create' ? '新建角色' : '编辑角色'}</DialogTitle>
          <DialogDescription>
            角色决定 AI 员工接收任务时的行为风格与默认 CLI。
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === 'create' && (
            <div className="space-y-1.5">
              <label className="text-xs font-medium">Key (唯一标识) *</label>
              <Input
                value={key}
                onChange={(e) => setKey(e.target.value)}
                placeholder="如: coder"
                required
              />
            </div>
          )}
          <div className="space-y-1.5">
            <label className="text-xs font-medium">名称 *</label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="如: Coder"
              required
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium">描述</label>
            <Input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="如: 负责按需求实现代码改动"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium">执行角色</label>
            <Select
              value={executionRole}
              onValueChange={(v) => setExecutionRole(v as ExecutionRole)}
              items={EXECUTION_ROLES}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {EXECUTION_ROLES.map((r) => (
                  <SelectItem key={r.value} value={r.value}>
                    {r.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium">
              角色约定（该角色成员的 AI 执行者继承）
            </label>
            <PromptEditor
              value={promptHint}
              onChange={setPromptHint}
              placeholder="如: 提交前跑 lint 与测试、按团队规范命名..."
              rows={4}
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onClose}
            >
              取消
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={submitting || !name || (mode === 'create' && !key)}
            >
              {submitting ? '保存中…' : mode === 'create' ? '创建' : '保存'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
