import { randomBytes } from "node:crypto"
import { createClient, type Session } from "@supabase/supabase-js"
import { inject } from "vitest"
import type { RPGDate } from "@@/models/Date"
import type { ContentTarget } from "@@/models/Moderation"

const supabase = inject("supabase")

/** Service-role client: bypasses RLS, used only to create and remove fixtures */
export const admin = createClient(supabase.url, supabase.secretKey, {
  auth: { persistSession: false, autoRefreshToken: false }
})

/** A client acting as a visitor (publishable key, no session) */
export const anonClient = () =>
  createClient(supabase.url, supabase.publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  })

/** Unique per run, so parallel or leftover data never collides */
export const uid = () => randomBytes(4).toString("hex")

const COOKIE_NAME = `sb-${new URL(supabase.url).hostname.split(".")[0]}-auth-token`
const CHUNK_SIZE = 3180

/** The cookies @nuxtjs/supabase (via @supabase/ssr) reads the session from */
export function sessionCookies(session: Session) {
  const value = "base64-" + Buffer.from(JSON.stringify(session)).toString("base64url")
  if (value.length <= CHUNK_SIZE) return [{ name: COOKIE_NAME, value }]

  const chunks = value.match(new RegExp(`.{1,${CHUNK_SIZE}}`, "g"))!
  return chunks.map((chunk, i) => ({ name: `${COOKIE_NAME}.${i}`, value: chunk }))
}

export interface TestUser {
  id: string
  email: string
  session: Session
  /** Ready-to-send Cookie header */
  cookie: string
  cookies: { name: string; value: string }[]
}

/** Creates a confirmed account, with `role` if given (the JWT carries it), and signs it in */
export async function createUser(name = "Test User", role?: string): Promise<TestUser> {
  const email = `e2e-${uid()}@example.com`
  const password = randomBytes(12).toString("base64url")

  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: name }
  })
  if (error) throw error

  if (role) {
    const { error: roleError } = await admin
      .from("user_roles")
      .update({ role })
      .eq("user_id", data.user.id)
    if (roleError) throw roleError
  }

  const { data: signIn, error: signInError } = await anonClient().auth.signInWithPassword({
    email,
    password
  })
  if (signInError) throw signInError

  const cookies = sessionCookies(signIn.session)
  return {
    id: data.user.id,
    email,
    session: signIn.session,
    cookies,
    cookie: cookies.map((c) => `${c.name}=${c.value}`).join("; ")
  }
}

/** Removes the account and, through ON DELETE CASCADE, its worlds, calendars and events */
export async function deleteUser(user: TestUser | undefined) {
  if (!user) return
  await admin.from("users").delete().eq("id", user.id)
  await admin.auth.admin.deleteUser(user.id)
}

async function insert<T>(table: string, row: Record<string, unknown>): Promise<T> {
  const { data, error } = await admin.from(table).insert(row).select().single()
  if (error) throw new Error(`${table}: ${error.message}`)
  return data as T
}

export const today: RPGDate = { day: 10, month: 1, year: 5 }

export async function createWorld(gm: TestUser, state: "published" | "draft" = "published") {
  return insert<{ id: number; name: string }>("worlds", {
    name: `World ${uid()}`,
    gm_id: gm.id,
    state
  })
}

/**
 * A calendar with three months (30, 28 and 31 days), "today" is 10 Secundo 5. `extra` sets
 * other columns (e.g. `weekdays` and `week_start`)
 */
export async function createCalendar(
  worldId: number,
  state: "published" | "draft" = "published",
  extra: Record<string, unknown> = {}
) {
  const calendar = await insert<{ id: number; short_id: string; name: string }>("calendars", {
    name: `Calendar ${uid()}`,
    world_id: worldId,
    today,
    state,
    ...extra
  })
  const { error } = await admin.from("calendar_months").insert([
    { name: "Primo", days: 30, position: 0, calendar_id: calendar.id },
    { name: "Secundo", days: 28, position: 1, calendar_id: calendar.id },
    { name: "Tertio", days: 31, position: 2, calendar_id: calendar.id }
  ])
  if (error) throw error
  return calendar
}

export async function createCategory(
  calendarId: number,
  name: string,
  color = "red",
  hidden = false
) {
  return insert<{ id: number; name: string }>("calendar_event_categories", {
    name,
    color,
    hidden,
    calendar_id: calendarId
  })
}

export async function createEvent(
  calendarId: number,
  title: string,
  startDate: RPGDate = today,
  {
    categoryIds = [],
    secretCategoryIds = [],
    ...extra
  }: Record<string, unknown> & { categoryIds?: number[]; secretCategoryIds?: number[] } = {}
) {
  const mainId = categoryIds.find((id) => !secretCategoryIds.includes(id))
  const event = await insert<{ id: number; title: string }>("calendar_events", {
    title,
    start_date: startDate,
    calendar_id: calendarId,
    ...(mainId && { category: mainId }),
    ...extra
  })
  const others = categoryIds.filter((id) => id !== mainId)
  if (others.length) await addEventCategories(event.id, others, secretCategoryIds)
  return event
}

