import type { CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ExternalLink, Users } from 'lucide-react';
import { Avatar } from '@/components/aui/avatar';
import { Button } from '@/components/aui/button';
import { Progress } from '@/components/aui/o-progress';
import { ODetailSection } from '@/components/aui/o-detail-section';
import { SkeletonListFallback } from '@/shared/components/skeleton-list-fallback';
import { cn } from '@/lib/utils';
import { useProjectDashboardSummary } from '../../hooks/use-project-dashboard-summary';
import { ProjectTeamBindings } from '../project-team-bindings';

/**
 * 项目设置 · 团队分页面板（CAP-P-01 五期 IA 降级）：
 * 只读成员概览 + 项目-团队绑定；完整操作面（同步/角色等）保留在
 * /projects/:id/team 完整页，入口按钮跳转。
 */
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

export function ProjectTeamSettingsPanel({ projectId }: { projectId: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: summary, isLoading } = useProjectDashboardSummary(projectId);
  const members = summary?.teamWorkload ?? [];

  return (
    <div className="space-y-5">
      <ODetailSection
        title={t('projectSettings.team.bindingsTitle')}
        collapsible={false}
        contentClassName="pt-2"
      >
        <p className="pb-2 text-xs text-muted-foreground">{t('projectSettings.team.bindingsDesc')}</p>
        <ProjectTeamBindings projectId={projectId} />
      </ODetailSection>

      <ODetailSection
        title={t('projectSettings.team.membersTitle')}
        collapsible={false}
        contentClassName="pt-2"
        action={
          <Button
            variant="secondary"
            size="sm"
            className="gap-1.5"
            onClick={() => navigate(`/app/projects/${projectId}/team`)}
          >
            <ExternalLink size={14} />
            {t('projectSettings.team.openFull')}
          </Button>
        }
      >
        <p className="pb-2 text-xs text-muted-foreground">
          {t('projectSettings.team.membersDesc', { count: members.length })}
        </p>
        {isLoading ? (
          <SkeletonListFallback count={3} avatar />
        ) : members.length === 0 ? (
          <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
            <Users size={16} className="shrink-0" />
            {t('projectSettings.team.empty')}
          </div>
        ) : (
          <div className="divide-y divide-border">
            {members.map((member) => (
              <div key={member.memberId} className="flex items-center gap-3 py-2.5">
                <Avatar size={24} name={member.memberName} src={member.avatarUrl} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm text-foreground">{member.memberName}</div>
                  <div className="text-xs text-muted-foreground">
                    {t('projectSettings.team.taskCount', { count: member.taskCount })}
                  </div>
                </div>
                <div className="flex w-32 shrink-0 items-center gap-2">
                  <Progress
                    value={member.percentage}
                    className="h-1.5 flex-1"
                    style={workloadIndicatorStyle(member.percentage)}
                  />
                  <span
                    className={cn(
                      'w-10 text-right font-mono text-3xs font-medium',
                      workloadColor(member.percentage),
                    )}
                  >
                    {member.percentage}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </ODetailSection>
    </div>
  );
}
