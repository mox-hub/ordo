/**
 * 核心页面的 AI 就绪标识（`data-ai-page` 协议，设计宪法 §12.2）。
 *
 * 2026-12-22 起自 `shared/ai/identifiers.ts` 迁入（原目录随内置 AI 族退役删除，ADR-023）。
 * 页面标识协议本身保留：它是页面的稳定语义坐标，由 `lint:ui-governance` 强制每个
 * `*-page.tsx` 声明，供 AI 就绪层（组件拾取、页面定位、`@mox-hub/patterns` 的 AI 组件）识别「我在哪」。
 * 已退役页面的标识条目随页面一并移除。
 */
export const CORE_AI_PAGE_IDS = {
  projectList: "project.project-list.main",
  dashboardOverview: "project.dashboard-overview.main",
  projectDetail: "project.project-detail.main",
  projectDashboard: "project.project-dashboard.main",
  projectBoard: "project.project-board.main",
  projectMilestones: "project.project-milestones.main",
  projectTeam: "project.project-team.main",
  projectSettings: "project.project-settings.main",
  projectInit: "project.project-init.main",
  taskWorkspace: "task.task-workspace.main",
  integrationList: "integration.integration-list.main",
  repositoryList: "git.repository-list.main",
  notificationCenter: "notification.notification-center.main",
  settings: "settings.global-settings.main",
  metadataSettings: "settings.metadata-settings.main",
} as const;
