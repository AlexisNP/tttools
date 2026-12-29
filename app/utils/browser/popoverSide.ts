export type PopoverSide = "top" | "right" | "bottom" | "left"

interface Box {
  top: number
  right: number
  bottom: number
  left: number
}

/**
 * Side to open a popover on, next to its trigger: left (or right) when the popover fits there,
 * otherwise above or below, whichever has more room. reka-ui only flips to the opposite side,
 * so a popover too wide for both sides would otherwise be cut off by the screen.
 *
 * `needed` is the room the popover takes beside the trigger: its width, offset and padding.
 */
export function popoverSide(
  trigger: Box,
  viewport: { width: number; height: number; left?: number },
  needed: number,
  preferred: "left" | "right" = "left"
): PopoverSide {
  const room = { left: trigger.left - (viewport.left ?? 0), right: viewport.width - trigger.right }
  const sides = preferred === "left" ? (["left", "right"] as const) : (["right", "left"] as const)

  const fitting = sides.find((side) => room[side] >= needed)
  if (fitting) return fitting

  return viewport.height - trigger.bottom >= trigger.top ? "bottom" : "top"
}

/** Same, measured from a trigger element in the current window */
export function popoverSideOf(
  trigger: Element | null | undefined,
  needed: number,
  preferred: "left" | "right" = "left",
  left = 0
): PopoverSide {
  if (!trigger) return preferred
  return popoverSide(
    trigger.getBoundingClientRect(),
    { width: window.innerWidth, height: window.innerHeight, left },
    needed,
    preferred
  )
}
