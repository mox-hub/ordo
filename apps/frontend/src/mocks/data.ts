// mock 数据生成器（宪法 §9.2：≥30 条真实感记录，供密度/滚动/分页评审）
// 仅在 dev + VITE_API_MOCK=on 时随 worker 生效，生产构建不打包进启动路径。

let seq = 0;

function pick<T>(arr: readonly T[]): T {
  return arr[(seq * 7 + Math.floor(Math.random() * arr.length)) % arr.length];
}

function daysAgo(n: number): string {
  return new Date(Date.now() - n * 86_400_000).toISOString();
}

const PROJECT_STATUSES = ['planning', 'in_progress', 'on_hold', 'completed'] as const;
const HEALTH = ['on_track', 'at_risk', 'off_track'] as const;

export function makeProjects(count = 42) {
  seq = 0;
  return Array.from({ length: count }, (_, i) => {
    const status = pick(PROJECT_STATUSES);
    return {
      id: `mock-project-${i + 1}`,
      name: `Mock 项目 ${i + 1}`,
      description: 'msw 生成的真实感示例项目，用于无后端评审。',
      projectCode: `MOCK-${String(i + 1).padStart(3, '0')}`,
      type: 'software',
      visibility: 'workspace',
      status,
      healthStatus: pick(HEALTH),
      priority: pick(['low', 'medium', 'high', 'urgent']),
      progress: Math.floor(Math.random() * 100),
      ownerId: 'mock-user-1',
      owner: { id: 'mock-user-1', name: 'Mock Owner', email: 'mock@example.com' },
      startDate: daysAgo(60 - (i % 30)),
      targetDate: daysAgo(-30 - (i % 60)),
      lastActivityAt: daysAgo(i % 14),
      createdAt: daysAgo(90),
      updatedAt: daysAgo(i % 7),
      _count: { tasks: 10 + (i % 40), members: 2 + (i % 8) },
    };
  });
}

const TASK_TITLES = [
  '修复列表分页边界条件',
  '设计 token 收口迁移',
  '接入 activity 时间线',
  '优化看板拖拽性能',
  '补齐空态与骨架屏',
  '重构属性面板胶囊交互',
  '统一右键菜单数据源',
  '甘特图日期缩放适配',
];

export function makeTasks(count = 60) {
  seq = 3;
  return Array.from({ length: count }, (_, i) => ({
    id: `mock-task-${i + 1}`,
    title: `${pick(TASK_TITLES)}（#${i + 1}）`,
    status: pick(['todo', 'in_progress', 'in_review', 'done']),
    priority: pick(['low', 'medium', 'high', 'urgent']),
    projectId: `mock-project-${(i % 42) + 1}`,
    assigneeId: 'mock-user-1',
    createdAt: daysAgo(40 - (i % 30)),
    updatedAt: daysAgo(i % 10),
  }));
}

// ── Search（契约提案 v1，docs/design/api-contract-proposals.md）──
// ADR-023：delivery / analytics 模块退役，对应 mock 树与总览生成器已删。

import type { SearchHit } from '@/modules/search/api/search-api';

const SEARCH_SEED: Array<[SearchHit['type'], string, string, string]> = [
  ['task', 'Implement OAuth2 login', 'Ordo Core · In Progress', '/app/issues'],
  ['task', 'Optimize dashboard load time', 'Ordo Core · Done', '/app/issues'],
  ['task', 'Integrate Stripe checkout', 'Payment Module · Blocked', '/app/issues'],
  ['task', 'Add rate limiting middleware', 'Infrastructure · Todo', '/app/issues'],
  ['task', 'Responsive UI for mobile', 'Frontend · Failed', '/app/issues'],
  ['task', 'Implement full-text search', 'Search Module · Done', '/app/issues'],
  ['task', 'Real-time notifications via WS', 'Notifications · In Review', '/app/issues'],
  ['task', 'CSV/Excel export feature', 'Reports · Todo', '/app/issues'],
  ['task', 'Audit trail for acceptance', 'Compliance · In Progress', '/app/issues'],
  ['bug', 'Safari localStorage token leak', 'P0 · Auth Module · Open', '/app/bugs'],
  ['bug', 'Dashboard crashes on legacy browsers', 'P2 · Frontend · Resolved', '/app/bugs'],
  ['bug', 'CSV export encoding broken', 'P1 · Reports · In Progress', '/app/bugs'],
  ['bug', 'Gantt bar misaligned at DST switch', 'P2 · Planning · Open', '/app/bugs'],
  // 文档（document）mock 行已随文档模块退役移除（2026-12）
  ['project', 'Ordo Platform', '24 tasks · on track', '/app/projects/mock-project-1'],
  ['project', 'Payment Integration', '18 tasks · at risk', '/app/projects/mock-project-2'],
  ['project', 'AI Code Reviewer', '12 tasks · on track', '/app/projects/mock-project-3'],
  ['project', 'Data Pipeline v2', '31 tasks · on track', '/app/projects/mock-project-4'],
  ['milestone', 'Phase 1: Core Features', 'Ordo Core · On Track', '/app/projects/mock-project-1/milestones'],
  ['milestone', 'Phase 2: Growth', 'Ordo Core · Upcoming', '/app/projects/mock-project-1/milestones'],
  ['milestone', 'v1.0 Release', 'Ordo Core · At Risk', '/app/projects/mock-project-1/milestones'],
  ['acceptance', 'User Auth Flow Acceptance', 'In Progress · 5/8 passed', '/app/acceptance'],
  ['acceptance', 'Dashboard Performance Acceptance', 'Passed · 6/6 criteria', '/app/acceptance'],
  ['acceptance', 'Payment 3DS Acceptance', 'Blocked · 2/9 criteria', '/app/acceptance'],
];

