import type { ToastRootProps } from "reka-ui"
import type { HTMLAttributes } from "vue"

import { type VariantProps, cva } from "class-variance-authority"

export { default as Toaster } from "@/components/ui/toast/Toaster.vue"
export { default as Toast } from "@/components/ui/toast/Toast.vue"
export { default as ToastViewport } from "@/components/ui/toast/ToastViewport.vue"
export { default as ToastAction } from "@/components/ui/toast/ToastAction.vue"
export { default as ToastClose } from "@/components/ui/toast/ToastClose.vue"
export { default as ToastTitle } from "@/components/ui/toast/ToastTitle.vue"
export { default as ToastDescription } from "@/components/ui/toast/ToastDescription.vue"
export { default as ToastProvider } from "@/components/ui/toast/ToastProvider.vue"
export { toast, useToast } from "./use-toast"

export const toastVariants = cva(
  "group pointer-events-auto relative flex w-full items-center justify-between space-x-4 overflow-hidden rounded-lg border p-4 pr-6 shadow-overlay transition-all duration-120 data-[swipe=cancel]:translate-x-0 data-[swipe=end]:translate-x-(--reka-toast-swipe-end-x) data-[swipe=move]:translate-x-(--reka-toast-swipe-move-x) data-[swipe=move]:transition-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[swipe=end]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0 data-[state=open]:slide-in-from-top-2 sm:data-[state=open]:slide-in-from-bottom-2",
  {
    variants: {
      variant: {
        default: "border-popover-border bg-popover text-popover-foreground",
        // Brick words on the sheet: a filled brick toast would shout over the page
        destructive: "destructive group border-destructive bg-popover text-destructive",
        success: "success group border-success bg-success-muted text-success-foreground",
        warning: "warning group border-warning bg-warning-muted text-warning-foreground"
      }
    },
    defaultVariants: {
      variant: "default"
    }
  }
)

type ToastVariants = VariantProps<typeof toastVariants>

export interface ToastProps extends ToastRootProps {
  class?: HTMLAttributes["class"]
  variant?: ToastVariants["variant"]
  onOpenChange?: (value: boolean) => void
}
