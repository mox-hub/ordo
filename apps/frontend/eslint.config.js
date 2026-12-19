import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'
import designGovernance from './eslint-rules/design-governance.js'
import fClassGovernance from './eslint-rules/f-class-governance.js'

export default defineConfig([
  globalIgnores([
    'dist',
    'public/mockServiceWorker.js',
    'tailwind.config.js',
    '@/**',
  ]),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    rules: {
      'react-refresh/only-export-components': 'off',
      '@typescript-eslint/no-explicit-any': 'warn',
      // `_` 前缀 = 接口实现占位参数/有意保留的未用绑定（清零 warning 约定）
      '@typescript-eslint/no-unused-vars': [
        'warn',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'all' },
      ],
      '@typescript-eslint/no-empty-object-type': 'warn',
      'react-hooks/set-state-in-effect': 'warn',
      // 以下两条为 React Compiler 专属规则；本项目未启用 React Compiler
      // （package.json 无 babel-plugin-react-compiler），属误报，予以关闭。
      'react-hooks/incompatible-library': 'off',
      'react-hooks/preserve-manual-memoization': 'off',
      'prefer-const': 'warn',
    },
  },
  {
    // Playwright e2e spec：非 React 组件树，`use()` 是测试夹具不是 Hook
    files: ['e2e/**/*.ts'],
    rules: {
      'react-hooks/rules-of-hooks': 'off',
    },
  },
  // ══ Phase 2：设计门禁 AST 规则（design-governance + f-class-governance）══════════
  // 规则实现移植自 origin/develop（eslint-rules/design-governance.js / f-class-governance.js），
  // 按 Phase 2 规范升档为 error（新增代码零容忍）：
  //   design-governance：no-naked-controls / no-visual-override / no-adhoc-tone
  //   f-class-governance：no-dialog-width-escape / no-card-nesting / no-overlay-nesting
  // 尚未迁移完的旧文件逐条登记在 design-governance.allowlist.json（reason/owner/expiresAt，
  // 到期自动失效）；components/ui/**（原子层实现处）与测试文件由规则内豁免。
  // 布局间隔类（m-* / gap-* / flex / grid）按规范放开（见 design-governance.js 禁止前缀表）。
  {
    files: ['**/*.{ts,tsx}'],
    plugins: {
      'design-governance': designGovernance,
      'f-class-governance': fClassGovernance,
    },
    rules: {
      'design-governance/no-naked-controls': 'error',
      'design-governance/no-visual-override': 'error',
      'design-governance/no-adhoc-tone': 'error',
      'f-class-governance/no-dialog-width-escape': 'error',
      'f-class-governance/no-card-nesting': 'error',
      'f-class-governance/no-overlay-nesting': 'error',
    },
  },
])
