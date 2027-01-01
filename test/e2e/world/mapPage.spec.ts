import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { fetch, setup } from "@nuxt/test-utils/e2e"
import {
  createCalendar,
  createCharacter,
  createCharacterCategory,
  createEvent,
  createRelationship,
  createRelationshipMap,
  createUser,
  createWorld,
  deleteUser,
  type TestUser
} from "../helpers/supabase"

describe("a map's public page, as the server writes it", async () => {
  await setup({ host: inject("e2eHost") })

  let gm: TestUser
  let draftMap: { short_id: string }
  let privateMap: { short_id: string }
  let map: { id: number; short_id: string }
  let ilse: { id: number; short_id: string }

  beforeAll(async () => {
    gm = await createUser("Map GM")
    const [world, draft] = await Promise.all([createWorld(gm), createWorld(gm, "draft")])
    const [mira, reeve, rebels] = await Promise.all([
      createCharacter(world.id, "Mira Marrow"),
      createCharacter(world.id, "Pale Reeve", { hidden: true }),
      createCharacterCategory(world.id, "rebels")
    ])
    ilse = await createCharacter(world.id, "Ilse Marrow")
    await createRelationship(mira.id, { characterId: ilse.id }, "big sister")
    await createRelationship(mira.id, { categoryId: rebels.id }, "supporter")
    await createRelationship(mira.id, { characterId: ilse.id }, "blackmailer", { hidden: true })
    await createRelationship(mira.id, { characterId: reeve.id }, "mentor")
    const calendar = await createCalendar(world.id)
    const [siege, pact] = await Promise.all([
      createEvent(calendar.id, "Siege of Port-Cendre"),
      createEvent(calendar.id, "Secret pact", undefined, { hidden: true })
    ])
    await createRelationship(mira.id, { eventId: siege.id }, "strategist")
    await createRelationship(mira.id, { eventId: pact.id }, "signatory")
    map = await createRelationshipMap(world.id, "Crew and rivals", [
      { characterId: ilse.id },
      { characterId: mira.id },
      { characterId: reeve.id },
      { categoryId: rebels.id },
      { eventId: siege.id },
      { eventId: pact.id }
    ])
    ;[privateMap, draftMap] = await Promise.all([
      createRelationshipMap(world.id, "Hidden crew", [{ characterId: ilse.id }], { hidden: true }),
      createRelationshipMap(draft.id, "Draft crew")
    ])
  })
  afterAll(() => deleteUser(gm))

  async function load(path: string, user?: TestUser) {
    const response = await fetch(path, {
      headers: { cookie: `${user?.cookie ?? ""}; tttools_lang=en` },
      redirect: "manual"
    })
    return { status: response.status, html: await response.text() }
  }

  it("has its name, and keeps search engines away", async () => {
    const { status, html } = await load(`/maps/${map.short_id}`)
    expect(status).toBe(200)
    expect(html).toContain("<title>Crew and rivals")
    expect(html).toContain('content="noindex, nofollow"')
  })

  it("never sends what is hidden or private, even to its GM", async () => {
    for (const user of [undefined, gm]) {
      const { html } = await load(`/maps/${map.short_id}`, user)
      expect(html).toContain("Mira Marrow")
      expect(html).toContain("Siege of Port-Cendre")
      for (const secret of ["blackmailer", "Pale Reeve", "mentor", "Secret pact", "signatory"]) {
        expect(html).not.toContain(secret)
      }
    }
  })

  it("does not find a private map, one in a draft world, or none", async () => {
    for (const shortId of [privateMap.short_id, draftMap.short_id, "no-such-map"]) {
      const { status, html } = await load(`/maps/${shortId}`)
      expect({ shortId, status }).toEqual({ shortId, status: 404 })
      expect(html).toContain("<title>Map not found")
      expect(html).not.toContain(" crew")
    }
  })

  it("leads a character's visitors to its public maps only", async () => {
    const { html } = await load(`/characters/${ilse.short_id}`)
    expect(html).toContain(`href="/maps/${map.short_id}"`)
    expect(html).not.toContain("Hidden crew")
  })
})
