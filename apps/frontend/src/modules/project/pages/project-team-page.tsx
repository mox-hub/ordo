import { MemberIdentity } from '@/shared/layout/affectui/preferences';
import { useMemo, useState, type CSSProperties } from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangleIcon, Search } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/aui/o-alert';
import { SkeletonListFallback } from '@/shared/components/skeleton-list-fallback';
import { TextField as Input } from '@/components/aui/text-field';
import { Avatar } from '@/components/aui/avatar';
import { ODetailSection } from '@/components/aui/o-detail-section';
import { Progress } from '@/components/aui/o-progress';
import { EmptyState } from '@/shared/components/empty-state';
import { cn } from '@/lib/utils';
import { useProjectDashboardSummary } from '../hooks/use-project-dashboard-summary';
import { ProjectDetailFrame } from '../components/dashboard/project-detail-frame';
// CAP-P-01 五期 IA 裁决（2026-09-22）：项目-角色关联解除，ProjectRolesSection 摘除
// （ProjectRoleDefinition 无成员绑定外键、无权限实效，模块 UI 撤离，API 与表暂留）
import { ProjectTeamBindings } from '../components/project-team-bindings';
import { CORE_AI_PAGE_IDS } from '@/shared/layout/ai-identifiers';

function workloadColor(load: number) {
  if (load >= 70) return 'text-accent-red';
  if (load >= 40) return 'text-accent-yellow';
  return 'text-accent-green';
}

// 负荷语义色：o-progress 填充色走 --aui-primary（CSS 变量继承，根元素覆盖即着色）。
// 旧 data-slot=progress-indicator 选择器与 Tailwind bg-* 覆盖对 o-progress 均不生效
// （aui 运行时注入样式未分层，晚于 Tailwind utilities，批 1 README 裁决口径）。
function workloadIndicatorStyle(load: number): CSSProperties {
  if (load >= 70) return { '--aui-primary': 'var(--aui-danger)' } as CSSProperties;
  if (load >= 40) return { '--aui-primary': 'var(--aui-warning)' } as CSSProperties;
  return { '--aui-primary': 'var(--aui-success)' } as CSSProperties;
}

export function ProjectTeamPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { t } = useTranslation();
  const { data: summary, isLoading, isError, error } = useProjectDashboardSummary(projectId);
  const [searchKeyword, setSearchKeyword] = useState('');

  const members = useMemo(() => summary?.teamWorkload ?? [], [summary?.teamWorkload]);
  const filteredMembers = useMemo(
    () =>
      members.filter((member) =>
        member.memberName.toLowerCase().includes(searchKeyword.trim().toLowerCase()),
      ),
    [members, searchKeyword],
  );

  if (!projectId) {
    return <div className="p-6 text-sm text-muted-foreground">{t('project.detail.notFound')}</div>;
  }

  return (
    <ProjectDetailFrame
      aiPage={CORE_AI_PAGE_IDS.projectTeam}
      projectId={projectId}
      projectName={summary?.projectMeta.name}
      title={t('project.detail.team')}
      hideBreadcrumb
      description={t('project.detail.teamDesc', {
        count: members.length,
        visibility: t(
          `project.visibility.${summary?.projectMeta.visibility ?? 'internal'}`,
          summary?.projectMeta.visibility ?? 'internal',
        ),
      })}
      // Linear 同步按钮与日志抽屉已随 Linear 集成退役（2026-12），团队页无页头动作
    >
      <div className="space-y-4">
        <ProjectTeamBindings projectId={projectId} />

        <section className="min-w-0">
          <ODetailSection
            title={t('project.team.title')}
            collapsible={false}
            headerClassName="px-4 pt-2.5"
            contentClassName="px-4 pb-4 pt-1"
            action={
              <div className="w-full sm:w-64">
                <Input
                  value={searchKeyword}
                  onChange={(event) => setSearchKeyword(event.target.value)}
                  placeholder={t('project.team.searchMembers')}
                  size="sm"
                  prefix={<Search className="size-3.5 text-muted-foreground" />}
                />
              </div>
            }
          >
            {isError ? (
              <Alert variant="destructive" className="text-left">
                <AlertTriangleIcon className="size-4" />
                <AlertDescription>{error?.message || t('project.team.loadFailed')}</AlertDescription>
              </Alert>
            ) : isLoading ? (
              <SkeletonListFallback count={4} avatar />
            ) : (
              <>
                <div className="ui-smb-table" role="table" aria-label={t('project.team.title')}>
                  <div className="ui-smb-tr ui-smb-tr--head" role="row">
                    <span role="columnheader">{t('flat.p4Member')}</span>
                    <span role="columnheader">{t('project.team.total')}</span>
                    <span role="columnheader">{t('project.team.workload')}</span>
                  </div>
                  {filteredMembers.map((member) => (
                    <div key={member.memberId} className="ui-smb-tr" role="row">
                      <MemberIdentity
                        name={member.memberName}
                        secondary={member.memberId}
                        avatar={<Avatar size={32} name={member.memberName} src={member.avatarUrl} />}
                      />
                      <span role="cell">{member.taskCount}</span>
                      <span role="cell">
                        <Progress
                          value={member.percentage}
                          className="h-1.5 flex-1"
                          style={workloadIndicatorStyle(member.percentage)}
                        />
                        <span className={cn('text-xs', workloadColor(member.percentage))}>
                          {member.percentage}%
                        </span>
                      </span>
                    </div>
                  ))}
                </div>

                {filteredMembers.length === 0 ? (
                  <EmptyState
                    title={members.length === 0 ? t('project.team.noMembers') : t('project.team.noMatch')}
                  />
                ) : null}
              </>
            )}
          </ODetailSection>
        </section>
      </div>
    </ProjectDetailFrame>
  );
}
