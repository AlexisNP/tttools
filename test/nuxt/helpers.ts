import type { Window as HappyDOMWindow } from "happy-dom"

/** Resize the happy-dom window; media queries (and VueUse breakpoints) follow */
export function setWindowWidth(width: number) {
  ;(window as unknown as HappyDOMWindow).happyDOM.setWindowSize({ width, height: 900 })
}
