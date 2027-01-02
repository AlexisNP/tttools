import { h, render, type Component } from "vue"
import { PhCalendarBlank, PhEyeClosed, PhRepeat, PhUser, PhWarning } from "@phosphor-icons/vue"
import { rpgColors, type RPGColor } from "@@/models/Color"
import type { MapItem, MapRelationship } from "@@/models/RelationshipMaps"
import { severalAtOnce } from "~/utils/browser/severalAtOnce"
import {
  imageScale,
  layMap,
  MAP_FONTS,
  MAP_SIZES,
  type Frame,
  type LaidArrow,
  type LaidItem,
  type LaidName,
  type MapFont,
  type MapLayout,
  type MeasureText
} from "~/utils/character/mapLayout"
import { targetName } from "~/utils/character/relationshipForm"
import { arrowWidth } from "~/utils/character/relationshipMap"
import type { Point } from "~/utils/character/relationshipPath"
import { tryCatch } from "~/utils/errors/tryCatch"

const PICTURE_PIXELS = MAP_SIZES.picture * MAP_SIZES.maxScale
const PICTURES_AT_ONCE = 6
const ARROW_HEAD = { length: 6.75, half: 5.4 }
const RADIUS = 4

export type MapTheme = "light" | "dark"

interface Pigment {
  ink: string
  tint: string
}

interface Palette {
  paper: string
  ink: string
  faded: string
  muted: string
  border: string
  edge: string
  pigments: Record<RPGColor | "none", Pigment>
}

function readPalette(theme: MapTheme): Palette {
  const sample = document.createElement("div")
  sample.className = theme
  sample.hidden = true
  document.body.append(sample)
  const style = getComputedStyle(sample)
  const read = (name: string) => style.getPropertyValue(name).trim()
  const palette = {
    paper: read("--background"),
    ink: read("--foreground"),
    faded: read("--muted-foreground"),
    muted: read("--muted"),
    border: read("--border"),
    edge: read("--input"),
    pigments: Object.fromEntries(
      [...rpgColors, "none" as const].map((color) => [
        color,
        { ink: read(`--event-${color}-foreground`), tint: read(`--event-${color}-background`) }
      ])
    ) as Palette["pigments"]
  }
  sample.remove()
  return palette
}

function iconPath(icon: Component): Path2D {
  const host = document.createElement("div")
  render(h(icon), host)
  const path = new Path2D(host.querySelector("path")!.getAttribute("d")!)
  render(null, host)
  return path
}

export type MapPictures = Map<string, HTMLCanvasElement | null>

async function readPicture(url: string): Promise<HTMLCanvasElement> {
  const response = await fetch(url)
  if (!response.ok) throw new Error("The portrait could not be read")
  const image = await createImageBitmap(await response.blob())
  const side = Math.min(image.width, image.height)
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = PICTURE_PIXELS
  const context = canvas.getContext("2d")!
  context.imageSmoothingQuality = "high"
  context.drawImage(
    image,
    (image.width - side) / 2,
    0,
    side,
    side,
    0,
    0,
    PICTURE_PIXELS,
    PICTURE_PIXELS
  )
  image.close()
  return canvas
}

async function readPictures(urls: string[], pictures: MapPictures) {
  const missing = [...new Set(urls)].filter((url) => !pictures.has(url))
  await severalAtOnce(missing, PICTURES_AT_ONCE, async (url) => {
    const { data } = await tryCatch(readPicture(url))
    pictures.set(url, data)
  })
}

async function loadFonts(texts: Record<MapFont, string>) {
  await Promise.all(
    (Object.keys(MAP_FONTS) as MapFont[]).map((name) =>
      tryCatch(document.fonts.load(MAP_FONTS[name].font, texts[name] || " "))
    )
  )
}

export interface MapImageOptions {
  name: string
  world: string
  items: MapItem[]
  relationships: MapRelationship[]
  theme: MapTheme
  pictures: MapPictures
  portraitUrl: (path: string | null | undefined) => string | null | undefined
}

export interface MapImage {
  blob: Blob
  scale: number
}

