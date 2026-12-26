import { lazy, Suspense, useEffect } from 'react';
import type { ComponentType } from 'react';
import { createBrowserRouter, Navigate, useLocation, useParams } from 'react-router-dom';
import { LoginPage } from '@/modules/auth/pages/login-page';
import { WelcomePage } from '@/modules/auth/pages/welcome-page';
import { AuthGuard } from '@/modules/auth/components/auth-guard';
import { ShellLayout } from '@/shared/layout/shell-layout';
import { ErrorPage } from '@/shared/pages/error-page';
import { BootPage } from '@/modules/boot/pages/boot-page';
import { DesktopInitPage } from '@/modules/desktop/pages/desktop-init-page';
import { OPEN_COMMAND_PALETTE_EVENT } from '@/shared/command-palette/open-command-palette-event';

/**
 * 路由级代码分割（启动提速批）：页面一律 lazy，登录/引导/错误页保持静态
 * （冷启动首屏与错误兜底必须零等待）。
 *
 * Suspense 边界策略：只在 /app 与 /app/settings 两个父路由元素各包一层
 * `<Suspense fallback={null}>`——lazy 子路由挂起时冒泡到最近的祖先边界，
 * 无需逐路由包裹；独立全屏路由（register/invite/workspaces/new）本就走了
 * react-router 的 route-level lazy（内部自带边界）。
 *
 * 注意：manualChunks 只影响「文件切分」不影响「何时加载」——静态可达的
 * chunk 启动即载（CodeMirror 曾因此常驻关键路径），新增页面勿回退成静态
 * import。
 */

/** 按命名导出转 default 的 lazy 包装（与下方既有 lazy 常量同语义，少写样板） */
function lazyNamed(
  load: () => Promise<Record<string, unknown>>,
  name: string,
): ComponentType {
  return lazy(async () => ({
    default: (await load())[name] as ComponentType,
  }));
}

// ---------- 项目域 ----------
const ProjectListPage = lazyNamed(
  () => import('@/modules/project/pages/project-list-page'),
  'ProjectListPage',
);
const DashboardPage = lazyNamed(
  () => import('@/modules/project/pages/dashboard-page'),
  'DashboardPage',
);
const ProjectDashboardPage = lazyNamed(
  () => import('@/modules/project/pages/project-dashboard-page'),
  'ProjectDashboardPage',
);
const ProjectTasksPage = lazyNamed(
  () => import('@/modules/project/pages/project-tasks-page'),
  'ProjectTasksPage',
);
const ProjectMilestonesPage = lazyNamed(
  () => import('@/modules/project/pages/project-milestones-page'),
  'ProjectMilestonesPage',
);
const ProjectTeamPage = lazyNamed(
  () => import('@/modules/project/pages/project-team-page'),
  'ProjectTeamPage',
);
const ProjectSettingsPage = lazyNamed(
  () => import('@/modules/project/pages/project-settings-page'),
  'ProjectSettingsPage',
);
const ProjectInitPage = lazyNamed(
  () => import('@/modules/project/pages/project-init-page'),
  'ProjectInitPage',
);

// ---------- 工单域 ----------
const TasksPage = lazyNamed(() => import('@/modules/issue/pages/tasks-page'), 'TasksPage');
const BugsPage = lazyNamed(() => import('@/modules/issue/pages/bugs-page'), 'BugsPage');
const TaskDetailPage = lazyNamed(
  () => import('@/modules/issue/pages/task-detail-page'),
  'TaskDetailPage',
);
const BugDetailPage = lazyNamed(
  () => import('@/modules/issue/pages/bug-detail-page'),
  'BugDetailPage',
);

// ---------- 治理/执行/发版 ----------
const AcceptanceDetailPage = lazyNamed(
  () => import('@/modules/acceptance/pages/acceptance-detail-page'),
  'AcceptanceDetailPage',
);
const AcceptanceListPage = lazyNamed(
  () => import('@/modules/acceptance/pages/acceptance-list-page'),
  'AcceptanceListPage',
);
const ExecutionsPage = lazyNamed(
  () => import('@/modules/executions/pages/executions-page'),
  'ExecutionsPage',
);
const ReleaseListPage = lazyNamed(
  () => import('@/modules/release/pages/release-list-page'),
  'ReleaseListPage',
);
const ReleaseDetailPage = lazyNamed(
  () => import('@/modules/release/pages/release-detail-page'),
  'ReleaseDetailPage',
);

