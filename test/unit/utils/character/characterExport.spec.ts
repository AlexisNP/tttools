import { describe, expect, it } from "vitest"
import type { Calendar } from "@@/models/CalendarConfig"
import {
  charactersExportSchema,
  importCharactersSchema,
  type CharactersExport
} from "@@/models/CharacterExport"
import { CHARACTERS_MAX, type Character } from "@@/models/Characters"
import type { Relationship, RelationshipTarget } from "@@/models/Relationships"
import {
  matchingCalendar,
  planImport,
  toCharactersExport,
  type ImportOptions,
  type ImportWorld
} from "~/utils/character/characterExport"

const now = new Date("2026-12-31T10:00:00.000Z")
const date = (day: number, month: number, year: number) => ({ day, month, year })

const calendar = (change: Partial<Calendar> = {}): Calendar => ({
  id: 11,
  name: "Comput des marées",
  state: "published",
  today: date(1, 0, 1480),
  events: [],
  categories: [],
  months: [
    { id: 2, name: "Givre", days: 28, position: 1 },
    { id: 1, name: "Brumelune", days: 30, position: 0 }
  ],
  ...change
})

const merchants = { id: 21, name: "Marchands", color: "emerald" as const, hidden: false }
const spies = { id: 22, name: "Espions", color: "red" as const, hidden: false }

const towards = (
  name: string,
  target: Partial<RelationshipTarget> & Pick<RelationshipTarget, "type" | "id">,
  hidden = false,
  color: Relationship["color"] = null
): Relationship => ({
  id: 90,
  name,
  hidden,
  color,
  target: { name: "", isPrivate: false, ...target }
})

const character = (id: number, name: string, change: Partial<Character> = {}): Character => ({
  id,
  shortId: `short-${id}`,
  name,
  hidden: false,
  calendarId: null,
  birth: null,
  death: null,
  categories: [],
  sections: [],
  relationships: [],
  ...change
})

const joss = character(31, "Joss le Doux", {
  pronouns: "il/lui",
  description: "Répare des balances.",
  calendarId: 11,
  birth: date(11, 0, 1420),
  death: date(2, 1, 1482),
  hiddenBirth: true,
  hiddenDeath: false,
  wiki: "https://example.com/joss",
  portraitPath: "31/a.webp",
  categories: [merchants, { ...spies, secret: true }],
  sections: [
    { id: 1, title: "Histoire", content: "<p>Né au port.</p>", hidden: false },
    { id: 2, title: "Secret", content: "", hidden: true }
  ],
  relationships: [
    towards("frère", { type: "character", id: 32 }, false, "sky"),
    towards("rival", { type: "character", id: 99 }),
    towards("blessé", { type: "event", id: 32, name: "Siège" }),
    towards(
      "sympathisant",
      { type: "category", id: 22, name: "Espions", color: "red" },
      true,
      "green"
    )
  ]
})
const mira = character(32, "Mira", {
  hidden: true,
  relationships: [towards("sœur", { type: "character", id: 31 })]
})

const read = (file: CharactersExport) =>
  charactersExportSchema.parse(JSON.parse(JSON.stringify(file)))
const exported = (characters: Character[], calendars = [calendar()], withPrivate = true) =>
  toCharactersExport(characters, { characters, calendars }, { withPrivate, now })

const emptyWorld: ImportWorld = { characters: [], calendars: [], categories: [] }
const plan = (
  file: CharactersExport,
  world: Partial<ImportWorld> = {},
  options: Partial<ImportOptions> = {}
) =>
  planImport(
    read(file),
    { ...emptyWorld, ...world },
    { skipPresent: true, allPrivate: false, ...options }
  )

