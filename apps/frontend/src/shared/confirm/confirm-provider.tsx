import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react"
import { AlertDialog } from '@/components/aui/dialog'

type ConfirmOptions = {
  title?: string
  description?: string
  confirmText?: string
  cancelText?: string
  variant?: "default" | "destructive"
}

type ConfirmContextValue = {
  confirm: (options: ConfirmOptions) => Promise<boolean>
}

const ConfirmContext = createContext<ConfirmContextValue | null>(null)

type PendingConfirm = {
  options: Required<ConfirmOptions>
  resolve: (result: boolean) => void
}

const defaultOptions: Required<ConfirmOptions> = {
  title: "请确认",
  description: "该操作可能会影响现有数据，是否继续？",
  confirmText: "确认",
  cancelText: "取消",
  variant: "default",
}

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const queueRef = useRef<PendingConfirm[]>([])
  const [pending, setPending] = useState<PendingConfirm | null>(null)

  const dequeue = useCallback(() => {
    const next = queueRef.current.shift() ?? null
    setPending(next)
  }, [])

  const resolvePending = useCallback(
    (result: boolean) => {
      if (pending) {
        pending.resolve(result)
      }
      dequeue()
    },
    [dequeue, pending]
  )

  const confirm = useCallback((options: ConfirmOptions) => {
    return new Promise<boolean>((resolve) => {
      queueRef.current.push({
        options: {
          ...defaultOptions,
          ...options,
        },
        resolve,
      })

      if (!pending) {
        dequeue()
      }
    })
  }, [dequeue, pending])

  const value = useMemo(() => ({ confirm }), [confirm])

  return (
    <ConfirmContext.Provider value={value}>
      {children}
      {/* aui AlertDialog：props 式（安全钮=取消获焦、confirm 支持 Promise busy、无背板点关）。
          resolve/出队单通道收口在 onConfirm/onCancel（ESC 与取消钮都走 onCancel）；
          不传 onOpenChange——aui 受控 setOpen 也会回调它，双通道会双重出队吞掉排队中的下一问。 */}
      <AlertDialog
        open={!!pending}
        // pending 为空时 open=false 不渲染；title 为类型必填占位空串
        title={pending?.options.title ?? ''}
        description={pending?.options.description}
        confirmLabel={pending?.options.confirmText}
        cancelLabel={pending?.options.cancelText}
        danger={pending?.options.variant === "destructive"}
        onConfirm={() => resolvePending(true)}
        onCancel={() => resolvePending(false)}
      />
    </ConfirmContext.Provider>
  )
}

export function useConfirm() {
  const context = useContext(ConfirmContext)
  if (!context) {
    throw new Error("useConfirm must be used within ConfirmProvider")
  }
  return context.confirm
}

export type { ConfirmOptions }
