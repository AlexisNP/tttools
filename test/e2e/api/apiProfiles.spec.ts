import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { setup } from "@nuxt/test-utils/e2e"
import type { PublicProfile } from "@@/models/Profile"
import { call } from "../helpers/api"
import {
  admin,
  createCalendar,
  createCharacter,
  createEvent,
  createUser,
  createWorld,
  deleteUser,
  uid,
  type TestUser
} from "../helpers/supabase"

const issue = (code: string, path: unknown[]) => [{ path, code, message: expect.any(String) }]

describe("profiles API", async () => {
  await setup({ host: inject("e2eHost") })

  const UNKNOWN = "00000000-0000-4000-8000-000000000000"
  const authorName = `Tarn ${uid()}`
  const googleName = `Google ${uid()}`

  let author: TestUser
  let unnamed: TestUser
  let nobody: TestUser
  let moderator: TestUser
  let worldId: number
  let unnamedWorldId: number
  let publicIds: number[]
  let otherIds: number[]

  const profile = (user: TestUser | null, id: string) => call(user, "GET", `/api/users/${id}`)
  const rename = (user: TestUser | null, name: unknown) =>
    call(user, "PATCH", "/api/account/profile", { name })
  const report = (user: TestUser | null, accountId: string, reason = "transphobia") =>
    call(user, "POST", "/api/reports/create", { target: "account", accountId, reason })
  const ownReport = async (user: TestUser | null, accountId: string) =>
    (await call(user, "GET", `/api/reports/mine?target=account&accountId=${accountId}`)).body
  const account = (id: string) => call(moderator, "GET", `/api/admin/accounts/${id}`)
  const decide = (accountId: string, action: string) =>
    call(moderator, "POST", "/api/admin/accounts/moderate", { accountId, action })
  const reportedAccount = async (accountId: string, query = "target=account") => {
    for (let page = 1; ; page++) {
      const { items, total, pageSize } = (
        await call(moderator, "GET", `/api/admin/reports?${query}&page=${page}`)
      ).body
      const item = items.find(
        (i: { account: { id: string } | null }) => i.account?.id === accountId
      )
      if (item || page * pageSize >= total) return item
    }
  }

  beforeAll(async () => {
    ;[author, unnamed, nobody, moderator] = await Promise.all([
      createUser(googleName),
      createUser("Unnamed"),
      createUser("Nobody"),
      createUser("Moderator", "moderator")
    ])
    expect((await rename(author, authorName)).status).toBe(200)

    worldId = (await createWorld(author)).id
    unnamedWorldId = (await createWorld(unnamed)).id
    const draftWorldId = (await createWorld(author, "draft")).id
    const hiddenWorldId = (await createWorld(author)).id
    await createWorld(nobody, "draft")

    const [approved, pending, rejected, draft, hidden, inDraftWorld, inHiddenWorld] =
      await Promise.all([
        createCalendar(worldId),
        createCalendar(worldId),
        createCalendar(worldId),
        createCalendar(worldId, "draft"),
        createCalendar(worldId),
        createCalendar(draftWorldId),
        createCalendar(hiddenWorldId)
      ])
    publicIds = [approved, pending, rejected].map(({ id }) => id).sort((a, b) => a - b)
    otherIds = [draft, hidden, inDraftWorld, inHiddenWorld].map(({ id }) => id)
    await createEvent(approved.id, "Public event")
    await createEvent(approved.id, "Private event", undefined, { hidden: true })

    const hide = { moderation_hidden_at: new Date().toISOString() }
    for (const { error } of await Promise.all([
      admin
        .from("calendars")
        .update({ list_on_explore: true, review_status: "approved" })
        .eq("id", approved.id),
      admin.from("calendars").update({ review_status: "rejected" }).eq("id", rejected.id),
      admin.from("calendars").update(hide).eq("id", hidden.id),
      admin.from("worlds").update(hide).eq("id", hiddenWorldId),
      admin.from("moderation_notes").insert([
        { calendar_id: rejected.id, note: "<p>Not yet</p>" },
        { calendar_id: hidden.id, note: "<p>Hidden</p>" },
        { world_id: hiddenWorldId, note: "<p>Hidden</p>" }
      ])
    ])) {
      expect(error).toBeNull()
    }
  })

  afterAll(async () => {
    const ids = [author, unnamed, nobody, moderator].flatMap((user) => (user ? [user.id] : []))
    await admin.from("content_reports").delete().in("owner_id", ids)
    await admin.from("moderation_actions").delete().in("owner_id", ids)
    await Promise.all([author, unnamed, nobody, moderator].map(deleteUser))
  })

  it("shows everyone the same profile: every public calendar, and nothing else", async () => {
    const res = await profile(null, author.id)
    expect(res.status).toBe(200)
    const body = res.body as PublicProfile
    expect(body).toMatchObject({ id: author.id, name: authorName })
    expect(body.worlds.map(({ id }) => id)).toEqual([worldId])
    expect(body.worlds[0]!.calendars.map(({ id }) => id)).toEqual(publicIds)
    for (const id of otherIds) expect(publicIds).not.toContain(id)
    expect(
      body.worlds[0]!.calendars.map(({ eventNb }) => eventNb![0]!.count).sort(),
      "private events are not counted"
    ).toEqual([0, 0, 1])

    for (const user of [author, nobody, moderator]) {
      expect((await profile(user, author.id)).body).toEqual(res.body)
    }
  })

  it("shows the public characters of each world, three at first", async () => {
    const lone = await createWorld(author)
    const shown: number[] = []
    for (let index = 0; index < 4; index++) {
      shown.push((await createCharacter(lone.id, `Guard ${index}`)).id)
    }
    const secret = await createCharacter(lone.id, "Secret", { hidden: true })
    const inDraft = await createCharacter((await createWorld(author, "draft")).id, "Draft")
    const { error } = await admin
      .from("character_hidden_dates")
      .insert({ character_id: shown[0], death: { day: 1, month: 0, year: 1241 } })
    expect(error).toBeNull()

    try {
      const visitor = await profile(null, author.id)
      const listed = (visitor.body as PublicProfile).worlds.find(({ id }) => id === lone.id)!
      expect(listed).toMatchObject({ calendars: [], characterNb: 4 })
      expect(listed.characters.map(({ id }) => id)).toEqual(shown.slice(0, 3))
      expect((visitor.body as PublicProfile).worlds.map(({ id }) => id)).toEqual([worldId, lone.id])
      expect((await profile(author, author.id)).body).toEqual(visitor.body)

      for (const user of [null, author]) {
        const all = await call(
          user,
          "GET",
          `/api/characters/query?worldId=${lone.id}&asVisitor=true`
        )
        expect(all.body.data.map(({ id }: { id: number }) => id)).toEqual(shown)
        expect(JSON.stringify([visitor.body, all.body])).not.toMatch(/hidden_?dates|"year":1241/i)
      }
    } finally {
      await admin
        .from("characters")
        .delete()
        .in("id", [...shown, secret.id, inDraft.id])
    }
  })

  it("marks the world's main calendar, and none when it is private", async () => {
    const choose = async (calendarId: number | null) => {
      const { error } = await admin
        .from("worlds")
        .update({ main_calendar_id: calendarId })
        .eq("id", worldId)
      expect(error).toBeNull()
    }
    const mains = async (user: TestUser | null) =>
      ((await profile(user, author.id)).body as PublicProfile).worlds[0]!.calendars.filter(
        ({ isMain }) => isMain
      ).map(({ id }) => id)

    try {
      await choose(publicIds[1]!)
      for (const user of [null, author]) expect(await mains(user)).toEqual([publicIds[1]])

      await choose(otherIds[0]!)
      for (const user of [null, author]) expect(await mains(user)).toEqual([])
    } finally {
      await choose(null)
    }
  })

  it("shows someone without a name once they have a published world", async () => {
    const res = await profile(null, unnamed.id)
    expect(res.status).toBe(200)
    expect(res.body, "a world without a public calendar is left out").toEqual({
      id: unnamed.id,
      name: null,
      worlds: []
    })
  })

  it("finds no profile without a name or a published world, nor for an unknown account", async () => {
    for (const user of [null, nobody, moderator]) {
      for (const id of [nobody.id, UNKNOWN]) {
        const res = await profile(user, id)
        expect(res.status).toBe(401)
        expect(res.body.data.errors).toEqual(issue("profile_not_found", ["id"]))
      }
    }
    const bad = await profile(null, "12")
    expect(bad.status).toBe(401)
    expect(bad.body.data.errors[0].path).toEqual(["id"])
  })

  it("names the author of a calendar, and never tells their e-mail address or Google name", async () => {
    const answers = await Promise.all([
      profile(null, author.id),
      call(null, "GET", `/api/calendars/query?id=${publicIds[0]}`),
      call(null, "GET", `/api/calendars/query?id=${publicIds[0]}&full=true`),
      call(null, "GET", "/api/calendars/query?listed=true"),
      call(nobody, "GET", `/api/calendars/query?worldId=${worldId}`)
    ])
    expect(answers[1].body.data.world).toMatchObject({ gmId: author.id, authorName })
    expect(answers[2].body.data.world).toMatchObject({ gmId: author.id, authorName })
    expect(
      answers[3].body.data.find((c: { world: { id: number } }) => c.world.id === worldId).world
    ).toMatchObject({ authorName })
    for (const { status, body } of answers) {
      expect(status).toBe(200)
      expect(JSON.stringify(body)).not.toContain(author.email)
      expect(JSON.stringify(body)).not.toContain(googleName)
    }
  })

  it("sets, cleans, refuses and clears one's own name", async () => {
    expect((await rename(null, "Visitor")).status).toBe(403)

    const cleaned = await rename(nobody, "  Wren \n Dale\u200B ")
    expect(cleaned.status).toBe(200)
    expect(cleaned.body).toEqual({ name: "Wren Dale", nameRemoved: false, isPublic: true })
    expect((await profile(null, nobody.id)).body).toEqual({
      id: nobody.id,
      name: "Wren Dale",
      worlds: []
    })

    for (const [name, code] of [
      ["W", "name_length"],
      ["W".repeat(41), "name_length"],
      [nobody.email, "name_at"]
    ]) {
      const res = await rename(nobody, name)
      expect(res.status).toBe(401)
      expect(res.body.data.errors).toEqual(issue(code!, ["name"]))
    }
    expect((await rename(nobody, 12)).status).toBe(401)
    expect((await profile(null, nobody.id)).body.name).toBe("Wren Dale")

    expect((await rename(nobody, "  ")).body).toEqual({
      name: null,
      nameRemoved: false,
      isPublic: false
    })
    expect((await profile(nobody, nobody.id)).status).toBe(401)
  })

  it("reports an account once, not oneself, nor someone with nothing public", async () => {
    expect((await report(null, author.id)).status).toBe(403)
    expect(await ownReport(unnamed, author.id)).toEqual({ report: null })

    const sent = await report(unnamed, author.id)
    expect(sent.status).toBe(200)
    expect(sent.body).toMatchObject({ target: "account", targetId: null, reason: "transphobia" })
    expect(await ownReport(unnamed, author.id)).toEqual({
      report: { reason: "transphobia", createdAt: sent.body.createdAt }
    })
    expect(await ownReport(nobody, author.id)).toEqual({ report: null })
    expect(await ownReport(null, author.id)).toEqual({ report: null })

    for (const [accountId, code] of [
      [author.id, "already_reported"],
      [unnamed.id, "report_own_content"],
      [nobody.id, "report_target_not_found"],
      [UNKNOWN, "report_target_not_found"]
    ] as const) {
      const res = await report(unnamed, accountId)
      expect(res.status).toBe(401)
      expect(res.body.data.errors).toEqual(issue(code, ["accountId"]))
      expect(res.body.data.errors[0].message).not.toContain("contenu")
    }
    expect((await call(unnamed, "GET", "/api/reports/mine?target=account&targetId=1")).status).toBe(
      401
    )
  })

  it("answers 403 to visitors and users who do not moderate", async () => {
    for (const user of [null, author]) {
      expect((await call(user, "GET", `/api/admin/accounts/${author.id}`)).status).toBe(403)
      expect(
        (
          await call(user, "POST", "/api/admin/accounts/moderate", {
            accountId: author.id,
            action: "dismiss"
          })
        ).status
      ).toBe(403)
    }
  })

  it("shows moderators a reported account", async () => {
    expect((await report(nobody, author.id, "insults")).status).toBe(200)
    expect(
      (
        await call(nobody, "POST", "/api/reports/create", {
          target: "calendar",
          targetId: publicIds[0],
          reason: "spam"
        })
      ).status
    ).toBe(200)

    expect(await reportedAccount(author.id)).toMatchObject({
      target: "account",
      targetId: null,
      title: authorName,
      deleted: false,
      account: { id: author.id, username: author.email },
      reportCount: 2,
      reasons: expect.arrayContaining([
        { reason: "transphobia", count: 1 },
        { reason: "insults", count: 1 }
      ]),
      status: "open"
    })
    expect(await reportedAccount(author.id, "target=calendar")).toBeUndefined()

    const res = await account(author.id)
    expect(res.status).toBe(200)
    expect(res.body.account).toEqual({
      id: author.id,
      username: author.email,
      profile: { name: authorName },
      ban: null,
      isStaff: false,
      hasProfile: true
    })
    expect(res.body.reports).toEqual([
      expect.objectContaining({
        reason: "insults",
        snapshot: { name: authorName },
        reporter: { id: nobody.id, username: nobody.email, profile: { name: null } }
      }),
      expect.objectContaining({ reason: "transphobia" })
    ])
    expect(res.body.reportedItems).toEqual([
      expect.objectContaining({ target: "calendar", targetId: publicIds[0], reportCount: 1 })
    ])
    expect(res.body.history).toEqual([])

    const listed = res.body.worlds.flatMap(
      ({ calendars }: { calendars: { id: number }[] }) => calendars
    )
    const listedIds = listed.map(({ id }: { id: number }) => id)
    const [draftId, hiddenId, inDraftWorldId, inHiddenWorldId] = otherIds
    expect(listedIds).toEqual(expect.arrayContaining([...publicIds, hiddenId]))
    expect(listedIds).not.toContain(draftId)
    expect(listedIds).not.toContain(inDraftWorldId)
    expect(listedIds).toContain(inHiddenWorldId)

    for (const [id, path] of [
      [UNKNOWN, "account_not_found"],
      ["12", "invalid_format"]
    ]) {
      const missing = await account(id!)
      expect(missing.status).toBe(401)
      expect(missing.body.data.errors).toEqual(issue(path!, ["id"]))
    }
  })

  it("removes a name, tells its owner, and keeps the decision", async () => {
    const removed = await decide(author.id, "remove_name")
    expect(removed.status).toBe(200)
    expect(removed.body).toMatchObject({
      action: "remove_name",
      target: "account",
      targetId: null,
      note: null,
      removedName: authorName
    })
    expect((await profile(null, author.id)).body.name).toBeNull()
    expect((await call(author, "GET", "/api/account")).body.profile).toEqual({
      name: null,
      nameRemoved: true,
      isPublic: true
    })
    expect(await reportedAccount(author.id)).toBeUndefined()
    expect(await reportedAccount(author.id, "status=resolved&target=account")).toMatchObject({
      title: author.email,
      status: "resolved"
    })

    const detail = (await account(author.id)).body
    expect(detail.account.profile.name).toBeNull()
    expect(detail.reportedItems[0].status, "its content keeps its reports").toBe("open")
    expect(detail.history).toEqual([
      expect.objectContaining({
        action: "remove_name",
        note: null,
        removedName: authorName,
        actor: { id: moderator.id, username: moderator.email, profile: { name: null } },
        owner: { id: author.id, username: author.email, profile: { name: null } }
      })
    ])

    const history = (await call(moderator, "GET", "/api/admin/history")).body.items
    expect(history).toContainEqual(expect.objectContaining({ id: removed.body.id }))

    for (const [accountId, action, code] of [
      [author.id, "remove_name", "no_public_name"],
      [author.id, "dismiss", "no_open_report"],
      [UNKNOWN, "dismiss", "account_not_found"]
    ] as const) {
      const res = await decide(accountId, action)
      expect(res.status).toBe(401)
      expect(res.body.data.errors).toEqual(issue(code, ["accountId"]))
    }
    expect((await decide(author.id, "hide")).status).toBe(401)
  })

  it("refuses a name a moderator removed", async () => {
    for (const name of [authorName, `  ${authorName.toUpperCase()} `]) {
      const refused = await rename(author, name)
      expect(refused.status).toBe(401)
      expect(refused.body.data.errors).toEqual(issue("name_removed", ["name"]))
    }
    expect((await call(author, "GET", "/api/account")).body.profile.nameRemoved).toBe(true)
  })

  it("dismisses the reports on an account", async () => {
    const newName = `Other ${uid()}`
    expect((await rename(author, newName)).body).toEqual({
      name: newName,
      nameRemoved: false,
      isPublic: true
    })
    expect((await report(unnamed, author.id, "impersonation")).status).toBe(200)
    expect((await decide(author.id, "dismiss")).status).toBe(200)
    expect(await ownReport(unnamed, author.id)).toEqual({ report: null })
    expect((await profile(null, author.id)).body.name).toBe(newName)
  })

  it("leaves the decision about a moderator to another one", async () => {
    expect((await rename(moderator, `Judge ${uid()}`)).status).toBe(200)
    expect((await report(nobody, moderator.id)).status).toBe(200)

    for (const action of ["dismiss", "remove_name"]) {
      const refused = await decide(moderator.id, action)
      expect(refused.status).toBe(401)
      expect(refused.body.data.errors).toEqual(issue("own_account", ["accountId"]))
    }
    expect((await account(moderator.id)).body.reports[0].status).toBe("open")
  })

  it("shows no profile once the account is closed, to its owner and moderators neither", async () => {
    expect((await call(author, "POST", "/api/account/deletion")).status).toBe(200)
    for (const user of [null, author, moderator]) {
      const res = await profile(user, author.id)
      expect(res.status).toBe(401)
      expect(res.body.data.errors).toEqual(issue("profile_not_found", ["id"]))
    }
    expect((await report(nobody, author.id)).body.data.errors).toEqual(
      issue("report_target_not_found", ["accountId"])
    )

    expect((await call(author, "DELETE", "/api/account/deletion")).status).toBe(200)
    expect((await profile(null, author.id)).status).toBe(200)
  })

  it("shows no profile once an unnamed person's only world is a draft", async () => {
    expect(
      (await admin.from("worlds").update({ state: "draft" }).eq("id", unnamedWorldId)).error
    ).toBeNull()
    expect((await profile(null, unnamed.id)).status).toBe(401)
  })
})
