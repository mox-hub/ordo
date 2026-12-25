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

const FAMILIES = new Set([
  // 批 0/1 已拷贝件（后续批次随拷随加）
  'button', 'icon-button', 'badge', 'avatar', 'breadcrumb', 'separator', 'kbd', 'tooltip',
  'hover-card', 'scroll-area', 'spinner', 'skeleton', 'pagination', 'toggle-group', 'segmented-control',
  'text-field',
]);

const files = process.argv.includes('--stdin')
  ? readFileSync(0, 'utf8').split('\n').map((s) => s.trim()).filter(Boolean)
  : process.argv.slice(2);

let total = 0;
const changed = [];
for (const file of files) {
  const src = readFileSync(file, 'utf8');
  const re = new RegExp(
    `from ['"]@/components/ui/(${[...FAMILIES].join('|')})['"]`,
    'g',
  );
  const out = src.replace(re, "from '@/components/aui/$1'");
  if (out !== src) {
    writeFileSync(file, out);
    changed.push(file);
    total += (src.match(re) ?? []).length;
  }
}
console.log(`[aui-codemod] 改写 ${changed.length} 文件 / ${total} 处 import`);
if (changed.length) console.log(changed.map((f) => `  ${f}`).join('\n'));
