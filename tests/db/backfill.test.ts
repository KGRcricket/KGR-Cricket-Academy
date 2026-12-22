import { expect, it } from "vitest";
import { createTestDb } from "./harness";

it("gives users created before the migration a profile, earliest as admin", async () => {
  const t = await createTestDb({
    beforeMigrations: `
      insert into auth.users (email, created_at) values
        ('owner@academy.test', '2026-01-01'), ('later@academy.test', '2026-01-02');`,
  });
  const rows = await t.all<{ email: string; role: string }>(`select email, role from profiles order by email`);
  expect(rows).toEqual([
    { email: "later@academy.test", role: "viewer" },
    { email: "owner@academy.test", role: "admin" },
  ]);
  // New sign-ups after that are viewers.
  await t.createUser("new@academy.test");
  expect((await t.one<{ role: string }>(`select role from profiles where email = 'new@academy.test'`)).role).toBe("viewer");
});
