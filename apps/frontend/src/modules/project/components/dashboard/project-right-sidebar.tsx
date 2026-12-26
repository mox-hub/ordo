/**
 * ProjectRightSidebar - 项目详情右侧栏（批 10 affectui screens 化重写）
 *
 * 布局与任务详情页一致：与主内容区完全左右并列，用 `hidden` 整体收起。
 * 骨架清偿：semantic SidebarPanel 消费退役——三块面板（Properties / Related /
 * Activity）改用 project-property-panel 导出的 SidebarQuietPanel（批 7 AsidePanel
 * 口径：发丝边框 + 小节标题行 + grid-rows 收展过渡，行为零回退）。
 * 头部按钮操作区承载来源徽章的旧职责已随 Linear 集成退役（2026-12）。
 */

import { useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  FileText,
  GitBranch,
  Link2,
  Sparkles,
  Users,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { RightSidebar } from '@/shared/components/right-sidebar';
import { SidebarQuietPanel } from '../project-property-panel';
import { ProjectPropertyPanel } from '../project-property-panel';
import { useProjectDashboardSummary } from '../../hooks/use-project-dashboard-summary';
import { useProjectDetail } from '../../hooks/use-project-detail';
import { PROJECT_SIDEBAR_DEFAULT_WIDTH } from './project-sidebar-context';

/** 右侧栏卡片区：Properties（可编辑）/ Related / Activity */
export function ProjectRightSidebarContent({ projectId }: { projectId: string }) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [relatedCollapsed, setRelatedCollapsed] = useState(false);
  const [activityCollapsed, setActivityCollapsed] = useState(false);

  const { data: summary, isLoading, error } = useProjectDashboardSummary(projectId);
  const { data: project } = useProjectDetail(projectId);

  const meta = summary?.projectMeta;
  const integrations = summary?.integrations;
  const activities = summary?.activityFeed ?? [];
  const repositories = integrations?.repositories ?? [];
  const memberCount = meta?.members?.length ?? 0;
  const boundTeams = project?.teams ?? [];

  return (
    <div className="flex flex-col gap-3">
      {/* 1. Properties — 项目元数据（可编辑属性面板组件） */}
      <ProjectPropertyPanel projectId={projectId} />

      {/* 2. Related — 项目关联数据 */}
      {!meta || !integrations ? (
        <SidebarQuietPanel
          title={t('project.sidebar.related')}
          icon={<Link2 className="size-3" />}
          iconClassName="text-muted-foreground"
        >
          <p className="px-2 py-2 text-xs text-muted-foreground">
            {isLoading ? t('project.sidebar.loading') : error ? t('project.sidebar.loadFailed') : t('project.sidebar.noData')}
          </p>
        </SidebarQuietPanel>
      ) : (
        <SidebarQuietPanel
          title={t('project.sidebar.related')}
          icon={<Link2 className="size-3" />}
          iconClassName="text-muted-foreground"
          collapsed={relatedCollapsed}
          onToggle={() => setRelatedCollapsed((v) => !v)}
        >
          <SidebarLinkRow
            icon={<GitBranch className="size-3.5" />}
            label={t('project.sidebar.repositories')}
            text={t('project.sidebar.repoCount', { count: repositories.length })}
            onClick={() => navigate('/app/repositories')}
          />
          <SidebarLinkRow
            icon={<FileText className="size-3.5" />}
            label={t('project.sidebar.documents')}
            text={t('project.sidebar.docCount', { count: integrations.docLinksCount })}
            onClick={() => navigate('/app/documents')}
          />
          <SidebarLinkRow
            icon={<BookOpen className="size-3.5" />}
            label={t('project.sidebar.apiDocs')}
            text={t('project.sidebar.apiDocCount', { count: integrations.apiDocLinksCount })}
            onClick={() => navigate('/app/documents?type=api')}
          />
          <SidebarLinkRow
            icon={<Link2 className="size-3.5" />}
            label={t('project.sidebar.links')}
            text={t('project.sidebar.linkCount', { count: integrations.externalLinksCount })}
          />
          <SidebarLinkRow
            icon={<Users className="size-3.5" />}
            label={t('project.sidebar.team')}
            text={
              boundTeams.length > 0
                ? t('project.sidebar.teamCount', { count: boundTeams.length })
                : t('project.sidebar.memberCount', { count: memberCount })
            }
            onClick={
              boundTeams.length > 0
                ? () => navigate('/app/teams')
                : () => navigate(`/app/projects/${projectId}/team`)
            }
          />
          {boundTeams.length > 0 ? (
            <div className="flex flex-wrap gap-1 px-2 pb-1.5 pl-8">
              {boundTeams.map((team) => (
                <button
                  key={team.id}
                  type="button"
                  title={team.name}
                  onClick={() => navigate(`/app/teams/${team.id}`)}
                  className="inline-flex h-5 max-w-full items-center gap-1 rounded-full border border-border px-1.5 text-3xs text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
                >
                  <span
                    className="size-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: team.color || 'var(--color-brand-linear)' }}
                  />
                  <span className="max-w-32 truncate">{team.name}</span>
                </button>
              ))}
            </div>
          ) : null}
        </SidebarQuietPanel>
      )}

      {/* 3. Activity — 项目版本动态 */}
      <SidebarQuietPanel
        title={t('project.sidebar.activity')}
        icon={<Sparkles className="size-3" />}
        iconClassName="text-accent-purple"
        collapsed={activityCollapsed}
        onToggle={() => setActivityCollapsed((v) => !v)}
      >
        {activities.length === 0 ? (
          <p className="px-2 py-2 text-xs text-muted-foreground">{t('project.sidebar.noActivity')}</p>
        ) : (
          <div className="flex flex-col gap-0.5">
            {activities.slice(0, 8).map((activity) => (
              <div
                key={activity.id}
                className="flex items-start gap-2 px-2 py-1.5 rounded-lg hover:bg-muted/40 transition-colors"
              >
                <AlertCircle className="size-3 text-muted-foreground mt-0.5 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-foreground truncate">{activity.summary}</p>
                  <p className="text-3xs text-muted-foreground">
                    {new Date(activity.timestamp).toLocaleDateString()} · {activity.source}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </SidebarQuietPanel>
    </div>
  );
}

/** Related 面板行：标签 + 可点计数胶囊 */
function SidebarLinkRow({
  icon,
  label,
  text,
  onClick,
}: {
  icon: React.ReactNode;
  label: React.ReactNode;
  text: React.ReactNode;
  onClick?: () => void;
}) {
  const content = (
    <span className="inline-flex items-center gap-1 max-w-40 h-6 px-2 rounded-full border border-border text-xs text-muted-foreground transition-colors">
      <span className="truncate">{text}</span>
    </span>
  );
  return (
    <div className="flex items-center gap-2 px-2 py-1.5 rounded-lg min-h-8 hover:bg-muted/40 transition-colors">
      <span className="text-muted-foreground shrink-0">{icon}</span>
      <span className="text-xs text-muted-foreground flex-1 min-w-0 truncate">{label}</span>
      <div className="shrink-0">
        {onClick ? (
          <button
            type="button"
            onClick={onClick}
            className="inline-flex items-center rounded-full transition-colors hover:bg-accent hover:text-foreground"
          >
            {content}
          </button>
        ) : (
          content
        )}
      </div>
    </div>
  );
}

interface ProjectRightSidebarProps {
  projectId: string;
  /** 是否隐藏（收起）侧边栏——收起时由 Frame 整体不挂载 */
  hidden?: boolean;
  /** 宽度，默认与任务详情页一致 */
  width?: number;
}

export function ProjectRightSidebar({ projectId, hidden, width }: ProjectRightSidebarProps) {
  // Linear 来源/同步状态徽章已随 Linear 集成退役（2026-12）；project 数据由内容区自取

  return (
    <RightSidebar hidden={hidden} width={width ?? PROJECT_SIDEBAR_DEFAULT_WIDTH}>
      <ProjectRightSidebarContent projectId={projectId} />
    </RightSidebar>
  );
}

export { PROJECT_SIDEBAR_DEFAULT_WIDTH };