describe("toCharactersExport", () => {
  it("writes everything, with places instead of ids", () => {
    const file = toCharactersExport(
      [joss, mira],
      { characters: [joss, mira], calendars: [calendar()] },
      {
        withPrivate: true,
        now,
        portraits: new Map([[31, "portraits/1.webp"]])
      }
    )

    expect(file).toEqual({
      format: "leim-tools/characters",
      version: 1,
      exportedAt: "2026-12-31T10:00:00.000Z",
      calendars: [{ name: "Comput des marées", months: ["Brumelune", "Givre"] }],
      categories: [
        { name: "Marchands", color: "emerald", hidden: false },
        { name: "Espions", color: "red", hidden: false }
      ],
      characters: [
        {
          name: "Joss le Doux",
          pronouns: "il/lui",
          description: "Répare des balances.",
          hidden: false,
          calendar: 0,
          birth: date(11, 0, 1420),
          hiddenBirth: true,
          death: date(2, 1, 1482),
          wiki: "https://example.com/joss",
          portrait: "portraits/1.webp",
          categories: [{ category: 0 }, { category: 1, secret: true }],
          sections: [
            { title: "Histoire", content: "<p>Né au port.</p>", hidden: false },
            { title: "Secret", content: "", hidden: true }
          ],
          relationships: [
            { name: "frère", hidden: false, color: "sky", character: 1 },
            { name: "sympathisant", hidden: true, color: "green", category: 1 }
          ]
        },
        {
          name: "Mira",
          hidden: true,
          relationships: [{ name: "sœur", hidden: false, character: 0 }]
        }
      ]
    })
    expect(JSON.stringify(file)).not.toMatch(/"id"|short-|31\/a\.webp/)
  })

  it("writes only the calendars and categories its characters use", () => {
    const undated = character(33, "Sans date", { calendarId: 11 })
    const file = exported([undated], [calendar(), calendar({ id: 12, name: "Autre" })])

    expect(file.calendars).toEqual([])
    expect(file.categories).toEqual([])
    expect(file.characters).toEqual([{ name: "Sans date", hidden: false }])
  })

  it("keeps the year of a date whose month or calendar is gone", () => {
    const lost = character(33, "A", { calendarId: 11, birth: date(3, 7, 1400) })
    const orphan = character(34, "B", { calendarId: 99, birth: date(3, 0, 1400) })
    const file = exported([lost, orphan])

    expect(file.characters.map(({ birth, calendar }) => [birth, calendar])).toEqual([
      [date(1, -1, 1400), 0],
      [date(1, -1, 1400), undefined]
    ])
  })

  it("keeps the years of dates that months moved since put in the wrong order", () => {
    const moved = character(33, "A", {
      calendarId: 11,
      birth: date(3, 1, 1400),
      death: date(3, 0, 1400)
    })
    const file = exported([moved])

    expect(file.characters[0]).toMatchObject({
      birth: date(1, -1, 1400),
      death: date(1, -1, 1400)
    })
    expect(charactersExportSchema.safeParse(file).success).toBe(true)
  })
})

