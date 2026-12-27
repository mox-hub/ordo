import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, copyFileSync, writeFileSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('affectUI 导入路径忽略，同名无效 Tailwind 类仍阻断', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'ordo-class-check-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const dir of ['scripts', 'src', 'dist/assets']) mkdirSync(join(root, dir), { recursive: true });
  const check = join(root, 'scripts/check-undefined-classes.mjs');
  copyFileSync(new URL('./check-undefined-classes.mjs', import.meta.url), check);
  const fixture =
    "import { TextField } from '@/components/aui/text-field'\nimport { TextArea } from '@/components/aui/text-area'\n";
  function probe(className) {
    writeFileSync(join(root, 'src/field.tsx'), fixture + '<div className="' + className + '"/>');
    writeFileSync(join(root, 'dist/assets/index-test.css'), '.text-sm{font-size:13px}');
    return spawnSync(process.execPath, [check], { encoding: 'utf8' });
  }
  const valid = probe('text-sm');
  assert.equal(valid.status, 0);
  assert.match(valid.stdout, /Undefined class check passed/);
  const invalid = probe('text-field text-area');
  assert.equal(invalid.status, 1);
  assert.match(invalid.stderr, /text-field/);
  assert.match(invalid.stderr, /text-area/);
});
