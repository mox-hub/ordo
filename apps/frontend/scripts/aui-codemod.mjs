#!/usr/bin/env node
/**
 * affectui 重构 codemod（批 1~N 通用）：把指定组件族的 @/components/ui/<name> import
 * 改写为 @/components/aui/<name>。只换 import 路径——prop 语义差异（variant/size/asChild/render）
 * 由 tsc 报错驱动逐文件修复（暴力收敛工作法：机械批处理 + 报错区域事后修）。
 *
 * 用法：node scripts/aui-codemod.mjs <file1> <file2> ...（或 --stdin 传文件清单）
 * 族表见组件族变量 FAMILIES，逐批追加。
 */
import { readFileSync, writeFileSync } from 'node:fs';

const ALL_FAMILIES = [
  // 批 0/1/2 已拷贝件（后续批次随拷随加）
  'button', 'icon-button', 'badge', 'avatar', 'breadcrumb', 'separator', 'kbd', 'tooltip',
  'hover-card', 'scroll-area', 'spinner', 'skeleton', 'pagination', 'toggle-group', 'segmented-control',
  'text-field', 'toaster', 'select', 'checkbox', 'text-area', 'number-input', 'otp-input',
  'tag-input', 'color-picker', 'date-picker', 'time-picker', 'combobox', 'form-field', 'switch',
  'dialog', 'popover', 'dropdown-menu', 'context-menu', 'command-menu', 'stat-card', 'kpi-chart',
  'trend-chart', 'breakdown-chart', 'compact-breakdown', 'usage-meter', 'change-summary',
  'tree-view', 'tool-activity', 'resizable', 'inline-diff', 'empty-state',
];

// Ordo 旧件名 → aui 件名（改名映射；o- 前缀=ordo-native 自建）
const ALIAS = new Map([
  ['toast', 'toaster'],
  ['alert', 'o-alert'],
  ['progress', 'o-progress'],
  ['input', 'text-field'],
  ['textarea', 'text-area'],
  ['number-field', 'number-input'],
  ['input-otp', 'otp-input'],
  ['autocomplete', 'combobox'],
  ['select-field', 'select'],
  ['field', 'form-field'],
  ['alert-dialog', 'dialog'],
  ['command', 'command-menu'],
  ['data-table', 'o-data-table'],
]);

// 用法：node scripts/aui-codemod.mjs [--only button,badge,...] <files...> | --stdin
// --only 显式圈定本批族表（防跨批贪翻转——批 2 教训：FAMILIES 全量会把文件里
// 复合式消费的 dialog/select 等翻到 API 不兼容的单组件 aui 件）
const onlyIdx = process.argv.indexOf('--only');
const wanted = onlyIdx >= 0
  ? process.argv[onlyIdx + 1].split(',').filter((n) => ALL_FAMILIES.includes(n) || ALIAS.has(n))
  : [...ALL_FAMILIES, ...ALIAS.keys()];
const FAMILIES = new Set(wanted.filter((n) => !ALIAS.has(n)));
const aliasTargets = wanted.filter((n) => ALIAS.has(n));
const names = [...FAMILIES, ...aliasTargets];
const files = process.argv.includes('--stdin')
  ? readFileSync(0, 'utf8').split('\n').map((s) => s.trim()).filter(Boolean)
  : process.argv.slice(2);

let total = 0;
const changed = [];
for (const file of files) {
  const src = readFileSync(file, 'utf8');
  const re = new RegExp(
    `from ['"]@/components/ui/(${names.join('|')})['"]`,
    'g',
  );
  const out = src.replace(re, (_m, name) => `from '@/components/aui/${ALIAS.get(name) ?? name}'`);
  if (out !== src) {
    writeFileSync(file, out);
    changed.push(file);
    total += (src.match(re) ?? []).length;
  }
}
console.log(`[aui-codemod] 改写 ${changed.length} 文件 / ${total} 处 import`);
if (changed.length) console.log(changed.map((f) => `  ${f}`).join('\n'));
