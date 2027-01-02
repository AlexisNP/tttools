import type { RPGColor } from "@@/models/Color"
import type { MapItem, MapRelationship } from "@@/models/RelationshipMaps"
import type { RelationshipTarget, TargetEvent } from "@@/models/Relationships"
import { toSourceAndTarget } from "~/utils/character/relationshipMap"

const portrait = (id: number) => `https://picsum.photos/id/${id}/560/700`

function character(
  id: number,
  name: string,
  portraitPath?: string,
  isPrivate = false
): RelationshipTarget {
  return { type: "character", id, shortId: `kit-${id}`, name, portraitPath, isPrivate }
}

const ilse = character(1, "Ilse Marrow", portrait(1027))
const mira = character(2, "Mira Marrow", portrait(64))
const oana = character(3, "Captain Oana", portrait(1005))
const grey = character(4, "The Pale Reeve", portrait(338), true)
const joss = character(5, "Joss the Meek, keeper of the third bridge")
const rebels: RelationshipTarget = {
  type: "category",
  id: 1,
  name: "rebels",
  color: "violet",
  isPrivate: false
}

const calendar = { id: 1, shortId: "kit-tides", name: "Calendar of the Tides" }

function event(
  id: number,
  name: string,
  writtenDate: string,
  target: Partial<RelationshipTarget> = {},
  details: Partial<TargetEvent> = {}
): RelationshipTarget {
  return {
    type: "event",
    id,
    name,
    isPrivate: false,
    ...target,
    event: {
      date: { day: 12, month: 2, year: 1204 },
      writtenDate,
      repeats: false,
      isOrphaned: false,
      calendar,
      ...details
    }
  }
}

export const kitEvents = {
  siege: event(1, "Siege of Port-Cendre", "12 Frost 1204", { color: "red" }),
  pact: event(2, "Pact of the covered market", "28 Frost 1204", {
    color: "violet",
    isPrivate: true
  }),
  feast: event(
    3,
    "Feast of the lamplighters, when every house on the quay leaves a light for those still at sea",
    "3 Mist 210 AL",
    { color: "sky" },
    { repeats: true }
  ),
  wreck: event(
    4,
    "Wreck of the Cormorant",
    "31 Mist 1201",
    { isPrivate: true },
    { isOrphaned: true }
  )
}

export const kitMapItems: MapItem[] = [
  { target: ilse, x: 0, y: 0 },
  { target: mira, x: 420, y: -20 },
  { target: oana, x: 780, y: 60 },
  { target: grey, x: -60, y: 300 },
  { target: joss, x: 240, y: 280 },
  { target: rebels, x: 560, y: 340 },
  { target: kitEvents.siege, x: 800, y: 320 },
  { target: kitEvents.pact, x: 1010, y: 280 },
  { target: kitEvents.feast, x: 160, y: 480 },
  { target: kitEvents.wreck, x: 480, y: 490 }
]

const towards = (
  id: number,
  sourceId: number,
  { type, id: targetId }: RelationshipTarget,
  name: string,
  color: RPGColor | null = null,
  hidden = false
): MapRelationship => ({ id, name, hidden, color, sourceId, target: { type, id: targetId } })

export const kitMapRelationships: MapRelationship[] = [
  towards(1, mira.id, ilse, "big sister", "green"),
  towards(2, ilse.id, mira, "little sister", "green"),
  towards(3, ilse.id, joss, "supplier", "sky"),
  towards(4, ilse.id, joss, "informant", "amber", true),
  towards(5, ilse.id, grey, "mentor"),
  towards(6, mira.id, oana, "rival", "red"),
  towards(7, ilse.id, rebels, "supporter"),
  towards(8, joss.id, rebels, "treasurer", "violet", true),
  towards(9, oana.id, kitEvents.siege, "strategist", "red"),
  towards(10, joss.id, kitEvents.feast, "organiser"),
  towards(11, oana.id, kitEvents.pact, "witness"),
  towards(12, joss.id, kitEvents.wreck, "survivor")
]

const seen = (target: Pick<RelationshipTarget, "type" | "id">) =>
  kitMapItems.some(
    (item) =>
      item.target.type === target.type && item.target.id === target.id && !item.target.isPrivate
  )

export const kitVisitorMapItems = kitMapItems.filter(({ target }) => !target.isPrivate)
export const kitVisitorMapRelationships = kitMapRelationships.filter(
  ({ hidden, target }) => !hidden && seen(target)
)

const crew = [
  "Aldric",
  "Brune",
  "Corentin",
  "Dame Éloïse",
  "Fenn",
  "Hask",
  "Odile",
  "Tobin",
  "Ysolde"
].map((name, index) => character(index + 6, name))

export const kitLargeMapItems: MapItem[] = [
  ...kitMapItems,
  ...crew.map((target, index) => ({
    target,
    x: 1300 + (index % 3) * 300,
    y: Math.floor(index / 3) * 240
  }))
]

export const kitLargeMapRelationships: MapRelationship[] = [
  ...kitMapRelationships,
  towards(13, crew[0]!.id, oana, "cousin", "green"),
  towards(14, crew[1]!.id, crew[0]!, "rival", "red"),
  towards(15, crew[4]!.id, crew[3]!, "valet"),
  towards(16, crew[3]!.id, kitEvents.pact, "messenger"),
  towards(17, crew[8]!.id, crew[7]!, "oldest friend")
]

export function kitLink(
  relationships: MapRelationship[],
  start: RelationshipTarget,
  end: RelationshipTarget
): MapRelationship[] {
  const { source, target } = toSourceAndTarget({ start, end })
  return [...relationships, towards(relationships.length + 1, source.id, target, "new link")]
}
