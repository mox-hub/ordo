"use client"

import * as React from "react"
import { toast as baseToast } from '@/components/aui/toaster';

type ToastVariant = "default" | "destructive"

type ToastOptions = {
  id?: string
  title?: React.ReactNode
  description?: React.ReactNode
  /** aui toaster 的 action 按钮 label（aui 要求 string label + 必填 onClick，此处统一补 no-op） */
  action?: string
  variant?: ToastVariant
}

function toast({ id, title, description, action, variant = "default" }: ToastOptions) {
  const tone = variant === "destructive" ? "error" : "success"

  const toastId = baseToast[tone](title ?? "", {
    id,
    description,
    action: action ? { label: action, onClick: () => {} } : undefined,
  })

  return {
    id: String(toastId),
    dismiss: () => baseToast.dismiss(toastId),
    update: (next: Partial<ToastOptions>) => {
      baseToast[tone](next.title ?? title ?? "", {
        id: toastId,
        description: next.description ?? description,
        action: next.action ? { label: next.action, onClick: () => {} } : undefined,
      })
    },
  }
}

function useToast() {
  return {
    toasts: [],
    toast,
    dismiss: (toastId?: string) => baseToast.dismiss(toastId),
  }
}

export { useToast, toast }