// ---------- 仓库/分析/通知/帮助 ----------
const ArtifactsPage = lazyNamed(
  () => import('@/modules/artifact/pages/artifacts-page'),
  'ArtifactsPage',
);
const ArtifactDetailRoute = lazyNamed(
  () => import('@/modules/artifact/pages/artifact-detail-page'),
  'ArtifactDetailPage',
);
const RepositoryListPage = lazyNamed(
  () => import('@/modules/git/pages/repository-list-page'),
  'RepositoryListPage',
);
const RepositoryDetailPage = lazyNamed(
  () => import('@/modules/git/pages/repository-detail-page'),
  'RepositoryDetailPage',
);
const RepositorySettingsPage = lazyNamed(
  () => import('@/modules/git/pages/repository-settings-page'),
  'RepositorySettingsPage',
);
const NotificationCenterPage = lazyNamed(
  () => import('@/modules/notification/pages/notification-center-page'),
  'NotificationCenterPage',
);
const HelpPage = lazyNamed(() => import('@/modules/help/pages/help-page'), 'HelpPage');

// ---------- 设置页骨架 + 全部分区 ----------
const SettingsPage = lazyNamed(
  () => import('@/modules/settings/pages/settings-page'),
  'SettingsPage',
);
const AppearanceSettingsSection = lazyNamed(
  () => import('@/modules/settings/pages/sections/appearance-section'),
  'AppearanceSettingsSection',
);
const DockSettingsSection = lazyNamed(
  () => import('@/modules/settings/pages/sections/dock-section'),
  'DockSettingsSection',
);
const ShortcutsSettingsSection = lazyNamed(
  () => import('@/modules/settings/pages/sections/shortcuts-section'),
  'ShortcutsSettingsSection',
);
const ProfileSettingsSection = lazyNamed(
  () => import('@/modules/settings/pages/sections/profile-section'),
  'ProfileSettingsSection',
);
const GitSettingsSection = lazyNamed(
  () => import('@/modules/settings/pages/sections/git-section'),
  'GitSettingsSection',
);
const LabelsSettingsSection = lazyNamed(
  () => import('@/modules/settings/pages/sections/manager-sections'),
  'LabelsSettingsSection',
);
const StatusesSettingsSection = lazyNamed(
  () => import('@/modules/settings/pages/sections/manager-sections'),
  'StatusesSettingsSection',
);
const RolesSettingsSection = lazyNamed(
  () => import('@/modules/settings/pages/sections/manager-sections'),
  'RolesSettingsSection',
);
const TemplatesSettingsSection = lazyNamed(
  () => import('@/modules/settings/pages/sections/manager-sections'),
  'TemplatesSettingsSection',
);
const StorageSettingsSection = lazyNamed(
  () => import('@/modules/settings/pages/sections/manager-sections'),
  'StorageSettingsSection',
);
const ShortIdSettingsSection = lazyNamed(
  () => import('@/modules/settings/pages/sections/short-id-section'),
  'ShortIdSettingsSection',
);
const BackupsSection = lazyNamed(
  () => import('@/modules/settings/pages/sections/backups-section'),
  'BackupsSection',
);
const WorkspaceSection = lazyNamed(
  () => import('@/modules/settings/pages/sections/workspace-section'),
  'WorkspaceSection',
);
const IssueTypesSettingsSection = lazyNamed(
  () => import('@/modules/settings/pages/sections/issue-types-section'),
  'IssueTypesSettingsSection',
);
const IssueTypeDetailSection = lazyNamed(
  () => import('@/modules/settings/pages/sections/issue-type-detail-section'),
  'IssueTypeDetailSection',
);
const ChecklistsSettingsSection = lazyNamed(
  () => import('@/modules/settings/pages/sections/checklists-section'),
  'ChecklistsSettingsSection',
);
const AboutSection = lazyNamed(
  () => import('@/modules/settings/pages/sections/about-section'),
  'AboutSection',
);
const AccessTokensSettingsSection = lazyNamed(
  () => import('@/modules/settings/pages/sections/access-tokens-section'),
  'AccessTokensSettingsSection',
);
const IntegrationsSettingsSection = lazyNamed(
  () => import('@/modules/settings/pages/sections/integrations-section'),
  'IntegrationsSettingsSection',
);
const GithubIntegrationSection = lazyNamed(
  () => import('@/modules/settings/pages/sections/github-integration-section'),
  'GithubIntegrationSection',
);
// ADR-023：内置 AI 族退役后，MCP 接入配置自原「AI 管理」页签升格为独立设置分区
const McpSettingsSection = lazyNamed(
  () => import('@/modules/settings/pages/sections/mcp-section'),
  'McpSettingsSection',
);

