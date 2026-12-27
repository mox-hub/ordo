import type { FilterCondition } from '@/components/aui/o-issue-filter';
export const CONDITION_PARAM_PREFIX = 'f_';
export function conditionsToParams(conditions: FilterCondition[]): Array<[string, string]> {
  const byField = new Map<string, { include: string[]; exclude: string[] }>();
  for (const condition of conditions) {
    if (condition.values.length === 0) continue;
    const entry = byField.get(condition.fieldId) ?? { include: [], exclude: [] };
    if (condition.operator === 'isNot' || condition.operator === 'notInclude') {
      entry.exclude.push(...condition.values);
    } else {
      entry.include.push(...condition.values);
    }
    byField.set(condition.fieldId, entry);
  }
  return [...byField.entries()]
    .map(([fieldId, { include, exclude }]) => {
      const encoded = [...include, ...exclude.map((v) => `!${v}`)].join(',');
      return [`${CONDITION_PARAM_PREFIX}${fieldId}`, encoded] as [string, string];
    })
    .filter(([, value]) => value !== '');
}

/** URL params → 条件条（include/exclude 分列两条；非本页管理的键忽略） */
export function paramsToConditions(params: URLSearchParams): FilterCondition[] {
  const conditions: FilterCondition[] = [];
  let seq = 0;
  for (const [key, raw] of params.entries()) {
    if (!key.startsWith(CONDITION_PARAM_PREFIX)) continue;
    const fieldId = key.slice(CONDITION_PARAM_PREFIX.length);
    if (!fieldId) continue;
    const include: string[] = [];
    const exclude: string[] = [];
    for (const part of raw.split(',')) {
      if (!part) continue;
      if (part.startsWith('!')) exclude.push(part.slice(1));
      else include.push(part);
    }
    if (include.length > 0) {
      seq += 1;
      conditions.push({ id: `cond-url-${seq}`, fieldId, operator: 'is', values: include });
    }
    if (exclude.length > 0) {
      seq += 1;
      conditions.push({ id: `cond-url-${seq}`, fieldId, operator: 'notInclude', values: exclude });
    }
  }
  return conditions;
}
