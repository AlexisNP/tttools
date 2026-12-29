import { moonPhases } from "@@/models/Moon"

/**
 * Path of the lit part of a moon drawn as a circle of radius `r` centred on (`cx`, `cy`), for
 * a phase from `moonPhases` (0: new moon, 4: full moon), as moon emoji draw them: lit on the
 * right while waxing, on the left while waning. Empty for a new moon.
 *
 * The lit part is half the circle's edge, closed by the terminator: half an ellipse as tall as
 * the moon, `r·|cos θ|` wide, θ being the phase's angle in the cycle. It bulges towards the lit
 * side for a crescent and away from it for a gibbous moon; quarters have a straight one.
 */
export function moonLitPath(phase: number, r = 9, cx = 10, cy = 10): string {
  const index = ((phase % moonPhases.length) + moonPhases.length) % moonPhases.length
  if (index === 0) return ""

  const top = `${cx} ${cy - r}`
  const bottom = `${cx} ${cy + r}`
  if (index === moonPhases.length / 2) {
    return `M ${top} A ${r} ${r} 0 1 1 ${bottom} A ${r} ${r} 0 1 1 ${top} Z`
  }

  const angle = (2 * Math.PI * index) / moonPhases.length
  const waxing = index < moonPhases.length / 2
  const crescent = Math.cos(angle) > 0
  // Rounded, so quarters get exactly 0 (cos(π/2) is 6e-17)
  const width = Math.round(r * Math.abs(Math.cos(angle)) * 1000) / 1000

  // Sweep 1 goes clockwise on screen: from the top, along the right side
  const edgeSweep = waxing ? 1 : 0
  const terminatorSweep = crescent ? 1 - edgeSweep : edgeSweep
  return `M ${top} A ${r} ${r} 0 0 ${edgeSweep} ${bottom} A ${width} ${r} 0 0 ${terminatorSweep} ${top} Z`
}
