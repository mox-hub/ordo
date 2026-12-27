import { X } from 'lucide-react';
import { IconButton } from '@/components/aui/icon-button';
import { parseCalendarDay } from '@/shared/components/day-field';
/**
 * CreateReleaseDialog - 新建发版（批四·FormDialog 标准化迁移件 7/8；批 11 aui 化：OFormDialog）。
 *
 * semantic/form-dialog + ui/form 复合件退役 → o-form-dialog（RHF+Zod §13.1 合同保持，
 * 字段区改 RHF 原生 label/error 直绘）。版本推荐（recommend）、里程碑预填计划时间（CAP-A-16
 * 计划轴单一来源）、热修基线候选（批三血缘）等联动保持原逻辑：projectId/
 * version/name/milestone/hotfixOf 走表单字段，plannedAt/platforms 为伴随状态
 * 提交时合并。
 */
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/aui/button';
import { Checkbox } from '@/components/aui/checkbox';
import { DatePicker } from '@/components/aui/date-picker';
import { TextField as Input } from '@/components/aui/text-field';
import { Select } from '@/components/aui/select';
import { OFormDialog } from '@/components/aui/o-form-dialog';
import { toast } from '@/components/aui/toaster';
import { useProjectMilestones } from '@/modules/issue/hooks/use-project-tasks';
import { useCreateRelease, useRecommendVersion } from '../hooks/use-releases';
import {
  RELEASE_PLATFORMS,
  RELEASE_PLATFORM_LABELS,
  type ReleasePlatform,
  type ReleaseStatus,
} from '../api/release-api';

const createReleaseSchema = z.object({
  projectId: z.string().min(1, '请选择项目'),
  version: z.string().trim().min(1, '请输入版本号'),
  name: z.string().optional(),
  milestoneId: z.string().optional(),
  hotfixOfId: z.string().optional(),
});

type CreateReleaseValues = z.infer<typeof createReleaseSchema>;

export interface CreateReleaseDialogProps {
  open: boolean;
  projectId: string;
  projects: Array<{ id: string; name: string }>;
  releases: Array<{
    id: string;
    projectId: string;
    status: ReleaseStatus;
    version: string;
    name?: string | null;
  }>;
  onClose: () => void;
  onCreated: (id: string) => void;
}