export async function makeMapImage({
  theme,
  pictures,
  portraitUrl,
  ...map
}: MapImageOptions): Promise<MapImage> {
  const urlOf = ({ target }: Pick<MapItem, "target">) => portraitUrl(target.portraitPath)
  await Promise.all([
    readPictures(
      map.items.flatMap((item) => urlOf(item) ?? []),
      pictures
    ),
    loadFonts({
      title: map.name,
      world: map.world,
      name: `${map.items.map(({ target }) => targetName(target)).join("")}…`,
      date: map.items.map(({ target }) => target.event?.writtenDate ?? "").join(""),
      arrow: map.relationships.map(({ name }) => name).join("")
    })
  ])

  const canvas = document.createElement("canvas")
  const context = canvas.getContext("2d")!
  const measure: MeasureText = (text, font) => {
    context.font = MAP_FONTS[font].font
    return context.measureText(text).width
  }
  const layout = layMap(map, measure)
  const scale = imageScale(layout.width, layout.height)
  canvas.width = Math.max(1, Math.floor(layout.width * scale))
  canvas.height = Math.max(1, Math.floor(layout.height * scale))
  context.scale(scale, scale)
  drawMap(context, layout, readPalette(theme), theme, (item) => {
    const url = urlOf(item)
    return url ? pictures.get(url) : null
  })

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"))
  canvas.width = canvas.height = 0
  if (!blob) throw new Error("The image could not be made")
  return { blob, scale }
}

