import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Combobox } from '@/components/aui/combobox';
import { Select } from '@/components/aui/select';
import { Dialog } from '@/components/aui/dialog';
import { Button } from '@/components/aui/button';
import { assignPrimaryMember } from '../hooks/use-assignee-sync';
import { toast } from '@/components/aui/toaster';
import { useMembers } from '@/modules/team-member/hooks';
import { taskApi, type TaskPriority } from '../api/issue-api';

/** 批量修改的工单引用（按稳定 ID 写入，保留 shortId 供失败定位） */
export interface BatchUpdateIssueRef {
  id: string;
  title: string;
  shortId?: string | null;
}

interface BatchUpdateIssuesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  issues: BatchUpdateIssueRef[];
  /** 全部请求落定（无论成败）后回调：页面借此 refetch */
  onCompleted?: () => void;
}

const STATUS_OPTIONS = ['todo', 'in_progress', 'in_review', 'done', 'canceled'] as const;
const PRIORITY_OPTIONS: TaskPriority[] = ['low', 'medium', 'high', 'critical'];

type Attempt = {
  issue: BatchUpdateIssueRef;
  /** 关联负责人失败时，已保存的状态和优先级不再重复提交。 */
  fieldsDone: boolean;
  error?: string;
};

export function BatchUpdateIssuesDialog({
  open,
  onOpenChange,
  issues,
  onCompleted,
}: BatchUpdateIssuesDialogProps) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const { data, isLoading, isError, refetch } = useMembers({ limit: 200 });
  const [status, setStatus] = useState('');
  const [priority, setPriority] = useState('');
  const [memberId, setMemberId] = useState('');
  const [pending, setPending] = useState(false);
  const [retry, setRetry] = useState<Attempt[] | null>(null);
  const members = data?.items ?? [];
  const targets: Attempt[] = retry ?? [
    ...new Map(issues.map((issue) => [issue.id, { issue, fieldsDone: false }])).values(),
  ];
  const count = targets.length;
  const invalidMember = !!memberId && !members.some((member) => member.id === memberId);
  const disabled = pending || invalidMember || !count || !(status || priority || memberId);
  const option = { value: '', label: t('task.batchUpdate.noChange', '不修改') };
  const options = members.map((member) => ({
    value: member.id,
    label: member.displayName || member.handle || member.id,
    hint: [member.handle && '@' + member.handle, member.type === 'ai_agent' && 'AI']
      .filter(Boolean)
      .join(' · '),
    avatar: true,
    keywords: member.handle,
  }));
  const close = () => {
    setRetry(null);
    setStatus('');
    setPriority('');
    setMemberId('');
    onOpenChange(false);
  };

  const apply = async () => {
    if (disabled) return;
    setPending(true);
    try {
      const patch: Parameters<typeof taskApi.update>[1] = {};
      if (status) patch.status = status;
      if (priority) patch.priority = priority as TaskPriority;
      const failures: Attempt[] = [];
      // 分段限制并发。Member.id 走已有成员关系接口，不能传给要求 User.id 的 PATCH。
      for (let index = 0; index < count; index += 5) {
        const results = await Promise.all(
          targets.slice(index, index + 5).map(async (attempt) => {
            const { issue } = attempt;
            let { fieldsDone } = attempt;
            try {
              if (!fieldsDone && (status || priority)) {
                await taskApi.update(issue.id, patch);
                fieldsDone = true;
              }
              if (memberId) await assignPrimaryMember({ issueId: issue.id, memberId });
              return null;
            } catch (err) {
              const message =
                err instanceof Error ? err.message : String(err ?? t('task.batchUpdate.unknownError'));
              return { issue, fieldsDone, error: message };
            }
          }),
        );
        for (const result of results) if (result) failures.push(result);
      }
      for (const key of ['allTasks', 'allBugs', 'projectTasks', 'tasks']) {
        void qc.invalidateQueries({ queryKey: [key] });
      }
      for (const { issue } of targets) {
        void qc.invalidateQueries({ queryKey: ['task', issue.id] });
        if (memberId) void qc.invalidateQueries({ queryKey: ['issue-assignees', issue.id] });
      }
      onCompleted?.();
      if (!failures.length) {
        toast.success(t('task.batchUpdate.success', '已更新 {{count}} 条工单', { count }));
        close();
        return;
      }
      setRetry(failures);
      const success = count - failures.length;
      const detail = failures
        .slice(0, 3)
        .map((f) => `「${f.issue.shortId || f.issue.title}」${f.error}`)
        .join('、');
      const summary = t(
        'task.batchUpdate.partial',
        '已更新 {{success}} 条、失败 {{failed}} 条：{{detail}}{{more}}',
        {
          success,
          failed: failures.length,
          detail,
          more: failures.length > 3 ? t('task.batchUpdate.andMore', { count: failures.length }) : '',
        },
      );
      if (success) toast.info(summary, { duration: 8000 });
      else toast.error(summary, { duration: 8000 });
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog
      open={open}
      width={460}
      closeButton={false}
      onOpenChange={(next) => {
        if (!next && !pending) close();
      }}
      title={t('task.batchUpdate.title', '批量修改 {{count}} 条工单', { count })}
      description={t(retry ? 'tablePilot.retrySummary' : 'tablePilot.batchDesc')}
      footer={
        <>
          <Button variant="secondary" onClick={close} disabled={pending}>
            {t('common.cancel', '取消')}
          </Button>
          <Button onClick={apply} disabled={disabled} loading={pending}>
            {retry
              ? t('tablePilot.retry', { count })
              : t('task.batchUpdate.apply', '应用到 {{count}} 条', { count })}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4" aria-busy={pending || undefined}>
        <div inert={pending || !!retry}>
          <Combobox
            label={t('tablePilot.assignee')}
            inline
            multiple={false}
            value={memberId ? [memberId] : []}
            onChange={(ids) => setMemberId(ids[0] ?? '')}
            options={options}
            placeholder={t(isLoading ? 'common.loading' : 'tablePilot.searchMember')}
            emptyText={t(isError ? 'common.loadFailed' : 'tablePilot.noMember')}
            messages={{
              remove: (name) => t('tablePilot.remove', { name }),
              selected: (name) => t('tablePilot.chosen', { name }),
              removed: (name) => t('tablePilot.removed', { name }),
              open: t('tablePilot.open'),
              close: t('common.close'),
              picked: t('tablePilot.picked'),
              chips: t('tablePilot.chips'),
              move: t('tablePilot.move'),
              choose: t('tablePilot.choose'),
            }}
          />
        </div>
        {isError && (
          <div role="alert">
            {t('common.loadFailed')}{' '}
            <Button size="sm" onClick={() => void refetch()}>
              {t('common.retry')}
            </Button>
          </div>
        )}
        {invalidMember && <div role="alert">{t('tablePilot.memberUnavailable')}</div>}
        <Select
          label={t('tablePilot.status')}
          value={status}
          onChange={setStatus}
          disabled={pending || !!retry}
          options={[
            option,
            ...STATUS_OPTIONS.map((value) => ({ value, label: t('task.status.' + value) })),
          ]}
        />
        <Select
          label={t('tablePilot.priority')}
          value={priority}
          onChange={setPriority}
          disabled={pending || !!retry}
          options={[
            option,
            ...PRIORITY_OPTIONS.map((value) => ({ value, label: t('task.priority.' + value) })),
          ]}
        />
        <details open={!!retry} className="text-xs text-muted-foreground">
          <summary className="cursor-pointer">
            {t(retry ? 'tablePilot.failed' : 'tablePilot.review', { count })}
          </summary>
          <ul className="mt-2 space-y-2">
            {targets.map(({ issue, fieldsDone, error }) => (
              <li key={issue.id} className="break-words">
                <span className="text-foreground">
                  {issue.shortId} {issue.title}
                </span>
                {error && (
                  <p className="text-destructive">
                    {fieldsDone && t('tablePilot.assignmentOnly')} {error}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </details>
      </div>
    </Dialog>
  );
}
