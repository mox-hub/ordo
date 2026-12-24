import { fileURLToPath } from 'node:url'
import { defineConfig, searchForWorkspaceRoot } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import tsconfigPaths from 'vite-tsconfig-paths'

// MDX 插件与 CodeMirror 独立分块已随文档模块退役（ADR-023，2026-12-22）：
// 仓内不再有 .mdx 源文件，MDX 编辑器是 CodeMirror 的唯一使用方。
// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), tsconfigPaths()],
  server: {
    // worktree 场景 node_modules 经 junction 指向主仓，依赖文件解析到主仓真实路径
    // （如 @fontsource 字体），须把 junction 目标根一并加入 serving allow list
    fs: {
      allow: [
        searchForWorkspaceRoot(process.cwd()),
        fileURLToPath(new URL('../../..', import.meta.url)),
      ],
    },
    proxy: {
      '/_api': {
        // worktree 并行场景用 VITE_API_PORT 指向隔离后端（默认 4300）；
        // 用 127.0.0.1 而非 localhost——Node 17+ 下 localhost 优先解析 IPv6，
        // server 只绑 IPv4 时 proxy 会 socket hang up
        target: `http://127.0.0.1:${process.env.VITE_API_PORT ?? 4300}`,
        changeOrigin: true,
      },
    },
  },
})
