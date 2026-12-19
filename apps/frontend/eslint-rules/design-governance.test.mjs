/**
 * design-governance / f-class-governance 规则接线测试（Phase 2 升档为 error 后）
 *
 * 覆盖：
 * - 原子层（components/ui + components/moxhub）与测试文件豁免；
 * - 允许的布局类（m-* / gap-* / flex / grid）不触发 no-visual-override；
 * - 视觉覆盖类（bg-* / h-* 等）在 ui 组件上触发 no-visual-override；
 * - design-system 目录通过 design-governance.allowlist.json 范围豁免；
 * - eslint.config.js 中 6 条 Phase 2 规则的 severity 全部为 error（零 warn）。
 */

import { describe, expect, it } from 'vitest'
import { Linter } from 'eslint'
import designGovernance from './design-governance.js'
import fClassGovernance from './f-class-governance.js'
import eslintConfig from '../eslint.config.js'

const NAKED_BUTTON = 'export function Probe() {\n  return <button type="button">probe</button>\n}\n'
const OVERRIDE_BUTTON =
  "import { Button } from '@/components/ui/button'\nexport function Probe() {\n  return <Button className=\"gap-2 bg-primary h-6\">x</Button>\n}\n"
const LAYOUT_ONLY_BUTTON =
  "import { Button } from '@/components/ui/button'\nexport function Probe() {\n  return <Button className=\"m-2 gap-2 flex grid col-span-2\">x</Button>\n}\n"

const linter = new Linter({ configType: 'flat' })

function verify(code, filename, rules) {
  return linter.verify(
    code,
    {
      files: ['**/*.{ts,tsx}'],
      plugins: { 'design-governance': designGovernance, 'f-class-governance': fClassGovernance },
      languageOptions: {
        ecmaVersion: 2022,
        sourceType: 'module',
        parserOptions: { ecmaFeatures: { jsx: true } },
      },
      rules,
    },
    filename,
  )
}

describe('design-governance/no-naked-controls 豁免边界', () => {
  it('components/raw/ 整目录豁免：裸 <button> 不报', () => {
    expect(verify(NAKED_BUTTON, 'src/components/raw/probe.tsx', { 'design-governance/no-naked-controls': 'error' })).toEqual([])
  })

  it('components/moxhub/ 组件库包装层豁免：裸 <button> 不报', () => {
    expect(verify(NAKED_BUTTON, 'src/components/moxhub/probe.tsx', { 'design-governance/no-naked-controls': 'error' })).toEqual([])
  })

  it('components/ui/ 原子层实现处豁免：裸 <table> 不报', () => {
    const table = 'export function Probe() {\n  return <table><tbody><tr><td>x</td></tr></tbody></table>\n}\n'
    expect(verify(table, 'src/components/ui/probe.tsx', { 'design-governance/no-naked-controls': 'error' })).toEqual([])
  })

  it('业务目录裸 <button> 报 error', () => {
    const messages = verify(NAKED_BUTTON, 'src/modules/example/probe.tsx', { 'design-governance/no-naked-controls': 'error' })
    expect(messages).toHaveLength(1)
    expect(messages[0].ruleId).toBe('design-governance/no-naked-controls')
    expect(messages[0].severity).toBe(2)
  })

  it('design-system 展示页经 allowlist 范围豁免', () => {
    expect(
      verify(NAKED_BUTTON, 'src/modules/design-system/pages/probe.tsx', { 'design-governance/no-naked-controls': 'error' }),
    ).toEqual([])
  })

  it('非白名单业务文件不受豁免（新增代码零容忍）', () => {
    const messages = verify(NAKED_BUTTON, 'src/modules/phase2-new/probe.tsx', { 'design-governance/no-naked-controls': 'error' })
    expect(messages).toHaveLength(1)
  })
})

describe('design-governance/no-visual-override 自由度边界', () => {
  it('布局间隔类（m-* / gap-* / flex / grid）放开', () => {
    expect(verify(LAYOUT_ONLY_BUTTON, 'src/modules/example/probe.tsx', { 'design-governance/no-visual-override': 'error' })).toEqual([])
  })

  it('视觉覆盖类（bg-* / h-*）在 ui 组件上报 error', () => {
    const messages = verify(OVERRIDE_BUTTON, 'src/modules/example/probe.tsx', { 'design-governance/no-visual-override': 'error' })
    expect(messages.length).toBeGreaterThan(0)
    expect(messages[0].severity).toBe(2)
    expect(messages[0].message).toContain('bg-primary')
  })

  it('moxhub 包装层导入的组件同样受保护（不再只识别 components/ui）', () => {
    const code =
      "import { CapsuleField } from '@/components/moxhub/capsule-field'\nexport function Probe() {\n  return <CapsuleField className=\"bg-primary h-6\">x</CapsuleField>\n}\n"
    const messages = verify(code, 'src/modules/example/probe.tsx', { 'design-governance/no-visual-override': 'error' })
    expect(messages.length).toBeGreaterThan(0)
    expect(messages[0].severity).toBe(2)
    expect(messages[0].message).toContain('bg-primary')
  })
})

describe('eslint.config.js severity 接线（Phase 2：warn → error）', () => {
  const governanceBlock = eslintConfig.find(
    (c) => c && c.plugins && c.plugins['design-governance'] && c.plugins['f-class-governance'],
  )

  it('6 条规范点名的规则全部配置为 error', () => {
    expect(governanceBlock).toBeDefined()
    const rules = governanceBlock.rules
    for (const key of [
      'design-governance/no-naked-controls',
      'design-governance/no-visual-override',
      'design-governance/no-adhoc-tone',
      'f-class-governance/no-dialog-width-escape',
      'f-class-governance/no-card-nesting',
      'f-class-governance/no-overlay-nesting',
    ]) {
      expect(rules[key]).toBe('error')
    }
  })

  it('没有任何治理规则停留在 warn 档（如需临时豁免走 allowlist 而非降级 severity）', () => {
    const rules = governanceBlock.rules
    for (const [key, value] of Object.entries(rules)) {
      expect(value, key).not.toBe('warn')
    }
  })
})
