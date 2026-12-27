/**
 * F102 业务控件边界。只检查 JSX 节点，忽略注释、文案、测试和库原件。
 * 例外与文件、标签、输入类型和出现次数绑定。控件移走后同步删除条目。
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = fileURLToPath(new URL('../src/', import.meta.url));
const exceptions = new Map([
  ['components/aui/o-data-table.tsx table', 'TanStack 交互表格'],
  ['components/aui/o-table.tsx table', '语义展示表'],
  ['modules/artifact/pages/artifact-detail-page.tsx input:file', '文件版本替换'],
  ['shared/components/artifact/artifact-upload-dialog.tsx input:file', '上传文件选择'],
  ['modules/issue/components/task-import-export.tsx TextField:file', 'CSV 文件读取'],
  ['modules/settings/pages/sections/appearance-section.tsx input:range', '缩放滑块'],
  ['shared/components/markdown-view.tsx input', 'GFM 任务标记'],
  ['modules/issue/components/issue-detail-heading.tsx textarea', 'kanban 画布标题和组合输入'],
  ['shared/components/property-panel.tsx textarea', '无框标题、实体引用选区和光标'],
  ['modules/team-member/components/mention-textarea.tsx textarea', '冻结成员提及选区'],
  ['modules/workflow/components/create-workflow-dialog.tsx textarea', '冻结工作流'],
  ['modules/workflow/components/workflow-trigger-dialog.tsx textarea', '冻结工作流'],
  ['modules/workflow/pages/workflow-detail-page.tsx textarea', '冻结工作流'],
]);
const failures = [];
const total = exceptions.size;
function check(file) {
  const path = relative(root, file).split(sep).join('/');
  if (
    !/\.tsx$/.test(path) ||
    /\.(spec|test)\.tsx$/.test(path) ||
    /^components\/(ui\/|aui\/(?!o-))/.test(path) ||
    path.startsWith('shared/layout/affectui/')
  )
    return;
  const source = readFileSync(file, 'utf8');
  if (!/<(?:input|select|textarea|table|Input|TextField)\b/.test(source)) return;
  const ast = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, false, ts.ScriptKind.TSX);
  function visit(node) {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const tag = node.tagName.getText(ast);
      const type = node.attributes.properties.find(
        (p) => ts.isJsxAttribute(p) && p.name.getText(ast) === 'type',
      )?.initializer;
      const value = type && ts.isStringLiteral(type) ? type.text : '';
      if (
        ['input', 'textarea', 'select', 'table'].includes(tag) ||
        (['TextField', 'Input'].includes(tag) &&
          ['date', 'number', 'color', 'file', 'range'].includes(value))
      ) {
        const key = path + ' ' + tag + (value ? ':' + value : '');
        if (!exceptions.delete(key))
          failures.push(
            path +
              ':' +
              (ast.getLineAndCharacterOfPosition(node.getStart(ast)).line + 1) +
              ' 请选择对应的 affectUI 控件，或说明保留 ' +
              tag +
              ' 的业务依据',
          );
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(ast);
}
function walk(dir) {
  for (const item of readdirSync(dir, { withFileTypes: true })) {
    const file = join(dir, item.name);
    if (item.isDirectory()) walk(file);
    else if (item.isFile()) check(file);
  }
}
walk(root);
for (const [key, reason] of exceptions) failures.push('移除失效例外 ' + key + '（' + reason + '）');
if (failures.length) {
  console.error(failures.join('\n'));
  process.exitCode = 1;
} else console.log('[F102] 控件边界通过，逐项核对 ' + total + ' 处原生语义、文件与冻结例外。');
