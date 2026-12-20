import { type VariantProps, cva } from "class-variance-authority"
import {
  clickable,
  disabledState,
  focusRing,
  ghostHover,
  outlineHover,
  secondaryHover,
  solidHover
} from "@/lib/interactive"

export { default as Button } from "@/components/ui/button/Button.vue"

export const buttonVariants = cva(
  [
    "inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-md text-sm font-medium transition-colors",
    clickable,
    focusRing,
    disabledState
  ],
  {
    variants: {
      variant: {
        default: solidHover,
        // Brick outline that fills on hover: a delete is never the loudest thing at rest
        destructive:
          "border border-destructive text-destructive hover:bg-destructive hover:text-destructive-foreground active:bg-destructive-pressed active:text-destructive-foreground",
        outline: outlineHover,
        secondary: secondaryHover,
        ghost: ghostHover,
        link: "text-primary-strong underline underline-offset-4 hover:text-foreground"
      },
      size: {
        default: "h-10 px-4 py-2",
        xs: "h-7 rounded-sm px-2 text-xs",
        sm: "h-9 rounded-md px-3 text-sm",
        lg: "h-11 rounded-md px-8",
        icon: "size-10",
        "icon-sm": "size-9",
        "icon-xs": "size-7"
      }
    },
    defaultVariants: {
      variant: "default",
      size: "default"
    }
  }
)

export type ButtonVariants = VariantProps<typeof buttonVariants>
