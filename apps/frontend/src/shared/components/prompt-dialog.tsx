import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { Dialog } from '@/components/aui/dialog'
import { TextField as Input } from '@/components/aui/text-field'
import { Button } from '@/components/aui/button'

type PromptOptions = {
  title: string
  description?: string
  placeholder?: string
  initialValue?: string
  confirmText?: string
  cancelText?: string
}

type PromptContextValue = {
  /** 命令式输入对话框：确认解析为输入值（原样返回，由调用方裁剪），取消解析为 null */
  prompt: (options: PromptOptions) => Promise<string | null>
}

const PromptContext = createContext<PromptContextValue | null>(null)

type PendingPrompt = {
  options: PromptOptions
  resolve: (result: string | null) => void
}

export function PromptProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const formId = useId()
  const queueRef = useRef<PendingPrompt[]>([])
  const [pending, setPending] = useState<PendingPrompt | null>(null)
  const [value, setValue] = useState("")
  const inputRef = useRef<HTMLInputElement>(null)

  const dequeue = useCallback(() => {
    const next = queueRef.current.shift() ?? null
    setPending(next)
    setValue(next?.options.initialValue ?? "")
  }, [])

  const submit = useCallback(() => {
    if (!pending) return
    pending.resolve(value)
    dequeue()
  }, [dequeue, pending, value])

  const dismiss = useCallback(() => {
    if (pending) {
      pending.resolve(null)
    }
    dequeue()
  }, [dequeue, pending])

  const prompt = useCallback(
    (options: PromptOptions) => {
      return new Promise<string | null>((resolve) => {
        queueRef.current.push({ options, resolve })
        if (!pending) {
          dequeue()
        }
      })
    },
    [dequeue, pending],
  )

  // 打开时聚焦并全选输入框，便于直接覆盖输入
  useEffect(() => {
    if (!pending) return
    const timer = setTimeout(() => {
      inputRef.current?.focus()
      inputRef.current?.select()
    }, 50)
    return () => clearTimeout(timer)
  }, [pending])

  const contextValue = useMemo(() => ({ prompt }), [prompt])

  return (
    <PromptContext.Provider value={contextValue}>
      {children}
      {/* aui Dialog props 式：title/description/head 内聚，内容=表单（输入 + 页脚钮），footer=动作区 */}
      <Dialog
        open={!!pending}
        onOpenChange={(open) => {
          if (!open) dismiss()
        }}
        // pending 为空时 open=false 不渲染；title 为类型必填占位空串
        title={pending?.options.title ?? ''}
        description={pending?.options.description}
        size="sm"
        closeButton={false}
        footer={
          <>
            <Button type="button" variant="secondary" onClick={dismiss}>
              {pending?.options.cancelText ?? t("common.cancel")}
            </Button>
            <Button type="submit" form={formId}>{pending?.options.confirmText ?? t("common.confirm")}</Button>
          </>
        }
      >
        <form id={formId}
          onSubmit={(e) => {
            e.preventDefault()
            submit()
          }}
        >
          <Input
            ref={inputRef}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={pending?.options.placeholder}
          />
        </form>
      </Dialog>
    </PromptContext.Provider>
  )
}

export function usePrompt() {
  const context = useContext(PromptContext)
  if (!context) {
    throw new Error("usePrompt must be used within PromptProvider")
  }
  return context.prompt
}

export type { PromptOptions }