describe("toCharactersExport without private content", () => {
  const secrets = {
    character: "Wxprivatecharacter",
    portrait: "portraits/77.webp",
    hiddenCategory: "Wxhiddencategory",
    inHiddenCategory: "Wxinhiddencategory",
    takenDown: "Wxtakendown",
    secretCategory: "Wxsecretcategory",
    secretPrivateCategory: "Wxsecretprivatecategory",
    targetCategory: "Wxtargetcategory",
    targetCharacter: "Wxtargetcharacter",
    outsideCharacter: "Wxoutsidecharacter",
    hiddenRelationship: "Wxhiddenrelationship",
    sectionTitle: "Wxsectiontitle",
    sectionContent: "Wxsectioncontent",
    birthYear: "717171",
    deathYear: "727272",
    calendar: "Wxcalendar",
    month: "Wxmonth",
    hiddenDatesCalendar: "Wxdatescalendar",
    takenDownCalendar: "Wxdowncalendar"
  }
  const calendars = [
    calendar(),
    calendar({
      id: 12,
      name: secrets.calendar,
      state: "draft",
      months: [{ id: 5, name: secrets.month, days: 30, position: 0 }]
    }),
    calendar({ id: 13, name: secrets.hiddenDatesCalendar }),
    calendar({
      id: 14,
      name: secrets.takenDownCalendar,
      moderation: { hiddenAt: "2026-12-30T00:00:00Z" }
    })
  ]
  const characters = [
    character(41, secrets.character, { hidden: true, portraitPath: "41/a.webp" }),
    character(42, secrets.inHiddenCategory, {
      categories: [{ id: 23, name: secrets.hiddenCategory, hidden: true }]
    }),
    character(43, secrets.takenDown, { moderation: { hiddenAt: "2026-12-30T00:00:00Z" } }),
    character(44, "Publique", {
      calendarId: 13,
      birth: date(1, 0, Number(secrets.birthYear)),
      death: date(1, 0, Number(secrets.deathYear)),
      hiddenBirth: true,
      hiddenDeath: true,
      categories: [
        merchants,
        { id: 24, name: secrets.secretCategory, hidden: false, secret: true },
        { id: 26, name: secrets.secretPrivateCategory, hidden: true, secret: true }
      ],
      sections: [
        { id: 1, title: "Histoire", content: "<p>Connue.</p>", hidden: false },
        { id: 2, title: secrets.sectionTitle, content: secrets.sectionContent, hidden: true }
      ],
      relationships: [
        towards("amie", { type: "character", id: 45 }),
        towards("w1", { type: "character", id: 41, name: secrets.targetCharacter }),
        towards("w2", { type: "character", id: 43, name: secrets.takenDown }),
        towards("w3", { type: "character", id: 99, name: secrets.outsideCharacter }),
        towards("w4", { type: "category", id: 25, name: secrets.targetCategory, isPrivate: true }),
        towards(secrets.hiddenRelationship, { type: "category", id: 21, name: "Marchands" }, true),
        towards("cliente", { type: "category", id: 21, name: "Marchands", color: "emerald" })
      ]
    }),
    character(45, "Amie", { calendarId: 12, birth: date(4, 0, 1400) }),
    character(46, "Voisine", { calendarId: 14, birth: date(4, 0, 1401) }),
    character(47, "Datée", { calendarId: 11, birth: date(4, 0, 1402) })
  ]
  const portraits = new Map([[41, secrets.portrait]])

  it("tells none of the secrets", () => {
    const write = (withPrivate: boolean) =>
      JSON.stringify(
        toCharactersExport(characters, { characters, calendars }, { withPrivate, now, portraits })
      )
    const [full, copy] = [write(true), write(false)]

    for (const [secret, word] of Object.entries(secrets)) {
      expect(copy, secret).not.toContain(word)
      if (!secret.startsWith("target") && secret !== "outsideCharacter") {
        expect(full, secret).toContain(word)
      }
    }
    expect(full).toContain(secrets.targetCategory)
    expect(copy).not.toMatch(/"w\d"|hiddenBirth|hiddenDeath|"hidden":true|secret/)
  })

  it("keeps the rest, pointing at the characters that are left", () => {
    const copy = toCharactersExport(
      characters,
      { characters, calendars },
      { withPrivate: false, now, portraits }
    )

    expect(copy.calendars.map(({ name }) => name)).toEqual(["Comput des marées"])
    expect(copy.categories).toEqual([{ name: "Marchands", color: "emerald", hidden: false }])
    expect(copy.characters).toEqual([
      {
        name: "Publique",
        hidden: false,
        categories: [{ category: 0 }],
        sections: [{ title: "Histoire", content: "<p>Connue.</p>", hidden: false }],
        relationships: [
          { name: "amie", hidden: false, character: 1 },
          { name: "cliente", hidden: false, category: 0 }
        ]
      },
      { name: "Amie", hidden: false, birth: date(1, -1, 1400) },
      { name: "Voisine", hidden: false, birth: date(1, -1, 1401) },
      { name: "Datée", hidden: false, calendar: 0, birth: date(4, 0, 1402) }
    ])
    expect(charactersExportSchema.safeParse(copy).success).toBe(true)
  })

  it("names no category that visitors do not see, whoever is exported", () => {
    const spy = character(51, "Espionne", { categories: [{ ...spies, secret: true }] })
    const boss = character(52, "Chef", { hidden: true, categories: [spies] })
    const banned = character(53, "Retiré", {
      categories: [spies],
      moderation: { hiddenAt: "2026-12-30T00:00:00Z" }
    })
    const friend = character(54, "Ami", {
      relationships: [
        towards("informateur", { type: "category", id: 22, name: "Espions", color: "red" })
      ]
    })
    const copyOf = (others: Character[]) =>
      toCharactersExport(
        [friend],
        { characters: [friend, ...others], calendars: [] },
        { withPrivate: false, now }
      )

    expect(JSON.stringify(copyOf([spy, boss, banned]))).not.toMatch(/Espions|informateur/)
    expect(copyOf([spy, character(55, "Connu", { categories: [spies] })]).categories).toEqual([
      { name: "Espions", color: "red", hidden: false }
    ])
    expect(copyOf([]).categories).toHaveLength(1)
  })

  it("leaves nobody when they are all private", () => {
    expect(exported([mira], [], false).characters).toEqual([])
  })
})

