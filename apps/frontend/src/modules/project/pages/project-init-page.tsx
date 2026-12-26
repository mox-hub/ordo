import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, GitBranch, LayoutDashboard, ScrollText } from 'lucide-react';
import { useProjectDetail } from '../hooks/use-project-detail';
import { WorkspaceConfig } from '@/modules/git/components/workspace-config';
import { useWorkspace } from '@/modules/git/hooks/use-workspace';
import { ContractBindingsPanel } from '@/modules/contract/components/contract-bindings-panel';
import { ProjectDetailFrame } from '../components/dashboard/project-detail-frame';
import { CORE_AI_PAGE_IDS } from '@/shared/layout/ai-identifiers';

/**
 * 安静卡壳（ui/Card 退役替代）：图标标题 + 描述头（发丝下边）+ 内容区。
 * 与批 10 dashboard-page QuietCard 同款口径，data-ai 协议原位保留。
 */
function InitCard({
  icon,
  title,
  description,
  children,
  ...rest
}: {
  icon: React.ReactNode;
  title: string;
  description?: string;
  children: React.ReactNode;
} & React.HTMLAttributes<HTMLElement>) {
  return (
    <section className="overflow-hidden rounded-lg border border-border bg-card" {...rest}>
      <div className="border-b border-border px-4 py-3">
        <div className="flex items-center gap-2 text-sm font-medium text-foreground">
          {icon}
          {title}
        </div>
        {description ? <p className="mt-1 text-xs text-muted-foreground">{description}</p> : null}
      </div>
      <div className="px-4 py-4">{children}</div>
    </section>
  );
}

/**
 * 项目初始化页（v2 纪要三期：种生实机入口）。
 * 统一创建面板建项后的第一站：绑定工作区目录 → 种生契约三件套 → 引导下一步。
 * 一次性页面，不进项目 tabbar；之后可从设置页「契约文件」页签继续管理。
 * AI 代理模式（grill 访谈/剧本自动挂载/档案向导）已随定位重审下线（2026-12）。
 */
export function ProjectInitPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { t } = useTranslation();
  const { data: project, isLoading } = useProjectDetail(projectId || '');
  // 工作区路径变化时重挂载契约面板（重挂载即重取 bindings），
  // 否则「全部种生」会拿着绑定前的 workspaceRoot=null 缓存恒禁用
  const { data: workspace } = useWorkspace(projectId || '');
  const contractPanelKey = workspace?.localPath || 'no-workspace';

  if (isLoading || !projectId) {
    return (
      <div className="p-6 text-sm text-muted-foreground">
        {t('project.detail.loading')}
      </div>
    );
  }

  const nextSteps = [
    {
      to: `/app/projects/${projectId}`,
      icon: LayoutDashboard,
      title: t('project.init.next.overview.title'),
      desc: t('project.init.next.overview.desc'),
    },
  ];

  return (
    <ProjectDetailFrame
      aiPage={CORE_AI_PAGE_IDS.projectInit}
      projectId={projectId}
      projectName={project?.name}
      title={t('project.detail.init')}
      hideBreadcrumb
      description={t('project.detail.initDesc')}
    >
      <div className="mx-auto max-w-3xl space-y-6 px-8 py-6">
        <InitCard
          data-ai-component="project.init.workspace"
          data-ai-role="content"
          icon={<GitBranch className="size-4" />}
          title={t('project.init.workspace.title')}
          description={t('project.init.workspace.desc')}
        >
          <WorkspaceConfig projectId={projectId} />
        </InitCard>

        <InitCard
          data-ai-component="project.init.contract"
          data-ai-role="content"
          icon={<ScrollText className="size-4" />}
          title={t('project.init.contract.title')}
          description={t('project.init.contract.desc')}
        >
          <ContractBindingsPanel
            key={contractPanelKey}
            projectId={projectId}
            hintWorkspace={false}
          />
        </InitCard>

        <InitCard
          data-ai-component="project.init.next"
          data-ai-role="content"
          icon={null}
          title={t('project.init.next.title')}
          description={t('project.init.next.desc')}
        >
          <div className="grid gap-2">
            {nextSteps.map((step) => {
              const Icon = step.icon;
              return (
                <Link
                  key={step.to}
                  to={step.to}
                  className="group flex items-center gap-3 rounded-md border border-border px-3 py-2.5 transition-colors hover:bg-accent"
                  data-ai-component="project.init.next.item"
                  data-ai-action={`project.init.next.item.${step.title}.click`}
                  data-ai-role="action"
                >
                  <Icon className="size-4 text-muted-foreground" />
                  <span className="flex-1">
                    <span className="block text-sm font-medium">
                      {step.title}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {step.desc}
                    </span>
                  </span>
                  <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                </Link>
              );
            })}
          </div>
        </InitCard>
      </div>
    </ProjectDetailFrame>
  );
}
