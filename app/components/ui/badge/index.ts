import { type VariantProps, cva } from "class-variance-authority"

export { default as Badge } from "@/components/ui/badge/Badge.vue"

// Badges are labels, not controls: no hover, focus or pointer styles,
// so they are never mistaken for buttons
export const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
  {
    variants: {
      variant: {
        default: "border-transparent bg-primary text-primary-foreground",
        secondary: "border-transparent bg-secondary text-secondary-foreground",
        destructive: "border-destructive text-destructive",
        outline: "border-border text-foreground",
        warning: "border-transparent bg-warning-muted text-warning-foreground"
      }
    },
    defaultVariants: {
      variant: "default"
    }
  }
)

export type BadgeVariants = VariantProps<typeof badgeVariants>