describe("matchingCalendar", () => {
  const tides = { name: "Comput des marées", months: ["Brumelune", "Givre"] }

  it("takes a calendar with the same months in the same order, whatever its name", () => {
    expect(matchingCalendar(tides, [calendar({ name: "Renommé" })])?.id).toBe(11)
    expect(matchingCalendar({ ...tides, months: ["Givre", "Brumelune"] }, [calendar()])).toBe(
      undefined
    )
    expect(matchingCalendar({ ...tides, months: [...tides.months, "Vent"] }, [calendar()])).toBe(
      undefined
    )
  })

  it("prefers the same name, then the main calendar, then the oldest", () => {
    const [old, main, same] = [
      calendar({ id: 1, name: "Vieux" }),
      calendar({ id: 2, name: "Principal", isMain: true }),
      calendar({ id: 3 })
    ]
    expect(matchingCalendar(tides, [old, main, same])?.id).toBe(3)
    expect(matchingCalendar(tides, [old, main])?.id).toBe(2)
    expect(matchingCalendar(tides, [calendar({ id: 5, name: "Autre" }), old])?.id).toBe(1)
  })
})

describe("planImport", () => {
  const world = { calendars: [calendar({ id: 71 })] }

  it("gives back every field, as the API takes them", () => {
    const file = toCharactersExport(
      [joss, mira],
      { characters: [joss, mira], calendars: [calendar()] },
      {
        withPrivate: true,
        now,
        portraits: new Map([[31, "portraits/1.webp"]])
      }
    )
    const { body, portraits, summary } = plan(file, world)

    expect(importCharactersSchema.parse(body)).toEqual(body)
    expect(body).toEqual({
      categories: [
        { name: "Marchands", color: "emerald", hidden: false },
        { name: "Espions", color: "red", hidden: false }
      ],
      characters: [
        {
          name: "Joss le Doux",
          pronouns: "il/lui",
          description: "Répare des balances.",
          hidden: false,
          calendarId: 71,
          birth: date(11, 0, 1420),
          death: date(2, 1, 1482),
          hiddenBirth: true,
          hiddenDeath: false,
          wiki: "https://example.com/joss",
          categories: [
            { category: 0, secret: false },
            { category: 1, secret: true }
          ],
          sections: [
            { title: "Histoire", content: "<p>Né au port.</p>", hidden: false },
            { title: "Secret", content: "", hidden: true }
          ],
          relationships: [
            { name: "frère", hidden: false, color: "sky", character: 1 },
            { name: "sympathisant", hidden: true, color: "green", category: 1 }
          ]
        },
        expect.objectContaining({
          name: "Mira",
          hidden: true,
          relationships: [{ name: "sœur", hidden: false, character: 0 }]
        })
      ]
    })
    expect(portraits).toEqual(["portraits/1.webp", null])
    expect(summary).toEqual({
      count: 2,
      portraits: 1,
      public: 1,
      private: 1,
      newCategories: ["Marchands", "Espions"],
      calendars: ["Comput des marées"],
      yearsOnly: { count: 0, calendars: [] },
      present: 0,
      isWorldFull: false
    })
  })

  it("leaves out those already here, and links the others to them", () => {
    const present = {
      characters: [
        { id: 84, name: "MIRA " },
        { id: 82, name: "Mira" }
      ]
    }
    const { body, portraits, summary } = plan(exported([mira, joss]), present)

    expect(body.characters.map(({ name }) => name)).toEqual(["Joss le Doux"])
    expect(body.characters[0]!.relationships[0]).toEqual({
      name: "frère",
      hidden: false,
      color: "sky",
      characterId: 82
    })
    expect(portraits).toEqual([null])
    expect(summary).toMatchObject({ count: 1, present: 1 })

    const all = plan(exported([mira, joss]), present, { skipPresent: false })
    expect(all.body.characters[1]!.relationships[0]).toMatchObject({ character: 0 })
    expect(all.summary).toMatchObject({ count: 2, present: 1 })
  })

  it("creates no category that only a character left out uses", () => {
    const { body, summary } = plan(exported([joss, mira]), {
      characters: [{ id: 81, name: joss.name }]
    })
    expect(body.categories).toEqual([])
    expect(summary.newCategories).toEqual([])
  })

  it("imports two characters of the same name in the file", () => {
    const twins = [character(1, "Jumeau"), character(2, "Jumeau")]
    expect(plan(exported(twins)).summary).toMatchObject({ count: 2, present: 0 })
  })

  it("has nothing to import when everyone is here", () => {
    const { body, summary } = plan(exported([mira]), { characters: [{ id: 82, name: "Mira" }] })
    expect(body.characters).toEqual([])
    expect(summary).toMatchObject({ count: 0, present: 1 })
  })

  it("keeps only the years without the calendar, and names it", () => {
    const { body, summary } = plan(exported([joss, mira]))

    expect(body.characters[0]).toMatchObject({
      calendarId: null,
      birth: date(1, -1, 1420),
      death: date(1, -1, 1482),
      hiddenBirth: true
    })
    expect(summary).toMatchObject({
      calendars: [],
      yearsOnly: { count: 1, calendars: ["Comput des marées"] }
    })
  })

  it("keeps the year of a day the calendar does not have", () => {
    const short = calendar({
      id: 71,
      months: [
        { id: 1, name: "Brumelune", days: 10, position: 0 },
        { id: 2, name: "Givre", days: 28, position: 1 }
      ]
    })
    const { body, summary } = plan(exported([joss]), { calendars: [short] })

    expect(body.characters[0]).toMatchObject({
      calendarId: 71,
      birth: date(1, -1, 1420),
      death: date(2, 1, 1482)
    })
    expect(summary).toMatchObject({
      calendars: ["Comput des marées"],
      yearsOnly: { count: 1, calendars: [] }
    })
  })

  it("says nothing of dates that were years already", () => {
    const old = character(33, "Ancien", { calendarId: 11, birth: date(1, -1, 1400) })
    const { summary } = plan(exported([old]))
    expect(summary).toMatchObject({ calendars: [], yearsOnly: { count: 0, calendars: [] } })
  })

  it("counts who visitors will see with the world's own categories", () => {
    const trader = character(33, "Marchande", { categories: [merchants] })
    const count = (hidden: boolean) =>
      plan(exported([trader]), { categories: [{ id: 5, name: " marchands", hidden }] }).summary

    expect(count(true)).toMatchObject({ public: 0, private: 1, newCategories: [] })
    expect(count(false)).toMatchObject({ public: 1, private: 0, newCategories: [] })

    const traitors = { id: 23, name: "Traîtres", hidden: true }
    const inTraitors = (id: number, extra: object = {}) =>
      character(id, `Traître ${id}`, { categories: [{ ...traitors, ...extra }] })
    expect(
      plan(exported([inTraitors(34), inTraitors(35, { secret: true })])).summary
    ).toMatchObject({ public: 1, private: 1 })
  })

  it("imports everyone as private when asked", () => {
    const { body, summary } = plan(exported([joss, mira]), {}, { allPrivate: true })
    expect(body.characters.map(({ hidden }) => hidden)).toEqual([true, true])
    expect(summary).toMatchObject({ public: 0, private: 2 })
  })

  it("says when the world has no room left", () => {
    const characters = Array.from({ length: CHARACTERS_MAX - 1 }, (_, index) => ({
      id: index + 1,
      name: `Habitant ${index}`
    }))
    expect(plan(exported([joss]), { characters }).summary.isWorldFull).toBe(false)
    expect(plan(exported([joss, mira]), { characters }).summary.isWorldFull).toBe(true)
  })
})