export function makeSearchResults(): SearchHit[] {
  seq = 11;
  return SEARCH_SEED.map(([type, title, subtitle, path], i) => ({
    id: `mock-hit-${i + 1}`,
    type,
    title,
    subtitle,
    path,
    updatedAt: daysAgo(i % 20),
    projectId: path.startsWith('/app/projects/')
      ? path.split('/')[3]
      : null,
    // mock 检索不产 ordoRef（引用串需短号 + 项目代码，MSW 层不造假）
    ordoRef: null,
  }));
}

export function makeDashboardOverview() {
  seq = 2;
  const memberNames = [
    'Alex Chen', 'Sarah Kim', 'Marcus Lee', 'Lisa Wang', 'James Wu',
    'Nina Sun', 'Oscar Reed', 'Priya Patel', 'Tom Wilson', 'Emily Zhang',
    'Leo Ma', 'Hana Sato',
  ];
  const roles = ['Tech Lead', 'Frontend Dev', 'Backend Dev', 'QA Engineer', 'DevOps', 'Designer'];
  const members = memberNames.map((name, i) => ({
    id: `u${i + 1}`,
    name,
    role: roles[i % roles.length],
    activeTasks: 1 + ((i * 3) % 6),
    completedThisWeek: 4 + ((i * 5) % 9),
  }));
  const projectNames = [
    'Ordo Platform', 'Payment Integration', 'AI Code Reviewer', 'Data Pipeline v2',
    'Mobile Shell', 'Plugin Runtime', 'Audit Trail', 'Notification Hub',
  ];
  return {
    team: {
      totalMembers: members.length,
      activeTasks: members.reduce((s, m) => s + m.activeTasks, 0),
      avgLoadPct: 68,
      members,
    },
    ai: {
      conversations: 46,
      weeklyGrowth: 18,
      tokensUsed: 236_000,
      topActivities: [
        { activity: 'Code review assistance', count: 28 },
        { activity: 'Bug analysis', count: 15 },
        { activity: 'Documentation generation', count: 12 },
        { activity: 'Task breakdown', count: 12 },
        { activity: 'Test generation', count: 9 },
      ],
    },
    cost: {
      monthTotal: 2310,
      // 预算基线未配置：null 诚实降级（CAP-C-06），演示模式同样展示「预算基线未设置」文案
      budgetDeltaPct: null,
      byCategory: [
        { name: 'Infrastructure', amount: 3830, percentage: 58 },
        { name: 'AI Services', amount: 1650, percentage: 25 },
        { name: 'Tools & SaaS', amount: 950, percentage: 14 },
        { name: 'Other', amount: 200, percentage: 3 },
      ],
    },
    delivery: {
      activeTasks: 17,
      totalTasks: 42,
      byPriority: [
        { priority: 'urgent', count: 3 },
        { priority: 'high', count: 11 },
        { priority: 'medium', count: 18 },
        { priority: 'low', count: 10 },
      ],
      criticalBugs: 2,
      openBugs: 7,
      resolvedBugs: 15,
    },
    health: {
      avgScore: 78,
      projects: projectNames.map((name, i) => ({
        id: `dp-${i + 1}`,
        name,
        score: [87, 62, 34, 81, 90, 73, 55, 68][i] ?? 70,
        status: (['on_track', 'at_risk', 'off_track'] as const)[i % 3],
      })),
    },
    risks: {
      mitigationRatePct: 65,
      items: [
        { id: 'r1', title: 'Sprint velocity declining', severity: 'high', impact: 'May miss Q2 deliverables', mitigation: 'Rebalance team workload, remove blockers' },
        { id: 'r2', title: '2 critical bugs unresolved', severity: 'critical', impact: 'Production stability at risk', mitigation: 'Prioritize bug fixes in current sprint' },
        { id: 'r3', title: 'AI cost trending above budget', severity: 'medium', impact: 'Q2 budget may be exceeded by 15%', mitigation: 'Optimize API usage, implement caching' },
        { id: 'r4', title: 'Code coverage below target', severity: 'medium', impact: 'Quality risks in new features', mitigation: 'Enforce test coverage requirements' },
        { id: 'r5', title: 'Key person dependency on payments module', severity: 'high', impact: 'Delivery stalls if unavailable', mitigation: 'Pair rotation and knowledge base docs' },
      ],
    },
    trends: {
      productivity: Array.from({ length: 30 }, (_, i) => ({
        date: daysAgo(29 - i).slice(5, 10),
        tasks: 8 + ((i * 5) % 15),
        velocity: 12 + ((i * 7) % 20),
        quality: 78 + ((i * 3) % 15),
      })),
      health: Array.from({ length: 6 }, (_, i) => ({
        week: `W${i + 1}`,
        score: 70 + i * 3,
      })),
      performance: [
        { metric: 'Velocity', value: 85 },
        { metric: 'Quality', value: 90 },
        { metric: 'Collaboration', value: 78 },
        { metric: 'Innovation', value: 72 },
        { metric: 'Delivery', value: 88 },
        { metric: 'Learning', value: 75 },
      ],
    },
  };
}