export async function addEventCategories(
  eventId: number,
  categoryIds: number[],
  secretCategoryIds: number[] = []
) {
  const { error } = await admin.from("calendar_event_categories_links").insert(
    categoryIds.map((id) => ({
      calendar_event_id: eventId,
      calendar_event_category_id: id,
      secret: secretCategoryIds.includes(id)
    }))
  )
  if (error) throw new Error(`calendar_event_categories_links: ${error.message}`)
}

export async function createCharacter(
  worldId: number,
  name: string,
  {
    categoryIds = [],
    secretCategoryIds = [],
    ...extra
  }: Record<string, unknown> & { categoryIds?: number[]; secretCategoryIds?: number[] } = {}
) {
  const character = await insert<{ id: number; short_id: string; name: string }>("characters", {
    name,
    world_id: worldId,
    hidden: false,
    ...extra
  })
  if (categoryIds.length) await addCharacterCategories(character.id, categoryIds, secretCategoryIds)
  return character
}

export async function addCharacterCategories(
  characterId: number,
  categoryIds: number[],
  secretCategoryIds: number[] = []
) {
  const { error } = await admin.from("character_categories_links").insert(
    categoryIds.map((id) => ({
      character_id: characterId,
      character_category_id: id,
      secret: secretCategoryIds.includes(id)
    }))
  )
  if (error) throw new Error(`character_categories_links: ${error.message}`)
}

export async function createCharacterCategory(
  worldId: number,
  name: string,
  extra: Record<string, unknown> = {}
) {
  return insert<{ id: number; name: string }>("character_categories", {
    name,
    world_id: worldId,
    ...extra
  })
}

export async function createSection(
  characterId: number,
  title: string,
  extra: Record<string, unknown> = {}
) {
  return insert<{ id: number; title: string }>("character_sections", {
    title,
    character_id: characterId,
    ...extra
  })
}

type StoredTestTarget = { characterId?: number; categoryId?: number; eventId?: number }

export async function createRelationship(
  characterId: number,
  target: StoredTestTarget,
  name: string,
  extra: Record<string, unknown> = {}
) {
  return insert<{ id: number; name: string }>("character_relationships", {
    name,
    character_id: characterId,
    target_character_id: target.characterId,
    target_category_id: target.categoryId,
    target_event_id: target.eventId,
    ...extra
  })
}

export async function createRelationshipMap(
  worldId: number,
  name: string,
  targets: StoredTestTarget[] = [],
  extra: Record<string, unknown> = {}
) {
  const map = await insert<{ id: number; short_id: string; name: string }>("relationship_maps", {
    name,
    world_id: worldId,
    hidden: false,
    ...extra
  })
  if (!targets.length) return map
  const { error } = await admin.from("relationship_map_items").insert(
    targets.map((target, index) => ({
      map_id: map.id,
      character_id: target.characterId ?? null,
      category_id: target.categoryId ?? null,
      event_id: target.eventId ?? null,
      x: index * 100,
      y: 0
    }))
  )
  if (error) throw new Error(`relationship_map_items: ${error.message}`)
  return map
}

export async function reportContent(user: TestUser, target: ContentTarget, targetId: number) {
  const client = anonClient()
  const { error: sessionError } = await client.auth.setSession(user.session)
  if (sessionError) throw sessionError
  const { error } = await client
    .from("content_reports")
    .insert({ target, target_id: targetId, reason: "spam" })
  if (error) throw error
}

export async function clearModeration(...worldIds: number[]) {
  for (const table of ["content_reports", "moderation_actions"]) {
    const { error } = await admin.from(table).delete().in("world_id", worldIds)
    if (error) throw error
  }
}

export interface StoredAnnouncement {
  text_fr: string
  text_en: string
  published_at: string
  ends_at: string | null
}

export async function takeAnnouncement(): Promise<StoredAnnouncement | null> {
  const { data, error } = await admin
    .from("announcements")
    .delete()
    .gt("id", 0)
    .select("text_fr, text_en, published_at, ends_at")
    .maybeSingle<StoredAnnouncement>()
  if (error) throw error
  return data
}

export async function restoreAnnouncement(announcement: StoredAnnouncement | null) {
  await takeAnnouncement()
  if (!announcement) return
  const { error } = await admin.from("announcements").insert(announcement)
  if (error) throw error
}

/** Names of a world's banner files in storage (deleting users does not delete them) */
export async function bannerFiles(worldId: number): Promise<string[]> {
  const { data, error } = await admin.storage.from("world-banners").list(String(worldId))
  if (error) throw error
  return data.map((file) => file.name)
}

