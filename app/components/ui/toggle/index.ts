import { type VariantProps, cva } from "class-variance-authority"
import {
  clickable,
  disabledState,
  focusRing,
  ghostHover,
  onFill,
  outlineHover
} from "@/lib/interactive"

export { default as Toggle } from "@/components/ui/toggle/Toggle.vue"

// Off: ghost (or outline) button. On: solid button.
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
        outline: ["bg-transparent", outlineHover]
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
