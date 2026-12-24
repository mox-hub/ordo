import { Rocket } from 'lucide-react';
import type { StatusIconComponent } from '@/shared/status/status-visuals';
import { getEntityIcon } from '@/shared/entity-icons/entity-icons';

/**
 * 研发生命周期五站——原六站的「01 需求承接」（/app/intake）已随需求入口页
 * 下线退役（2026-12 定位重审），余站顺序不变、重新编号 01-05。
 * （CAP-A-15 原六站口径存档：01 承接→02 拆解→03 研发→04 执行→05 验收→06 交付）
 * 唯一定义源：侧边栏 pipeline 分组与测试共用，保证「导航即流程」不被页面枚举侵蚀。
 * 语义边界：实验位（ai-surface）、mock 位（delivery）、页面枚举位（bugs）不得入列。
 */
export interface PipelineStage {
  to: string;
  icon: StatusIconComponent;
  labelKey: string;
  labelFallback: string;
  stageNumber: string;
  hintKey: string;
  hintFallback: string;
}

export const PIPELINE_STAGES: PipelineStage[] = [
  {
    to: '/app/issues',
    icon: getEntityIcon('issue').icon,
    labelKey: 'nav.tasks',
    labelFallback: '任务',
    stageNumber: '01',
    hintKey: 'shell.stagePlanning',
    hintFallback: '规划拆解',
  },
  {
    to: '/app/repositories',
    icon: getEntityIcon('repository').icon,
    labelKey: 'git.title',
    labelFallback: '仓库',
    stageNumber: '02',
    hintKey: 'shell.stageExecution',
    hintFallback: '代码研发',
  },
  {
    to: '/app/executions',
    icon: getEntityIcon('execution').icon,
    labelKey: 'nav.executions',
    labelFallback: '执行记录',
    stageNumber: '03',
    hintKey: 'shell.stageDispatch',
    hintFallback: '派发执行',
  },
  {
    to: '/app/acceptance',
    icon: getEntityIcon('acceptance').icon,
    labelKey: 'nav.acceptance',
    labelFallback: '质量验收',
    stageNumber: '04',
    hintKey: 'shell.stageAcceptance',
    hintFallback: '质量验收',
  },
  {
    to: '/app/releases',
    icon: Rocket,
    labelKey: 'nav.releases',
    labelFallback: '发版交付',
    stageNumber: '05',
    hintKey: 'shell.stageDelivery',
    hintFallback: '交付发布',
  },
];
