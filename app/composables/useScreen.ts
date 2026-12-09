import { breakpointsTailwind, createSharedComposable, useBreakpoints } from "@vueuse/core"

/**
 * Whether the screen is at least as wide as Tailwind's md and lg, for what CSS classes cannot
 * decide: which overlay to mount, which side a popover opens on.
 *
 * One media query per width for the whole page, shared by every component using it. VueUse's
 * `breakpoints.lg` is a getter that creates a new media query, with its listener, each time it
 * is read: read in a template, it added listeners at each render (one per day tile, and more at
 * each resize), kept until the component unmounted.
 *
 * False on the server, like the media queries themselves: render the desktop layout with CSS
 * classes, or wait until mounted, so that hydration matches.
 */
export const useScreen = createSharedComposable(() => {
  const breakpoints = useBreakpoints(breakpointsTailwind)

  return {
    /** From md (768px) */
    isMd: breakpoints.greaterOrEqual("md"),
    /** From lg (1024px) */
    isLg: breakpoints.greaterOrEqual("lg")
  }
})
