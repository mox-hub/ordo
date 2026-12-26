/*
 * ui/sheet —— Base UI Dialog 侧滑抽屉（vendored，批 14 aui 清偿退役保留件）。
 * 来源：@mox-hub/ui components/sheet（ordo-ui packages/ui/src/components/sheet.tsx @ 0.1.0-alpha.4）。
 * 布局/动画/RTL 逻辑逐字拷贝；两处主仓化改造：
 *  ① 关闭钮由包内 Button(icon-sm) 改 aui IconButton（ghost，等价纯图标圆钮）；
 *  ② 关闭文案由包内 i18n 目录改主仓 react-i18next（common.close，zh-CN/en 已有键）。
 * aui 无等价侧抽屉件（aui Dialog 为居中模态），登记例外保留。
 * 消费方：run-details-dialog / notification-center-page。
 */
"use client"

import * as React from "react"
import { Dialog as SheetPrimitive } from "@base-ui/react/dialog"
import { useDirection } from "@base-ui/react/direction-provider"
import { useTranslation } from "react-i18next"
import { XIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import { IconButton } from "@/components/aui/icon-button"

function Sheet({ ...props }: SheetPrimitive.Root.Props) {
  return <SheetPrimitive.Root data-slot="sheet" {...props} />
}

function SheetTrigger({ ...props }: SheetPrimitive.Trigger.Props) {
  return <SheetPrimitive.Trigger data-slot="sheet-trigger" {...props} />
}

function SheetClose({ ...props }: SheetPrimitive.Close.Props) {
  return <SheetPrimitive.Close data-slot="sheet-close" {...props} />
}

function SheetPortal({ ...props }: SheetPrimitive.Portal.Props) {
  return <SheetPrimitive.Portal data-slot="sheet-portal" {...props} />
}

function SheetOverlay({ className, ...props }: SheetPrimitive.Backdrop.Props) {
  return (
    <SheetPrimitive.Backdrop
      data-slot="sheet-overlay"
      // 遮罩色走 aui Dialog 同源 scrim（--ui-dlgc-scrim 定义在 aui/dialog 注入样式内；
      // vendored 前的 bg-scrim-overlay 为包内 token，主仓无定义会静默不生成 CSS）
      style={{ backgroundColor: "rgba(0, 0, 0, 0.16)" }}
      className={cn(
        "fixed inset-0 z-modal transition-opacity duration-normal data-ending-style:opacity-0 data-starting-style:opacity-0 supports-backdrop-filter:backdrop-blur-sm",
        className
      )}
      {...props}
    />
  )
}

function SheetContent({
  className,
  children,
  side = "right",
  showCloseButton = true,
  ...props
}: SheetPrimitive.Popup.Props & {
  side?: "top" | "right" | "bottom" | "left"
  showCloseButton?: boolean
}) {
  // 宽度默认档按 side 在 JS 里注入纯类（w-3/4 sm:max-w-sm），不能写成
  // data-[side=right]:sm:max-w-sm 之类的双变体链——tailwind-merge 不去重
  // 变体链不同的类，属性选择器特异性 (0,2,0) 会反杀消费方的 sm:max-w-*xl 覆盖。
  const isHorizontal = side === "left" || side === "right"
  const direction = useDirection()
  // side 是物理方向，而边框必须落在「面板内侧」：LTR 左面板的内侧是右（border-e），
  // RTL 左面板的内侧是右（border-s）。逻辑属性不能只写静态一条，否则 RTL 下描边跑到外缘。
  const horizontalBorder =
    side === "left"
      ? direction === "rtl"
        ? "border-s"
        : "border-e"
      : direction === "rtl"
        ? "border-e"
        : "border-s"
  const { t } = useTranslation()
  return (
    <SheetPortal>
      <SheetOverlay />
      <SheetPrimitive.Popup
        data-slot="sheet-content"
        data-side={side}
        className={cn(
          "fixed z-modal flex flex-col gap-4 overflow-y-auto overscroll-contain bg-popover bg-clip-padding text-sm text-popover-foreground shadow-xs transition duration-normal ease-in-out data-ending-style:opacity-0 data-starting-style:opacity-0 data-[side=bottom]:inset-x-0 data-[side=bottom]:bottom-0 data-[side=bottom]:max-h-[85vh] data-[side=bottom]:border-t data-[side=bottom]:data-ending-style:translate-y-10 data-[side=bottom]:data-starting-style:translate-y-10 data-[side=left]:inset-y-0 data-[side=left]:left-0 data-[side=left]:h-full data-[side=left]:data-ending-style:-translate-x-10 data-[side=left]:data-starting-style:-translate-x-10 data-[side=right]:inset-y-0 data-[side=right]:right-0 data-[side=right]:h-full data-[side=right]:data-ending-style:translate-x-10 data-[side=right]:data-starting-style:translate-x-10 data-[side=top]:inset-x-0 data-[side=top]:top-0 data-[side=top]:max-h-[85vh] data-[side=top]:border-b data-[side=top]:data-ending-style:-translate-y-10 data-[side=top]:data-starting-style:-translate-y-10",
          isHorizontal && "w-3/4 sm:max-w-sm",
          isHorizontal && horizontalBorder,
          className
        )}
        {...props}
      >
        {children}
        {showCloseButton && (
          <SheetPrimitive.Close
            data-slot="sheet-close"
            render={
              <IconButton
                variant="ghost"
                icon={<XIcon className="size-4" />}
                label={t('common.close')}
                className="absolute top-4 end-4"
              />
            }
          />
        )}
      </SheetPrimitive.Popup>
    </SheetPortal>
  )
}

function SheetHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-header"
      className={cn("flex flex-col gap-1.5 p-4 pe-12", className)}
      {...props}
    />
  )
}

function SheetFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-footer"
      className={cn("mt-auto flex flex-col items-end gap-2 p-4", className)}
      {...props}
    />
  )
}

function SheetTitle({ className, ...props }: SheetPrimitive.Title.Props) {
  return (
    <SheetPrimitive.Title
      data-slot="sheet-title"
      // vendored 改造：原包内 font-heading/text-heading-4 token 主仓无定义（会静默不生成
      // CSS），换等价主仓档（16px 加粗 ≈ 旧 heading-4 观感）
      className={cn(
        "text-lg font-semibold text-foreground",
        className
      )}
      {...props}
    />
  )
}

function SheetDescription({
  className,
  ...props
}: SheetPrimitive.Description.Props) {
  return (
    <SheetPrimitive.Description
      data-slot="sheet-description"
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  )
}

export {
  Sheet,
  SheetTrigger,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetFooter,
  SheetTitle,
  SheetDescription,
}
