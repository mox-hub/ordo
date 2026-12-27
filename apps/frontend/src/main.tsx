// Buffer polyfill 必须最先执行（浏览器端 Node 全局兜底，详见 ./polyfills）
import "./polyfills"
// 先声明 Tailwind 层顺序，防止 base 的重置规则覆盖异步载入的 Screen。
import "./index.css"
import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { RouterProvider } from "react-router-dom"
import { ThemeProvider } from "@/shared/theme/theme-context"
import { ConfirmProvider } from "@/shared/confirm/confirm-provider"
import { PromptProvider } from "@/shared/components/prompt-dialog"
import { Toaster } from "@/components/aui/toaster"
import { router } from "./app/router"
import { renderStartupFailure } from "./app/startup-failure"
import { restoreDesktopSession } from "@/shared/lib/desktop-session"
import { MockBadge } from "@/shared/components/mock-badge"
import { isMockModeEnabled } from "@/mocks"
import "./i18n" // i18n initialization

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
})

const root = createRoot(document.getElementById("root")!)

function renderApp(): void {
  // 批 14：UiI18nProvider（@mox-hub/ui I18nProvider 接线）摘除——mox-hub 组件已随
  // affectui 清偿全部退役/内联/vendored，包内文案目录无渲染消费者（path-input 经
  // aui/o-path-input 的残留接线见该文件头，依赖收口待主线程扩权后收尾）。
  root.render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <ConfirmProvider>
            <PromptProvider>
              <RouterProvider router={router} />
              <Toaster position="top-right" />
              <MockBadge />
            </PromptProvider>
          </ConfirmProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </StrictMode>
  )
}

// msw mock 模式（宪法 §9）：仅 dev + VITE_API_MOCK=on 时启用，生产构建不进入启动路径。
// 必须先于路由挂载与首次请求就绪，否则挂载即发的请求打不到 mock。
if (isMockModeEnabled()) {
  const { worker } = await import("./mocks/browser")
  await worker.start({ onUnhandledRequest: "bypass" })
}

// 桌面模式：壳侧镜像（token / 工作区选择 / 引导标记）与壳侧真实后端地址先就绪再挂载
// 路由——否则 AuthGuard 会用漂移后 origin 的空 localStorage 误判未登录，请求也会打到
// 未知后端。Web 模式恒 ready，行为不变。
void restoreDesktopSession().then(
  (result) => {
    if (!result.ready) {
      renderStartupFailure(result.reason)
      return
    }
    renderApp()
  },
  (err: unknown) => {
    renderStartupFailure(err instanceof Error ? err.message : String(err))
  }
)