/** Deletes a world's banner files, for cleanup: deleting the user cascades rows, not files */
export async function removeBannerFiles(...worldIds: number[]) {
  for (const worldId of worldIds) {
    const names = await bannerFiles(worldId)
    if (names.length) {
      await admin.storage.from("world-banners").remove(names.map((name) => `${worldId}/${name}`))
    }
  }
}

export async function portraitFiles(characterId: number): Promise<string[]> {
  const { data, error } = await admin.storage.from("character-portraits").list(String(characterId))
  if (error) throw error
  return data.map((file) => file.name)
}

export async function removePortraitFiles(...characterIds: number[]) {
  for (const id of characterIds) {
    const names = await portraitFiles(id)
    if (names.length) {
      await admin.storage.from("character-portraits").remove(names.map((name) => `${id}/${name}`))
    }
  }
}

export async function createShowcaseCalendar(gm: TestUser) {
  const world = await createWorld(gm)
  const calendar = await insert<{ id: number; short_id: string; name: string }>("calendars", {
    name: `Showcase ${uid()}`,
    world_id: world.id,
    color: "white",
    state: "published",
    list_on_explore: true,
    review_status: "approved",
    reviewed_at: new Date().toISOString(),
    today: { day: 23, month: 8, year: 3209 },
    weekdays: ["Ambra", "Boreal", "Cindra", "Dorna", "Embra", "Frosta", "Glima"],
    week_start: 0,
    leap_rules: [{ month: 10, days: 1, every: 4, offset: 0 }],
    seasons: [
      { name: "Thaw", month: 2, color: "lime" },
      { name: "Blaze", month: 4, color: "amber" },
      { name: "Fall", month: 7, color: "orange" },
      { name: "Frost", month: 9, day: 21, color: "sky" }
    ],
    eras: [
      {
        name: "Age of Settlers",
        acronym: "AS",
        start: { day: 1, month: 0, year: 0 },
        end: { day: 1, month: 10, year: 2999 },
        resetYears: false,
        endsYear: false
      },
      {
        name: "Age of Harbours",
        acronym: "AH",
        start: { day: 1, month: 0, year: 3000 },
        end: { day: 12, month: 4, year: 3300 },
        resetYears: false,
        endsYear: true
      },
      {
        name: "Age of Embers",
        acronym: "AE",
        start: { day: 1, month: 0, year: 3301 },
        resetYears: true,
        endsYear: false
      }
    ]
  })

  const months = [
    "Auren",
    "Belmar",
    "Corvane",
    "Dusken",
    "Elwood",
    "Fennor",
    "Galdren",
    "Hollin",
    "Istren",
    "Jorvale"
  ]
  const { error: monthsError } = await admin.from("calendar_months").insert([
    ...months.map((name, position) => ({
      name,
      days: 32,
      position,
      kind: "month",
      in_week: true,
      calendar_id: calendar.id
    })),
    {
      name: "Lantern Night",
      days: 1,
      position: months.length,
      kind: "extra",
      in_week: false,
      calendar_id: calendar.id
    }
  ])
  if (monthsError) throw monthsError

  const { error: moonsError } = await admin.from("calendar_moons").insert(
    [
      {
        name: "Oria",
        cycle: 10,
        shift: 0,
        rounding: "floor",
        color: "#fefce8",
        shadow_color: "#5b5e3c",
        hidden: false
      },
      {
        name: "Velis",
        cycle: 29.53,
        shift: 7,
        rounding: "round",
        color: "#ddd6fe",
        shadow_color: "#3b2f7a",
        hidden: false
      },
      {
        name: "Umbra",
        cycle: 45,
        shift: 12,
        rounding: "ceil",
        color: "#e2e8f0",
        shadow_color: "#0f172a",
        hidden: true
      }
    ].map((moon) => ({ ...moon, calendar_id: calendar.id }))
  )
  if (moonsError) throw moonsError

  const birth = await createCategory(calendar.id, "Birth", "lime")
  await Promise.all([
    createEvent(
      calendar.id,
      "Évènement récurrent",
      { day: 20, month: 0, year: 3209 },
      { end_date: { day: 21, month: 0, year: 3209 }, repeat: { unit: "month", every: 1 } }
    ),
    createEvent(
      calendar.id,
      "Harvest fair",
      { day: 23, month: 8, year: 3209 },
      { end_date: { day: 26, month: 8, year: 3209 } }
    ),
    createEvent(
      calendar.id,
      "Birth of the heir",
      { day: 5, month: 8, year: 3209 },
      { category: birth.id }
    ),
    ...[
      { day: 28, month: 7 },
      { day: 32, month: 7 },
      { day: 10, month: 8 },
      { day: 19, month: 8 },
      { day: 22, month: 8 }
    ].map((date, index) =>
      createEvent(calendar.id, `Sighting of the comet ${index + 1}`, { ...date, year: 3209 })
    )
  ])

  return { ...calendar, world }
}

export const mailpitUrl = supabase.mailpitUrl