// ---------- 既有 lazy 页面（维持原样） ----------
const MembersPage = lazy(() =>
  import('@/modules/team-member/pages/members-page'),
);
const TeamsPage = lazy(() =>
  import('@/modules/team-member/pages/teams-page'),
);
const MemberDetailPage = lazy(() =>
  import('@/modules/team-member/pages/member-detail-page'),
);

const TeamDetailPage = lazy(() =>
  import('@/modules/team-member/pages/team-detail-page'),
);

const AdminPage = lazy(() =>
  import('@/modules/admin/pages/admin-page').then((m) => ({
    default: m.AdminPage,
  })),
);

/**
 * 旧 AI / 集成页面路由已迁入设置页（2026-08-19）。
 * 旧路径保留重定向以兼容书签与历史跳转，保留 query 参数（如 ?tab= 深链）
 * 与 location.state（命令面板的 initialPrompt 等）。
 */
function RedirectToSettings({ to }: { to: string }) {
  const { search, state } = useLocation();
  return <Navigate to={{ pathname: to, search }} state={state} replace />;
}

/**
 * 详情页路由包装：按 :id 给页面实例加 key。
 * 路由元素是模块级常量，仅参数变化时 React 会复用同一页面实例，
 * 弹窗开关/草稿等本地状态会跨实体残留（如 A 任务的指派弹窗出现在 B 任务）；
 * key 化后每个详情页（标签页）拿到独立实例。
 */
function IssueDetailRoute() {
  const { issueId } = useParams<{ issueId: string }>();
  return (
    <Suspense fallback={null}>
      <TaskDetailPage key={issueId} />
    </Suspense>
  );
}

function BugDetailRoute() {
  const { bugId } = useParams<{ bugId: string }>();
  return (
    <Suspense fallback={null}>
      <BugDetailPage key={bugId} />
    </Suspense>
  );
}

/** 旧项目子页签链接重定向（board→issues、roles→team，2026-08-23 tab 合并）。
 * 必须显式拼 :projectId：相对路径 `../issues` 按路由层级解析会落到 /app/issues，丢失项目段。
 */
function ProjectTabRedirect({ to }: { to: string }) {
  const { projectId } = useParams<{ projectId: string }>();
  return <Navigate to={`/app/projects/${projectId}/${to}`} replace />;
}

/** 旧全局任务路由重定向（2026-09-06 Task→Issue 命名收尾，存量书签/收藏兜底） */
function LegacyTasksRedirect() {
  return <Navigate to="/app/issues" replace />;
}

function LegacyTaskDetailRedirect() {
  const { taskId } = useParams<{ taskId: string }>();
  return <Navigate to={`/app/issues/${taskId}`} replace />;
}

/**
 * 全局搜索退役重定向（v0.7.4 搜索悬浮化）：搜索不再有页面，落点 = 打开命令面板
 * （全局搜索唯一形态）并回到项目列表兜底；存量收藏/书签经此自动升级到新交互。
 */
function SearchOverlayRedirect() {
  const { search, state } = useLocation();
  useEffect(() => {
    window.dispatchEvent(new CustomEvent(OPEN_COMMAND_PALETTE_EVENT));
  }, []);
  return <Navigate to={{ pathname: '/app/projects', search }} state={state} replace />;
}

/**
 * 根路径分流：有登录态直达工作台，无登录态去登录。启动路径不再强制经过
 * 启动页（/boot 保留为手动入口）——boot 页挂紧凑窗钩子，主窗启动落在 /
 * 时会被误切到认证小窗并重跑一遍初始化。
 */