function drawMap(
  context: CanvasRenderingContext2D,
  layout: MapLayout,
  palette: Palette,
  theme: MapTheme,
  pictureOf: (item: LaidItem) => HTMLCanvasElement | null | undefined
) {
  const icons = {
    eye: iconPath(PhEyeClosed),
    user: iconPath(PhUser),
    repeat: iconPath(PhRepeat),
    warning: iconPath(PhWarning),
    calendar: iconPath(PhCalendarBlank)
  }

  function drawIcon(name: keyof typeof icons, x: number, y: number, size: number = MAP_SIZES.icon) {
    context.save()
    context.translate(x, y)
    context.scale(size / 256, size / 256)
    context.fill(icons[name])
    context.restore()
  }

  function shape({ x, y, width, height }: Frame, radius: number) {
    context.beginPath()
    context.roundRect(x, y, width, height, radius)
  }

  function border(frame: Frame, radius: number, color: string, dash: number[] = []) {
    const { x, y, width, height } = frame
    shape({ x: x + 0.5, y: y + 0.5, width: width - 1, height: height - 1 }, radius)
    context.strokeStyle = color
    context.lineWidth = 1
    context.setLineDash(dash)
    context.stroke()
    context.setLineDash([])
  }

  function write(
    lines: string[],
    name: MapFont,
    { x, y }: Point,
    { middle, hasEye = false }: { middle?: number; hasEye?: boolean } = {}
  ) {
    const { font, line: lineHeight } = MAP_FONTS[name]
    context.font = font
    const { fontBoundingBoxAscent: ascent, fontBoundingBoxDescent: descent } =
      context.measureText("x")
    lines.forEach((line, index) => {
      const top = y + index * lineHeight
      const eye = hasEye && index === 0 ? MAP_SIZES.eye : 0
      const left = middle === undefined ? x : middle - (context.measureText(line).width + eye) / 2
      if (eye) drawIcon("eye", left, top + (lineHeight - MAP_SIZES.icon) / 2)
      context.fillText(line, left + eye, top + (lineHeight + ascent - descent) / 2)
    })
  }

  function drawArrow({ arrow, path, end, angle }: LaidArrow) {
    const color = arrow.color ? palette.pigments[arrow.color].ink : palette.ink
    context.strokeStyle = context.fillStyle = color
    context.lineWidth = arrowWidth(arrow)
    context.setLineDash(arrow.isHidden ? [5, 5] : [])
    context.stroke(new Path2D(path))
    context.setLineDash([])

    context.save()
    context.translate(end.x, end.y)
    context.rotate(angle)
    context.beginPath()
    context.moveTo(0, 0)
    context.lineTo(-ARROW_HEAD.length, -ARROW_HEAD.half)
    context.lineTo(-ARROW_HEAD.length, ARROW_HEAD.half)
    context.closePath()
    context.lineJoin = "round"
    context.lineWidth = 1.35
    context.stroke()
    context.fill()
    context.restore()
  }

  function drawName(name: LaidName) {
    const pigment = name.color && palette.pigments[name.color]
    context.fillStyle = pigment?.tint ?? palette.paper
    shape(name, pigment ? RADIUS : 0)
    context.fill()
    context.fillStyle = pigment?.ink ?? palette.ink
    write(name.lines, "arrow", name, { middle: name.x + name.width / 2, hasEye: name.hasEye })
  }

  function drawCharacter(item: LaidItem) {
    const middle = item.x + item.width / 2
    const frame = {
      x: middle - MAP_SIZES.picture / 2,
      y: item.y + item.inset.y,
      width: MAP_SIZES.picture,
      height: MAP_SIZES.picture
    }
    context.fillStyle = palette.muted
    shape(frame, RADIUS)
    context.fill()
    const picture = pictureOf(item)
    if (picture) {
      context.save()
      shape(frame, RADIUS)
      context.clip()
      context.drawImage(picture, frame.x, frame.y, MAP_SIZES.picture, MAP_SIZES.picture)
      context.restore()
    } else {
      const size = (MAP_SIZES.picture * 3) / 8
      context.fillStyle = palette.faded
      drawIcon("user", middle - size / 2, frame.y + (MAP_SIZES.picture - size) / 2, size)
    }
    border(frame, RADIUS, palette.border)
    context.fillStyle = palette.ink
    const y = frame.y + MAP_SIZES.picture + MAP_SIZES.pictureGap
    write(item.lines, "name", { x: item.x, y }, { middle, hasEye: item.hasEye })
  }

  function drawCategory(item: LaidItem) {
    const { ink, tint } = palette.pigments[item.target.color ?? "none"]
    context.fillStyle = tint
    shape(item, RADIUS)
    context.fill()
    border(item, RADIUS, ink)
    context.fillStyle = ink
    const y = item.y + item.inset.y
    const middle = item.x + item.width / 2
    write(item.lines, "name", { x: item.x, y }, { middle, hasEye: item.hasEye })
  }

  function drawEvent(item: LaidItem) {
    const { color, event } = item.target
    const { ink, tint } = palette.pigments[color ?? "none"]
    const text = item.hasEye && color === "white" && theme === "dark" ? tint : ink
    context.fillStyle = item.hasEye ? palette.paper : tint
    shape(item, RADIUS)
    context.fill()
    if (item.hasEye) border(item, RADIUS, text, [3, 2])
    else if (color === "white") border(item, RADIUS, palette.edge)

    const x = item.x + item.inset.x
    const y = item.y + item.inset.y
    context.fillStyle = text
    write(item.lines, "name", { x, y }, { hasEye: item.hasEye })
    const dateTop = y + item.lines.length * MAP_FONTS.name.line + MAP_SIZES.eventGap
    const iconTop = dateTop + (MAP_FONTS.date.line - MAP_SIZES.icon) / 2
    drawIcon(event!.isOrphaned ? "warning" : "calendar", x, iconTop)
    write(item.dateLines, "date", { x: x + MAP_SIZES.dateIcon, y: dateTop })
    if (event!.repeats) {
      context.font = MAP_FONTS.date.font
      const width = Math.max(...item.dateLines.map((line) => context.measureText(line).width))
      drawIcon(
        "repeat",
        x + MAP_SIZES.dateIcon + width + MAP_SIZES.dateIcon - MAP_SIZES.icon,
        iconTop
      )
    }
  }

  const { width, height, origin, title, world, items, arrows } = layout
  context.textAlign = "left"
  context.textBaseline = "alphabetic"
  context.fillStyle = palette.paper
  context.fillRect(0, 0, width, height)
  context.fillStyle = palette.ink
  write(title, "title", { x: MAP_SIZES.padding, y: MAP_SIZES.padding })
  context.fillStyle = palette.faded
  write(world, "world", {
    x: MAP_SIZES.padding,
    y: MAP_SIZES.padding + title.length * MAP_FONTS.title.line
  })

  context.translate(origin.x, origin.y)
  arrows.forEach(drawArrow)
  arrows.forEach(({ names }) => names.forEach(drawName))
  for (const item of items) {
    if (item.target.type === "character") drawCharacter(item)
    else if (item.target.type === "category") drawCategory(item)
    else drawEvent(item)
  }
}
