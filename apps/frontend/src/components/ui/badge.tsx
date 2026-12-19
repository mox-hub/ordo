import { mergeProps } from "@base-ui/react/merge-props"
import { useRender } from "@base-ui/react/use-render"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

const badgeVariants = cva(
  "group/badge inline-flex h-5 w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-4xl border border-transparent px-2 py-0.5 text-xs font-medium whitespace-nowrap transition-all focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&>svg]:pointer-events-none [&>svg]:size-3!",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground [a]:hover:bg-primary/80",
        secondary:
          "bg-secondary text-secondary-foreground [a]:hover:bg-secondary/80",
        destructive:
          "bg-destructive/10 text-destructive focus-visible:ring-destructive/20 dark:bg-destructive/20 dark:focus-visible:ring-destructive/40 [a]:hover:bg-destructive/20",
        outline:
          "border-border text-foreground [a]:hover:bg-muted [a]:hover:text-muted-foreground",
        ghost:
          "hover:bg-muted hover:text-muted-foreground dark:hover:bg-muted/50",
        link: "text-primary underline-offset-4 hover:underline",
      },
      /**
       * 语义色调（Phase 1/2 收敛）：Linear 极简风——低饱和半透明底 + 1px 微对比细边框 +
       * 高可读文字，统一取代业务页面里零散的 accent 色系 bg/text/border 覆写。
       * 传入 tone 时覆盖 variant 的默认底色/文字色（cva 中 tone 定义在 variant 之后）。
       */
      tone: {
        neutral: "border-border bg-muted text-muted-foreground",
        info: "border-accent-blue/30 bg-accent-blue/10 text-accent-blue",
        success: "border-accent-green/30 bg-accent-green/10 text-accent-green",
        warning: "border-accent-yellow/35 bg-accent-yellow/10 text-accent-yellow",
        error: "border-accent-red/30 bg-accent-red/10 text-accent-red",
        purple: "border-accent-purple/30 bg-accent-purple/10 text-accent-purple",
        orange: "border-accent-orange/30 bg-accent-orange/10 text-accent-orange",
        brand: "border-brand-linear/30 bg-brand-linear/10 text-brand-linear-light",
      },
      /** 尺寸档：xs=16px / sm=20px(小字) / default=20px / md=24px / lg=28px */
      size: {
        xs: "h-4 px-1.5 text-10",
        sm: "h-5 px-2 text-10",
        default: "h-5 px-2 text-xs",
        md: "h-6 px-2.5 text-xs",
        lg: "h-7 px-3 text-sm",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Badge({
  className,
  variant = "default",
  tone,
  size = "default",
  render,
  ...props
}: useRender.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return useRender({
    defaultTagName: "span",
    props: mergeProps<"span">(
      {
        className: cn(badgeVariants({ variant, tone, size }), className),
      },
      props
    ),
    render,
    state: {
      slot: "badge",
      variant,
      tone,
      size,
    },
  })
}

export { Badge, badgeVariants }
