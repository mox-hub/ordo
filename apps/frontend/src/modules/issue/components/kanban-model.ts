import type { Task } from '../api/issue-api';
import type { StatusDefinition } from '@/modules/core-config/hooks/use-metadata';

export type IssueGrouping = 'status' | 'severity' | 'project';
export type IssueView = 'board' | 'list' | 'table' | 'gantt';
export type Severity = NonNullable<Task['severity']>;
export const severities: Severity[] = ['critical', 'high', 'medium', 'low'];

export function groupKey(task: Task, grouping: IssueGrouping) {
  if (grouping === 'project') return task.projectId || 'none';
  if (grouping === 'severity') return task.severity ?? task.priority ?? 'low';
  return task.status || 'todo';
}

export function boardFields(grouping: IssueGrouping, target: string) {
  if (grouping === 'status') return { status: target };
  if (grouping === 'severity' && severities.includes(target as Severity))
    return { severity: target as Severity };
  return undefined;
}

// 保留标准工作列，并补回列表中真实存在的自定义状态、无项目记录与未载入名称的项目。
export function buildColumns(
  items: Task[],
  grouping: IssueGrouping,
  projects: { id: string; name: string }[],
  definitions: Pick<StatusDefinition, 'key' | 'name' | 'order'>[],
  label: (id: string) => string,
  showEmpty: boolean,
) {
  const present = new Set(items.map((item) => groupKey(item, grouping)));
  const names = new Map<string, string>();
  if (grouping === 'project') {
    names.set('none', label('none'));
    projects.forEach((project) => names.set(project.id, project.name));
  } else if (grouping === 'severity') {
    severities.forEach((key) => names.set(key, label(key)));
  } else {
    const order = new Map(definitions.map((d) => [d.key, d.order]));
    const keys = new Set(['todo', 'in_progress', 'in_review', 'done']);
    for (const d of definitions) if (present.has(d.key)) keys.add(d.key);
    const configured = new Map(definitions.map((d) => [d.key, d.name]));
    [...keys]
      .sort((a, b) => (order.get(a) ?? 1000) - (order.get(b) ?? 1000))
      .forEach((key) => names.set(key, configured.get(key) || label(key)));
  }
  for (const key of present) if (!names.has(key)) names.set(key, label(key));
  return [...names]
    .filter(([key]) => present.has(key) || (grouping !== 'project' && showEmpty))
    .map(([id, title]) => ({ id, title }));
}

export function viewFrom(value: string | null, fallback: IssueView = 'list'): IssueView {
  return value === 'board' || value === 'table' || value === 'gantt' || value === 'list' ? value : fallback;
}

export function groupingFrom(value: string | null, fallback: IssueGrouping | 'none') {
  return value === 'status' || value === 'project' || value === 'severity' || value === 'none'
    ? value
    : fallback;
}
