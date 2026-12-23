import { describe, expect, it } from "vitest"
import { seedSql } from "../../scripts/seedSql"

describe("supabase/seed.sql", () => {
  it("is what the calendar templates give (if not, run `pnpm seed:build`)", async () => {
    await expect(seedSql()).toMatchFileSnapshot("../../supabase/seed.sql")
  })
})
