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
        destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
        outline: outlineHover,
        // Delete actions next to outline buttons: same look, red on hover
        "outline-destructive":
          "border border-input hover:bg-destructive hover:border-destructive hover:text-destructive-foreground",
        secondary: secondaryHover,
        ghost: ghostHover,
        link: "text-primary-strong underline-offset-4 hover:underline",
        gradient: "text-foreground dark:text-background bg-linear-to-r from-primary from-10% via-primary via-50% to-accent hover:from-primary/70 hover:via-primary/70 hover:to-primary/70"
      },
      size: {
        default: "h-10 px-4 py-2",
        xs: "h-7 rounded-sm px-2 text-xs",
        sm: "h-9 rounded-md px-3 text-sm",
        lg: "h-11 rounded-md px-8",
        icon: "size-10",
        'icon-sm': "size-9",
        'icon-xs': "size-8"
      }
    },
    defaultVariants: {
      variant: "default",
      size: "default"
    }
  }
)

export type ButtonVariants = VariantProps<typeof buttonVariants>
