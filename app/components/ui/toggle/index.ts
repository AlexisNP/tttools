import { type VariantProps, cva } from "class-variance-authority"
import { clickable, disabledState, focusRing, ghostHover, onFill } from "@/lib/interactive"

// Off: ghost button. On: ink. The outline variant only exists in a ToggleGroup, which draws
// the strip's border around its items.
export const toggleVariants = cva(
  [
    "inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors",
    clickable,
    focusRing,
    disabledState,
    ghostHover,
    onFill
  ],
  {
    variants: {
      variant: {
        default: "bg-transparent",
        outline: "bg-transparent rounded-sm"
      },
      size: {
        default: "h-10 px-3",
        sm: "h-9 px-2.5",
        lg: "h-11 px-5"
      }
    },
    defaultVariants: {
      variant: "default",
      size: "default"
    }
  }
)

export type ToggleVariants = VariantProps<typeof toggleVariants>
