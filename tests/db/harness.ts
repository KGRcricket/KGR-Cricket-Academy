/**
 * Runs the real Supabase migrations inside PGlite (Postgres compiled to WASM),
 * with a minimal stub of what Supabase provides: the `auth` schema, the
 * anon/authenticated/service_role roles and their default grants.
 * No Docker or cloud project needed: `npm run test:db`.
 */
import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const SUPABASE_STUB = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;

  create schema auth;
  create table auth.users (
    id uuid primary key default gen_random_uuid(),
    email text unique,
    raw_user_meta_data jsonb default '{}'::jsonb,
    raw_app_meta_data jsonb default '{}'::jsonb,
    created_at timestamptz default clock_timestamp()
  );
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  grant usage on schema auth to anon, authenticated, service_role;
  grant execute on function auth.uid() to anon, authenticated, service_role;

  grant usage on schema public to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables    to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
`;

export type TestDb = Awaited<ReturnType<typeof createTestDb>>;

export async function createTestDb(opts: { beforeMigrations?: string } = {}) {
  const db = await PGlite.create();
  await db.exec(SUPABASE_STUB);
  if (opts.beforeMigrations) await db.exec(opts.beforeMigrations);

  const dir = join(__dirname, "../../supabase/migrations");
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    await db.exec(readFileSync(join(dir, file), "utf8"));
  }

  /** Create an auth user (fires the profile trigger). Returns the user id. */
  async function createUser(email: string, fullName = email.split("@")[0], appMeta: Record<string, unknown> = {}) {
    await asSuperuser();
    const res = await db.query<{ id: string }>(
      `insert into auth.users (email, raw_user_meta_data, raw_app_meta_data) values ($1, jsonb_build_object('full_name', $2::text), $3::jsonb) returning id`,
      [email, fullName, JSON.stringify(appMeta)],
    );
    return res.rows[0].id;
  }

  /** Act as a signed-in user (RLS applies). */
  async function asUser(userId: string) {
    await db.exec("reset role");
    await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [userId]);
    await db.exec("set role authenticated");
  }

  /** Act as an anonymous visitor. */
  async function asAnon() {
    await db.exec("reset role");
    await db.query(`select set_config('request.jwt.claim.sub', '', false)`);
    await db.exec("set role anon");
  }

  /** Back to the database owner (bypasses RLS) — for setup and assertions. */
  async function asSuperuser() {
    await db.exec("reset role");
    await db.query(`select set_config('request.jwt.claim.sub', '', false)`);
  }

  async function one<T>(sql: string, params: unknown[] = []) {
    const res = await db.query<T>(sql, params);
    return res.rows[0];
  }

  async function all<T>(sql: string, params: unknown[] = []) {
    return (await db.query<T>(sql, params)).rows;
  }

  return { db, createUser, asUser, asAnon, asSuperuser, one, all };
}