function RootRedirect() {
  const authenticated =
    typeof window !== 'undefined' && !!localStorage.getItem('access_token');
  return <Navigate to={authenticated ? '/app' : '/login'} replace />;
}

export const router = createBrowserRouter([
  // Boot startup page (first screen shown on cold start)
  {
    path: '/boot',
    element: <BootPage />,
    errorElement: <ErrorPage />,
  },
  // Desktop initialization page
  {
    path: '/desktop/init',
    element: <DesktopInitPage />,
    errorElement: <ErrorPage />,
  },
  // Root path: straight to the app when a session exists, login otherwise
  {
    path: '/',
    element: <RootRedirect />,
    errorElement: <ErrorPage />,
  },
  {
    path: '/login',
    element: <LoginPage />,
    errorElement: <ErrorPage />,
  },
  {
    path: '/register',
    lazy: () => import('@/modules/auth/pages/register-page').then((m) => ({ Component: m.RegisterPage })),
    errorElement: <ErrorPage />,
  },
  // 注册成功欢迎页（CAP-A-22）：身份工牌仪式页，AuthGuard 保证已登录
  {
    path: '/welcome',
    element: (
      <AuthGuard>
        <WelcomePage />
      </AuthGuard>
    ),
    errorElement: <ErrorPage />,
  },
  {
    path: '/invite/:token',
    lazy: () => import('@/modules/auth/pages/invite-page').then((m) => ({ Component: m.InvitePage })),
    errorElement: <ErrorPage />,
  },
  {
    path: '/app',
    element: (
      <AuthGuard>
        <Suspense fallback={null}>
          <ShellLayout />
        </Suspense>
      </AuthGuard>
    ),
    errorElement: <ErrorPage />,
    children: [
      {
        index: true,
        handle: { selfScroll: true },
        element: <ProjectListPage />,
        errorElement: <ErrorPage />,
      },
      {
        // 旧工作台路径重定向（工作台挂载在 /app/projects/dashboard，裸 /app/dashboard
        // 此前无匹配、落入顶层 * 兜底渲染成 INTERNAL_ERROR 错误页，2026-09-20 修复）
        path: 'dashboard',
        element: <Navigate to="/app/projects/dashboard" replace />,
        errorElement: <ErrorPage />,
      },
      {
        path: 'projects',
        errorElement: <ErrorPage />,
        children: [
          {
            index: true,
            handle: { selfScroll: true },
            element: <ProjectListPage />,
            errorElement: <ErrorPage />,
          },
          {
            path: 'dashboard',
            element: <DashboardPage />,
            errorElement: <ErrorPage />,
          },
          {
            path: ':projectId',
            element: <ProjectDashboardPage />,
            errorElement: <ErrorPage />,
          },
          {
            // 旧 board 链接重定向到 issues（2026-08-23 tab 合并）
            path: ':projectId/board',
            element: <ProjectTabRedirect to="issues" />,
            errorElement: <ErrorPage />,
          },
          {
            // 旧 tasks 路径重定向（2026-09-06 Task→Issue 命名收尾，存量书签兜底）
            path: ':projectId/tasks',
            element: <ProjectTabRedirect to="issues" />,
            errorElement: <ErrorPage />,
          },
          {
            path: ':projectId/milestones',
            element: <ProjectMilestonesPage />,
            errorElement: <ErrorPage />,
          },
          {
            // 项目档案页已随定位重审下线（2026-12：项目档案/剧本依赖的内置 AI 已删除），
            // 旧路径落项目概览兜底
            path: ':projectId/profile',
            element: <ProjectTabRedirect to="" />,
            errorElement: <ErrorPage />,
          },
          {
            path: ':projectId/playbook',
            element: <ProjectTabRedirect to="" />,
            errorElement: <ErrorPage />,
          },
          {
            path: ':projectId/team',
            element: <ProjectTeamPage />,
            errorElement: <ErrorPage />,
          },
          {
            path: ':projectId/issues',
            element: <ProjectTasksPage />,
            errorElement: <ErrorPage />,
          },
          {
            path: ':projectId/settings',
            element: <ProjectSettingsPage />,
            errorElement: <ErrorPage />,
          },
          {
            // 项目初始化页（一次性，不进 tabbar；统一创建面板建项后首站）
            path: ':projectId/init',
            element: <ProjectInitPage />,
            errorElement: <ErrorPage />,
          },
          {
            // 旧 roles 链接重定向到 team（2026-08-23 tab 合并）
            path: ':projectId/roles',
            element: <ProjectTabRedirect to="team" />,
            errorElement: <ErrorPage />,
          },
        ],
      },
      // 内置 AI 能力已随定位重审退役（2026-12）：AI 管理设置页已删，旧路径落项目列表兜底
      {
        path: 'ai/*',
        element: <Navigate to="/app/projects" replace />,
        errorElement: <ErrorPage />,
      },
      {
        path: 'executions',
        element: <ExecutionsPage />,
        handle: { selfScroll: true },
        errorElement: <ErrorPage />,
      },
      {
        // 工作流模块冻结保留（2026-12 定位重审）：目录与页面保留但不暴露入口，
        // 路由摘除——旧路径落项目列表兜底
        path: 'workflows/*',
        element: <Navigate to="/app/projects" replace />,
        errorElement: <ErrorPage />,
      },
      {
        path: 'releases',
        element: <ReleaseListPage />,
        handle: { selfScroll: true },
        errorElement: <ErrorPage />,
      },
      {
        path: 'releases/:id',
        element: <ReleaseDetailPage />,
        handle: { selfScroll: true },
        errorElement: <ErrorPage />,
      },
      {
        path: 'ai/management',
        element: <RedirectToSettings to="/app/settings/mcp" />,
        errorElement: <ErrorPage />,
      },
      {
        path: 'issues',
        handle: { selfScroll: true },
        element: <TasksPage />,
        errorElement: <ErrorPage />,
      },
      {
        // 旧全局任务路由（2026-09-06 改名遗留书签/收藏）
        path: 'tasks',
        element: <LegacyTasksRedirect />,
        errorElement: <ErrorPage />,
      },
      {
        path: 'tasks/:taskId',
        element: <LegacyTaskDetailRedirect />,
        errorElement: <ErrorPage />,
      },
      {
        path: 'issues/:issueId',
        element: <IssueDetailRoute />,
        handle: { selfScroll: true },
        errorElement: <ErrorPage />,
      },
      {
        path: 'bugs',
        handle: { selfScroll: true },
        element: <BugsPage />,
        errorElement: <ErrorPage />,
      },
      {
        path: 'bugs/:bugId',
        element: <BugDetailRoute />,
        handle: { selfScroll: true },
        errorElement: <ErrorPage />,
      },
      // 办公室页已随定位重审下线（2026-12：依赖的内置 AI/记忆/剧本已删除），旧路径落工作台兜底
      {
        path: 'office',
        element: <Navigate to="/app" replace />,
        errorElement: <ErrorPage />,
      },
      // 需求入口页已随定位重审暂时下线（2026-12）：依赖的内置助手与文档模块已删除，
      // 等「需求即工单」新载体重做；旧路径与生命周期第一站落项目列表兜底
      {
        path: 'intake',
        element: <Navigate to="/app/projects" replace />,
        errorElement: <ErrorPage />,
      },
      {
        path: 'members',
        handle: { selfScroll: true },
    element: (
          <Suspense fallback={null}>
            <MembersPage />
          </Suspense>
        ),
        errorElement: <ErrorPage />,
      },
      {
        // 「AI 创建 AI 同事」页已随内置 AI 退役下线（2026-12），旧路径落成员列表兜底
        path: 'members/create/ai',
        element: <Navigate to="/app/members" replace />,
        errorElement: <ErrorPage />,
      },
      {
        path: 'members/:memberId',
        element: (
          <Suspense fallback={null}>
            <MemberDetailPage />
          </Suspense>
        ),
        handle: { selfScroll: true },
        errorElement: <ErrorPage />,
      },
      {
        path: 'teams',
        handle: { selfScroll: true },
    element: (
          <Suspense fallback={null}>
            <TeamsPage />
          </Suspense>
        ),
        errorElement: <ErrorPage />,
      },
      {
        path: 'teams/:teamId',
        element: (
          <Suspense fallback={null}>
            <TeamDetailPage />
          </Suspense>
        ),
        handle: { selfScroll: true },
        errorElement: <ErrorPage />,
      },
      {
        path: 'acceptance',
        handle: { selfScroll: true },
        element: <AcceptanceListPage />,
        errorElement: <ErrorPage />,
      },
      {
        path: 'acceptance/:id',
        element: <AcceptanceDetailPage />,
        handle: { selfScroll: true },
        errorElement: <ErrorPage />,
      },
      {
        path: 'help',
        handle: { selfScroll: true },
        element: <HelpPage />,
        errorElement: <ErrorPage />,
      },
      {
        // 决策收件箱页面已取消（2026-09-25 用户裁决，通知中心替代承载）：
        // 旧链接与存量收藏经此重定向兜底
        path: 'decisions',
        element: <Navigate to="/app/notifications" replace />,
        errorElement: <ErrorPage />,
      },
      {
        handle: { selfScroll: true },
        path: 'notifications',
        element: <NotificationCenterPage />,
        errorElement: <ErrorPage />,
      },
      {
        // v0.7.4 搜索悬浮化：页面退役，重定向打开命令面板（全局搜索唯一形态）
        path: 'search',
        element: <SearchOverlayRedirect />,
        errorElement: <ErrorPage />,
      },
      {
        path: 'notification',
        element: <Navigate to="/app/notifications" replace />,
        errorElement: <ErrorPage />,
      },
      // 集成页面已迁入设置页，旧路径重定向（原组件见 modules/integration、modules/github；modules/linear 已退役）
      {
        path: 'integrations',
        element: <RedirectToSettings to="/app/settings/integrations" />,
        errorElement: <ErrorPage />,
      },
      // Linear 集成已退役（2026-12）：旧路径落集成列表兜底
      {
        path: 'integrations/linear/:integrationId',
        element: <Navigate to="/app/settings/integrations" replace />,
        errorElement: <ErrorPage />,
      },
      {
        path: 'integrations/github',
        element: <RedirectToSettings to="/app/settings/integrations/github" />,
        errorElement: <ErrorPage />,
      },
      {
        path: 'plugins',
        element: <Navigate to="/app/settings/integrations" replace />,
        errorElement: <ErrorPage />,
      },
      {
        path: 'plugin-center',
        element: <Navigate to="/app/settings/integrations" replace />,
        errorElement: <ErrorPage />,
      },
      {
        path: 'repositories',
        errorElement: <ErrorPage />,
        children: [
          {
            index: true,
            element: <RepositoryListPage />,
            handle: { selfScroll: true },
          },
          {
            path: ':repoId',
            element: <RepositoryDetailPage />,
            handle: { selfScroll: true },
          },
          {
            path: ':repoId/settings',
            element: <RepositorySettingsPage />,
            handle: { selfScroll: true },
          },
        ],
      },
      // 分析页已随定位重审下线（2026-12：依赖的内置 AI 简报/健康分析已删除），旧路径落工作台兜底
      {
        path: 'analytics',
        element: <Navigate to="/app" replace />,
        errorElement: <ErrorPage />,
      },
      // 管理员成员管理页（AdminGuard 校验全局 admin 角色，非 admin 重定向回 /app）
      {
        handle: { selfScroll: true },
        path: 'admin',
        element: (
          <Suspense fallback={null}>
            <AdminPage />
          </Suspense>
        ),
        errorElement: <ErrorPage />,
      },
      // 文档管理已退役（2026-12 定位重审：文档真相在 git 仓库）：旧路径落项目列表兜底
      {
        path: 'documents',
        element: <Navigate to="/app/projects" replace />,
        errorElement: <ErrorPage />,
      },
      {
        path: 'artifacts',
        handle: { selfScroll: true },
        element: <ArtifactsPage />,
        errorElement: <ErrorPage />,
      },
      {
        path: 'artifacts/:artifactId',
        element: <ArtifactDetailRoute />,
        handle: { selfScroll: true },
        errorElement: <ErrorPage />,
      },
    ],
  },
  // 设置页为独立全屏路由（不嵌入 ShellLayout，无侧边栏与标签页）。
  // 各设置分区/AI/集成子页均注册为子路由，侧边栏分组配置见 modules/settings/settings-nav.ts
  {
    path: '/app/settings',
    element: (
      <AuthGuard>
        <Suspense fallback={null}>
          <SettingsPage />
        </Suspense>
      </AuthGuard>
    ),
    errorElement: <ErrorPage />,
    children: [
      { index: true, element: <Navigate to="/app/settings/appearance" replace /> },
      { path: 'profile', element: <ProfileSettingsSection />, errorElement: <ErrorPage /> },
      { path: 'appearance', element: <AppearanceSettingsSection />, errorElement: <ErrorPage /> },
      { path: 'dock', element: <DockSettingsSection />, errorElement: <ErrorPage /> },
      { path: 'shortcuts', element: <ShortcutsSettingsSection />, errorElement: <ErrorPage /> },
      { path: 'git', element: <GitSettingsSection />, errorElement: <ErrorPage /> },
      { path: 'labels', element: <LabelsSettingsSection />, errorElement: <ErrorPage /> },
      { path: 'statuses', element: <StatusesSettingsSection />, errorElement: <ErrorPage /> },
      { path: 'issue-types', element: <IssueTypesSettingsSection />, errorElement: <ErrorPage /> },
      {
        path: 'issue-types/:typeKey',
        element: <IssueTypeDetailSection />,
        errorElement: <ErrorPage />,
      },
      { path: 'checklists', element: <ChecklistsSettingsSection />, errorElement: <ErrorPage /> },
      { path: 'roles', element: <RolesSettingsSection />, errorElement: <ErrorPage /> },
      { path: 'templates', element: <TemplatesSettingsSection />, errorElement: <ErrorPage /> },
      { path: 'short-id', element: <ShortIdSettingsSection />, errorElement: <ErrorPage /> },
      // CAP-A-03 工作区备份与恢复（2026-10-01 迁 settings sections 并对齐 PageShell 规范）
      { path: 'backups', element: <BackupsSection />, errorElement: <ErrorPage /> },
      // CAP-A-26 工作区可见性（公开名单开关；2026-10-02 新增）
      { path: 'workspace', element: <WorkspaceSection />, errorElement: <ErrorPage /> },
      { path: 'storage', element: <StorageSettingsSection />, errorElement: <ErrorPage /> },
      { path: 'mcp', element: <McpSettingsSection />, errorElement: <ErrorPage /> },
      // 内置 AI 能力已随定位重审退役（2026-12）：AI 管理/提示词/记忆/运行时设置分区与
      // 旧 ai/* 子路径一并摘除，旧路径落设置页外观分区兜底
      { path: 'ai/*', element: <Navigate to="/app/settings/appearance" replace /> },
      { path: 'memory', element: <Navigate to="/app/settings/appearance" replace /> },
      { path: 'prompts', element: <Navigate to="/app/settings/appearance" replace /> },
      // 关于页（ADR-015 补记 4：更新入口自 runtime 页桌面偏好卡升格为独立页）
      { path: 'about', element: <AboutSection />, errorElement: <ErrorPage /> },
      { path: 'tokens', element: <AccessTokensSettingsSection />, errorElement: <ErrorPage /> },
      { path: 'integrations', element: <IntegrationsSettingsSection />, errorElement: <ErrorPage /> },
      { path: 'integrations/github', element: <GithubIntegrationSection />, errorElement: <ErrorPage /> },
      // 未知设置子路径（含已退役的 terminal 等）统一落外观分区，不裸 404（ai/* 同款先例）
      { path: '*', element: <Navigate to="/app/settings/appearance" replace /> },
    ],
  },
  // 新建工作区为独立全屏路由（同设置页：不嵌入 ShellLayout），页面内部自带 AuthGuard
  {
    path: '/app/workspaces/new',
    lazy: () =>
      import('@/modules/workspace/pages/new-workspace-page').then((m) => ({
        Component: m.default,
      })),
    errorElement: <ErrorPage />,
  },
  // Fallback route for any unknown path with a friendly error page
  {
    path: '*',
    element: <ErrorPage />,
  },
]);