export function CreateReleaseDialog({
  open,
  projectId,
  projects,
  releases,
  onClose,
  onCreated,
}: CreateReleaseDialogProps) {
  const { t, i18n } = useTranslation();
  const [pidOverride, setPidOverride] = useState<string | null>(null);
  const pid = pidOverride ?? projectId;
  // 伴随状态：计划时间与目标平台（联动型控件，提交时与表单字段合并）
  const [plannedAt, setPlannedAt] = useState<Date | null>(null);
  const [platforms, setPlatforms] = useState<ReleasePlatform[]>([]);
  const [basis, setBasis] = useState('');

  const recommend = useRecommendVersion(pid || undefined);
  const create = useCreateRelease();
  // 所属里程碑（CAP-A-16 计划-交付轴）：数据源 = 该项目的 milestones 列表
  const { data: milestones } = useProjectMilestones(pid || undefined);
  // 热修基线候选（批三血缘）：同项目已发布发版，版本倒序
  const hotfixCandidates = useMemo(
    () =>
      releases
        .filter((r) => r.projectId === pid && r.status === 'released')
        .sort((a, b) => b.version.localeCompare(a.version)),
    [releases, pid],
  );

  return (
    <OFormDialog<CreateReleaseValues>
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setPidOverride(null);
          setPlannedAt(null);
          setPlatforms([]);
          setBasis('');
          onClose();
        }
      }}
      title={t('release.create.title')}
      description={t('release.create.desc')}
      width={550}
      schema={createReleaseSchema}
      defaultValues={{ projectId, version: '', name: '', milestoneId: '', hotfixOfId: '' }}
      submitLabel={t('release.create.submit')}
      submitting={create.isPending}
      onSubmit={async (values) => {
        try {
          const release = await create.mutateAsync({
            projectId: values.projectId,
            version: values.version.trim(),
            name: values.name?.trim() || undefined,
            milestoneId: values.milestoneId || null,
            plannedAt: plannedAt ? plannedAt.toISOString() : null,
            platforms: platforms.length ? platforms : null,
            hotfixOfId: values.hotfixOfId || null,
          });
          toast.success(t('release.create.created'));
          onCreated(release.id);
        } catch (err) {
          toast.error((err as Error).message);
          throw err; // 失败不关窗
        }
      }}
      fields={(form) => {
        const watchPid = form.watch('projectId') || pid;
        const handleMilestoneChange = (mid: string) => {
          form.setValue('milestoneId', mid);
          if (mid) {
            const target = milestones?.find((m) => m.id === mid)?.targetDate;
            // 计划轴单一来源不双填：选中里程碑且未手选计划时间时预填 targetDate
            if (target && !plannedAt) setPlannedAt(parseCalendarDay(target));
          }
        };
        return (
          <>
            <Select
              label={t('release.create.project')}
              required
              value={form.watch('projectId')}
              onChange={(v) => {
                if (v === form.getValues('projectId')) return;
                form.setValue('projectId', v, { shouldValidate: true, shouldDirty: true });
                form.setValue('milestoneId', '');
                form.setValue('hotfixOfId', '');
                setBasis('');
                setPlannedAt(null);
                setPidOverride(v);
              }}
              error={form.formState.errors.projectId?.message}
              options={[
                { value: '', label: t('release.filter.pickProject') },
                ...projects.map((p) => ({ value: p.id, label: p.name })),
              ]}
            />
            <div className="flex flex-col gap-1.5">
              <label htmlFor="release-create-version" className="text-xs font-medium">
                {t('release.create.version')}
              </label>
              <div className="flex items-start gap-2">
                <Input
                  id="release-create-version"
                  aria-label={t('release.create.version')}
                  placeholder="1.0.0"
                  required
                  className="min-w-0 flex-1"
                  inputClassName="font-mono text-xs"
                  error={form.formState.errors.version?.message}
                  {...form.register('version', { onChange: () => setBasis('') })}
                />
                <Button
                  icon={
                    <Sparkles
                      className={cn('size-3 text-accent-purple', recommend.isPending && 'animate-pulse')}
                    />
                  }
                  variant="secondary"
                  disabled={!watchPid || recommend.isPending}
                  onClick={() => {
                    const previousVersion = form.getValues('version');
                    recommend.mutate(undefined, {
                      onSuccess: (r) => {
                        if (
                          form.getValues('projectId') !== watchPid ||
                          form.getValues('version') !== previousVersion
                        )
                          return;
                        form.setValue('version', r.recommended, {
                          shouldValidate: true,
                          shouldDirty: true,
                        });
                        setBasis(
                          t('release.create.basis', {
                            base: r.base,
                            type: t(`release.create.type.${r.releaseType}`),
                          }),
                        );
                      },
                      onError: (err) => toast.error((err as Error).message),
                    });
                  }}
                >
                  {t('release.create.recommend')}
                </Button>
              </div>
              {basis ? <p className="text-2xs text-content-text-muted">{basis}</p> : null}
            </div>
            <Input label={t('release.create.nameLabel')} {...form.register('name')} />
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="min-w-0" data-testid="release-milestone-select">
                <Select
                  label={t('release.create.milestoneLabel')}
                  value={form.watch('milestoneId') ?? ''}
                  onChange={handleMilestoneChange}
                  disabled={!watchPid}
                  options={[
                    { value: '', label: t('release.create.milestoneNone') },
                    ...(milestones ?? []).map((m) => ({ value: m.id, label: m.name })),
                  ]}
                />
              </div>
              <div className="min-w-0" data-testid="release-plannedat-picker">
                <div className="flex items-end gap-1">
                  <DatePicker
                    label={t('release.create.plannedAt')}
                    value={plannedAt}
                    locale={i18n?.resolvedLanguage}
                    onChange={setPlannedAt}
                    placeholder={t('release.create.plannedAtPlaceholder')}
                    className="min-w-0 flex-1"
                  />
                  {plannedAt && (
                    <IconButton
                      label={t('tablePilot.clearPlan')}
                      icon={<X size={14} />}
                      onClick={() => setPlannedAt(null)}
                    />
                  )}
                </div>
              </div>
            </div>
            <div data-testid="release-hotfix-select">
              <Select
                label={t('release.create.hotfixOf')}
                value={form.watch('hotfixOfId') ?? ''}
                onChange={(v) => form.setValue('hotfixOfId', v, { shouldDirty: true })}
                disabled={!watchPid || !hotfixCandidates.length}
                options={[
                  { value: '', label: t('release.create.hotfixNone') },
                  ...hotfixCandidates.map((r) => ({
                    value: r.id,
                    label: 'v' + r.version + (r.name ? ' ' + r.name : ''),
                  })),
                ]}
              />
            </div>
            <div
              role="group"
              aria-labelledby="release-platforms"
              className="flex flex-col gap-1.5"
              data-testid="release-platform-checks"
            >
              <span id="release-platforms" className="text-xs font-medium">
                {t('release.create.platforms')}
              </span>
              <div className="flex flex-wrap gap-x-3 gap-y-1.5">
                {RELEASE_PLATFORMS.map((p) => (
                  <Checkbox
                    key={p}
                    checked={platforms.includes(p)}
                    onChange={() =>
                      setPlatforms((prev) =>
                        prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p],
                      )
                    }
                    label={RELEASE_PLATFORM_LABELS[p]}
                  />
                ))}
              </div>
            </div>
          </>
        );
      }}
    />
  );
}
